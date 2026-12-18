using System.Security.Cryptography;
using System.Text;

namespace ZeusApps.Git.Repositories;

/// <summary>Which side of the shown diff the patch is applied to.</summary>
internal enum PatchDirection
{
    /// <summary>Stage: applied to the old side (the index), so a change that is not chosen stays as it is there.</summary>
    Forward,

    /// <summary>Unstage and discard: applied in reverse to the new side (the index or the working tree), so a change that is not chosen stays as it is there.</summary>
    Reverse,
}

/// <summary>
/// The hash that guards a stage, unstage or discard of lines (decision 4 of the staging change). The server returns it with a
/// text diff and expects it back with the chosen line numbers; the answer is refused when a fresh read of the diff has another
/// hash, because then the numbers could point at different lines.
/// </summary>
public static class PatchGuard
{
    /// <summary>
    /// SHA-256, as 64 lowercase hexadecimal characters, of the UTF-8 text <c>kinds LF flags LF line LF line LF ...</c>: the diff's
    /// <see cref="FileDiff.Kinds"/>, then <c>1</c> or <c>0</c> for <see cref="FileDiff.OldNoFinalNewline"/> and for
    /// <see cref="FileDiff.NewNoFinalNewline"/>, then every entry of <see cref="FileDiff.Lines"/>, each followed by LF (a line has
    /// no LF of its own). Null for a diff that is not <see cref="FileDiffKind.Text"/>.
    /// </summary>
    public static string? Hash(FileDiff diff)
    {
        if (diff.Kind != FileDiffKind.Text)
        {
            return null;
        }

        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        hash.AppendData(Encoding.UTF8.GetBytes(diff.Kinds + "\n" + (diff.OldNoFinalNewline ? '1' : '0') + (diff.NewNoFinalNewline ? '1' : '0') + "\n"));
        foreach (var line in diff.Lines)
        {
            hash.AppendData(Encoding.UTF8.GetBytes(line));
            hash.AppendData("\n"u8);
        }

        return Convert.ToHexStringLower(hash.GetHashAndReset());
    }
}

/// <summary>
/// Decision 4: a unified patch made only of the chosen changes of one file, built from the bytes of git's own whole-file diff so
/// that every line keeps its ending (a carriage return stays) and its bytes, whatever the encoding.
/// </summary>
internal static class PatchBuilder
{
    private const int Context = 3;

    private static readonly byte[] NoNewlineMarker = "\\ No newline at end of file\n"u8.ToArray();

    private sealed class Line(char kind, byte[] text)
    {
        public char Kind { get; } = kind;

        /// <summary>The bytes after the prefix, without the line feed. A carriage return is part of it.</summary>
        public byte[] Text { get; } = text;

        /// <summary>The "no newline at end of file" marker followed this line.</summary>
        public bool NoNewline { get; set; }
    }

    /// <summary>The header lines of the file's diff and its lines, numbered as <see cref="PatchParser"/> numbers them.</summary>
    private sealed record Parsed(List<byte[]> Header, List<Line> Lines);

    private enum Role
    {
        Omit,
        Context,
        Add,
        Remove,
    }

    /// <exception cref="WriteRefusedException">A line number is not a changed line, or the file's kind of change cannot be split.</exception>
    /// <param name="expectedLineCount">The number of lines <see cref="PatchParser"/> found in the same diff. The line numbers come from that parser, so a different count here means the two read the output differently and the numbers cannot be trusted.</param>
    public static byte[] Build(byte[] diff, ChangeKind status, IReadOnlyCollection<int> chosen, PatchDirection direction, int expectedLineCount)
    {
        var parsed = Parse(diff);
        var lines = parsed.Lines;
        if (lines.Count != expectedLineCount)
        {
            throw new WriteRefusedException("The file changed; look again.");
        }

        var chosenSet = new HashSet<int>(chosen);
        foreach (var index in chosenSet)
        {
            if (index < 0 || index >= lines.Count || lines[index].Kind == ' ')
            {
                throw new WriteRefusedException("A chosen line is not a changed line.");
            }
        }

        if (chosenSet.Count == 0)
        {
            throw new WriteRefusedException("No changed line is chosen.");
        }

        var everything = Enumerable.Range(0, lines.Count).Where(i => lines[i].Kind != ' ').All(chosenSet.Contains);
        // A mode change stays a file-level action: a patch of some lines never carries one.
        var header = parsed.Header
            .Where(h => !h.AsSpan().StartsWith("old mode "u8) && !h.AsSpan().StartsWith("new mode "u8))
            .ToList();
        if (!everything && status is ChangeKind.Added or ChangeKind.Deleted)
        {
            if (status == ChangeKind.Added && direction == PatchDirection.Reverse)
            {
                // A file that is new in the index, partly unstaged: it stays in the index, so the patch changes it instead of creating it.
                header = ModifyHeader(header);
            }
            else
            {
                throw new WriteRefusedException("A file that is added or deleted can only be handled as a whole.");
            }
        }

        var roles = new Role[lines.Count];
        for (var i = 0; i < lines.Count; i++)
        {
            roles[i] = (lines[i].Kind, chosenSet.Contains(i), direction) switch
            {
                (' ', _, _) => Role.Context,
                ('+', true, _) => Role.Add,
                ('-', true, _) => Role.Remove,
                ('+', false, PatchDirection.Forward) => Role.Omit,
                ('+', false, PatchDirection.Reverse) => Role.Context,
                ('-', false, PatchDirection.Forward) => Role.Context,
                _ => Role.Omit,
            };
        }

        RefuseMarkerInTheMiddle(lines, roles);

        using var output = new MemoryStream();
        foreach (var line in header)
        {
            output.Write(line);
            output.WriteByte((byte)'\n');
        }

        WriteHunks(output, lines, roles);
        return output.ToArray();
    }

    /// <summary>
    /// A line followed by "no newline at end of file" has to be the last item of every side it is on. When the choice leaves
    /// another item behind it on such a side, git does not refuse the patch but joins the two lines, which would rewrite the index
    /// or the working tree. Choosing the change at the end of the file too makes the patch valid.
    /// </summary>
    private static void RefuseMarkerInTheMiddle(List<Line> lines, Role[] roles)
    {
        var items = PatchOrder(lines).Where(i => roles[i] != Role.Omit).ToList();
        for (var a = 0; a < items.Count; a++)
        {
            if (!lines[items[a]].NoNewline)
            {
                continue;
            }

            var onOld = roles[items[a]] is Role.Context or Role.Remove;
            var onNew = roles[items[a]] is Role.Context or Role.Add;
            for (var b = a + 1; b < items.Count; b++)
            {
                var later = roles[items[b]];
                if ((onOld && later is Role.Context or Role.Remove) || (onNew && later is Role.Context or Role.Add))
                {
                    throw new WriteRefusedException("A line at the end of this file has no newline after it, so the change at the end of the file has to be chosen too.");
                }
            }
        }
    }

    /// <summary>
    /// The header without the lines that say the file is created, so a patch that keeps part of its lines changes the file instead:
    /// <c>new file mode</c> and <c>index</c> lines go, and <c>--- /dev/null</c> becomes the old name that the <c>+++</c> line has.
    /// </summary>
    private static List<byte[]> ModifyHeader(List<byte[]> header)
    {
        var result = new List<byte[]>();
        foreach (var line in header)
        {
            var text = Encoding.UTF8.GetString(line);
            if (text.StartsWith("new file mode ", StringComparison.Ordinal) || text.StartsWith("index ", StringComparison.Ordinal))
            {
                continue;
            }

            if (text.StartsWith("--- /dev/null", StringComparison.Ordinal))
            {
                var name = header.Select(Encoding.UTF8.GetString).First(h => h.StartsWith("+++ ", StringComparison.Ordinal))[4..];
                var old = name.StartsWith("\"b/", StringComparison.Ordinal) ? "\"a/" + name[3..] : name.StartsWith("b/", StringComparison.Ordinal) ? "a/" + name[2..] : name;
                result.Add(Encoding.UTF8.GetBytes("--- " + old));
                continue;
            }

            result.Add(line);
        }

        return result;
    }

    private static void WriteHunks(MemoryStream output, List<Line> lines, Role[] roles)
    {
        // The items of the patch in order, with their place in the old and the new side of the patch.
        var items = new List<(Line Line, Role Role)>();
        foreach (var i in PatchOrder(lines))
        {
            if (roles[i] != Role.Omit)
            {
                items.Add((lines[i], roles[i]));
            }
        }

        var changes = Enumerable.Range(0, items.Count).Where(i => items[i].Role is Role.Add or Role.Remove).ToList();
        var oldBefore = new int[items.Count + 1];
        var newBefore = new int[items.Count + 1];
        for (var i = 0; i < items.Count; i++)
        {
            oldBefore[i + 1] = oldBefore[i] + (items[i].Role is Role.Context or Role.Remove ? 1 : 0);
            newBefore[i + 1] = newBefore[i] + (items[i].Role is Role.Context or Role.Add ? 1 : 0);
        }

        var group = 0;
        while (group < changes.Count)
        {
            // Changes that are at most two contexts apart share a hunk, as in git's own diff.
            var last = group;
            while (last + 1 < changes.Count && changes[last + 1] - changes[last] - 1 <= 2 * Context)
            {
                last++;
            }

            var from = Math.Max(0, changes[group] - Context);
            var to = Math.Min(items.Count - 1, changes[last] + Context);
            var oldCount = oldBefore[to + 1] - oldBefore[from];
            var newCount = newBefore[to + 1] - newBefore[from];
            var oldStart = oldCount == 0 ? oldBefore[from] : oldBefore[from] + 1;
            var newStart = newCount == 0 ? newBefore[from] : newBefore[from] + 1;
            output.Write(Encoding.ASCII.GetBytes($"@@ -{oldStart},{oldCount} +{newStart},{newCount} @@\n"));
            for (var i = from; i <= to; i++)
            {
                var (line, role) = items[i];
                output.WriteByte((byte)(role switch { Role.Add => '+', Role.Remove => '-', _ => ' ' }));
                output.Write(line.Text);
                output.WriteByte((byte)'\n');
                if (line.NoNewline)
                {
                    output.Write(NoNewlineMarker);
                }
            }

            group = last + 1;
        }
    }

    /// <summary>
    /// The order in which the lines go into the patch. Git prints a replacement as all its removed lines and then all its added
    /// lines. If only some of them are chosen, the lines that are not chosen turn into context (or drop out), and that context
    /// would sit between the removed and the added lines, so a chosen added line would land after it. Taking the removed and the
    /// added lines of a block in turns (the first removed with the first added, and so on) puts each added line where its pair
    /// was. When everything is chosen the patch changes the same lines in the same way.
    /// </summary>
    private static IEnumerable<int> PatchOrder(List<Line> lines)
    {
        var i = 0;
        while (i < lines.Count)
        {
            if (lines[i].Kind == ' ')
            {
                yield return i++;
                continue;
            }

            var removed = new List<int>();
            var added = new List<int>();
            while (i < lines.Count && lines[i].Kind != ' ')
            {
                (lines[i].Kind == '-' ? removed : added).Add(i);
                i++;
            }

            for (var k = 0; k < Math.Max(removed.Count, added.Count); k++)
            {
                if (k < removed.Count)
                {
                    yield return removed[k];
                }

                if (k < added.Count)
                {
                    yield return added[k];
                }
            }
        }
    }

    private static Parsed Parse(byte[] diff)
    {
        var header = new List<byte[]>();
        var lines = new List<Line>();
        var inHunk = false;
        var started = false;
        var position = 0;
        while (position < diff.Length)
        {
            var end = Array.IndexOf(diff, (byte)'\n', position);
            var next = end < 0 ? diff.Length : end + 1;
            var line = diff.AsSpan(position, (end < 0 ? diff.Length : end) - position);
            position = next;

            if (inHunk && line.Length > 0 && line[0] is (byte)' ' or (byte)'+' or (byte)'-' or (byte)'\\')
            {
                if (line[0] == '\\')
                {
                    if (lines.Count > 0)
                    {
                        lines[^1].NoNewline = true;
                    }

                    continue;
                }

                lines.Add(new Line((char)line[0], line[1..].ToArray()));
                continue;
            }

            if (line.StartsWith("@@"u8))
            {
                inHunk = true;
                started = true;
                continue;
            }

            if (started)
            {
                // The header of another file diff (a type change prints two): only the first one is used.
                break;
            }

            inHunk = false;
            header.Add(line.ToArray());
        }

        return new Parsed(header, lines);
    }
}
