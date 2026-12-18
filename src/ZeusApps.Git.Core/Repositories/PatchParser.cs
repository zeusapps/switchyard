using System.Text;

namespace ZeusApps.Git.Repositories;

/// <summary>What a patch holds, apart from the header lines that the raw entry already says (decision 3).</summary>
internal sealed record ParsedPatch(
    string Kinds,
    List<string> Lines,
    bool IsBinary,
    bool OldNoFinalNewline,
    bool NewNoFinalNewline,
    string? OldEndings,
    string? NewEndings,
    bool OnlyLineEndingsDiffer)
{
    public bool HasChanges => Kinds.AsSpan().IndexOfAny('-', '+') >= 0;
}

internal static class PatchParser
{
    /// <summary>
    /// Reads a patch made with the whole file as context. Header lines come until a hunk starts; inside a hunk every line has a
    /// prefix, so a line that has none is the header of the next file diff (a type change prints two). A carriage return at the
    /// end of a line is dropped from its text and only counted for the endings.
    /// </summary>
    public static ParsedPatch Parse(string text)
    {
        var kinds = new StringBuilder();
        var lines = new List<string>();
        var removed = new List<string>();
        var added = new List<string>();
        var binary = false;
        var oldNoNewline = false;
        var newNoNewline = false;
        int oldTotal = 0, oldCr = 0, newTotal = 0, newCr = 0;
        var inHunk = false;
        var lastKind = ' ';
        var lastCr = false;

        var start = 0;
        while (start < text.Length)
        {
            var end = text.IndexOf('\n', start);
            var next = end < 0 ? text.Length : end + 1;
            var line = text.AsSpan(start, (end < 0 ? text.Length : end) - start);
            start = next;

            if (inHunk && line.Length > 0 && line[0] is ' ' or '+' or '-' or '\\')
            {
                var marker = line[0];
                if (marker == '\\')
                {
                    // "\ No newline at end of file" belongs to the line before it.
                    if (lastKind is ' ' or '-')
                    {
                        oldNoNewline = true;
                        oldTotal--;
                        oldCr -= lastCr ? 1 : 0;
                    }

                    if (lastKind is ' ' or '+')
                    {
                        newNoNewline = true;
                        newTotal--;
                        newCr -= lastCr ? 1 : 0;
                    }

                    continue;
                }

                var body = line[1..];
                var cr = body.Length > 0 && body[^1] == '\r';
                var content = (cr ? body[..^1] : body).ToString();
                kinds.Append(marker);
                lines.Add(content);
                lastKind = marker;
                lastCr = cr;
                if (marker != '+')
                {
                    oldTotal++;
                    oldCr += cr ? 1 : 0;
                }

                if (marker != '-')
                {
                    newTotal++;
                    newCr += cr ? 1 : 0;
                }

                if (marker == '-')
                {
                    removed.Add(content);
                }
                else if (marker == '+')
                {
                    added.Add(content);
                }

                continue;
            }

            if (line.StartsWith("@@"))
            {
                inHunk = true;
                continue;
            }

            inHunk = false;
            if (line.StartsWith("Binary files ") || line.StartsWith("GIT binary patch"))
            {
                binary = true;
            }
        }

        var endingsDiffer = removed.Count > 0 && removed.Count == added.Count && removed.SequenceEqual(added);
        return new ParsedPatch(kinds.ToString(), lines, binary, oldNoNewline, newNoNewline, Endings(oldTotal, oldCr), Endings(newTotal, newCr), endingsDiffer);
    }

    internal static string? Endings(int total, int carriageReturns) =>
        total <= 0 ? null : carriageReturns <= 0 ? "LF" : carriageReturns >= total ? "CRLF" : "Mixed";
}
