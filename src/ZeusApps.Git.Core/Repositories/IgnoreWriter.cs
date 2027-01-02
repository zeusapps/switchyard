using System.Text;

namespace ZeusApps.Git.Repositories;

/// <summary>What of an untracked file is ignored (decision 3 of the ignore change).</summary>
public enum IgnoreKind
{
    /// <summary>The file itself.</summary>
    File,

    /// <summary>The folder that holds it. A file at the top has none.</summary>
    Folder,

    /// <summary>Every file with the ending of its name. A name without a dot, or with only a leading one, has none.</summary>
    Ending,
}

/// <param name="Path">The untracked file relative to the top folder, as git writes it. A nested repository ends with <c>/</c>.</param>
public sealed record IgnoreEntry(string Path, IgnoreKind Kind);

/// <summary>
/// Adds lines to <c>.gitignore</c> at the top of the checkout and keeps every other byte (decisions 2 to 4). It stages nothing.
/// It runs with the repository's write queue already held by the caller.
/// </summary>
internal static class IgnoreWriter
{
    private const string Name = ".gitignore";

    /// <exception cref="ArgumentException">An entry cannot be. Nothing was changed.</exception>
    /// <exception cref="WriteRefusedException">The file cannot be written. Nothing was changed.</exception>
    public static void Add(RepositoryLocation location, IReadOnlyList<IgnoreEntry> entries)
    {
        if (entries.Count == 0)
        {
            throw new ArgumentException("At least one entry is needed.", nameof(entries));
        }

        // Every entry is checked before the file is looked at, so one that cannot be changes nothing.
        var lines = entries.Select(Line).ToList();
        var file = Path.Combine(location.TopFolder, Name);
        try
        {
            Check(file);

            // One open file for the read and the write: on Windows no other program can write it meanwhile.
            using var stream = Open(file);
            var content = new byte[stream.Length];
            stream.ReadExactly(content);
            if (Addition(content, lines) is not { } added)
            {
                return;
            }

            try
            {
                stream.Seek(0, SeekOrigin.End);
                stream.Write(added);
            }
            catch (IOException)
            {
                stream.SetLength(content.Length);
                throw;
            }
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            throw new WriteRefusedException($"'{Name}' cannot be written: {e.Message} Nothing was changed.");
        }
    }

    /// <summary>Refuses what must not be written to.</summary>
    private static void Check(string file)
    {
        switch (FolderTree.At(file))
        {
            case FolderTree.Standing.Nothing:
                return;
            case FolderTree.Standing.Folder:
                throw new WriteRefusedException($"'{Name}' is a folder. Nothing was changed.");
            case FolderTree.Standing.SymbolicLink or FolderTree.Standing.OtherLink:
                throw new WriteRefusedException($"'{Name}' is a link, and the app does not write through a link. Nothing was changed.");
        }

        if ((File.GetAttributes(file) & FileAttributes.ReadOnly) != 0)
        {
            throw new WriteRefusedException($"'{Name}' is read-only. Nothing was changed.");
        }
    }

    /// <summary>Opens the file, or makes it. When another program holds it, one more try follows after a short pause.</summary>
    private static FileStream Open(string file)
    {
        // No buffer: a write that fails leaves nothing behind to be written when the file is closed.
        var options = new FileStreamOptions { Mode = FileMode.OpenOrCreate, Access = FileAccess.ReadWrite, Share = FileShare.Read, BufferSize = 0 };
        try
        {
            return new FileStream(file, options);
        }
        catch (IOException)
        {
            Thread.Sleep(100);
            return new FileStream(file, options);
        }
    }

    /// <summary>
    /// The bytes to add at the end: the lines that the content does not have yet, or null when it has all of them. The new lines end as
    /// most lines of the file do.
    /// </summary>
    private static byte[]? Addition(byte[] content, IReadOnlyList<string> lines)
    {
        ReadOnlySpan<byte> text = content;
        if (text.StartsWith(Encoding.UTF8.Preamble))
        {
            text = text[Encoding.UTF8.Preamble.Length..];
        }

        // Latin-1 gives every byte one character, so lines are compared byte by byte whatever the encoding of the file is.
        var old = Encoding.Latin1.GetString(text).Split('\n');
        var known = old.Select(line => line.EndsWith('\r') ? line[..^1] : line).ToHashSet(StringComparer.Ordinal);
        var added = lines.Where(line => known.Add(Encoding.Latin1.GetString(Encoding.UTF8.GetBytes(line)))).ToList();
        if (added.Count == 0)
        {
            return null;
        }

        // The last part of the split is what follows the last line end.
        var ends = old.Length - 1;
        var windows = old.Take(ends).Count(line => line.EndsWith('\r'));
        var end = windows * 2 > ends ? "\r\n" : "\n";
        var start = text.Length == 0 || text[^1] == (byte)'\n' ? string.Empty : end;
        return Encoding.UTF8.GetBytes(start + string.Concat(added.Select(line => line + end)));
    }

    /// <summary>The line of one entry. It starts with <c>/</c> or <c>*</c>, so a leading <c>#</c> or <c>!</c> of a name means itself.</summary>
    private static string Line(IgnoreEntry entry)
    {
        var path = entry.Path;
        FileDiffReader.ValidatePath(path);
        var isFolder = path.EndsWith('/');
        var parts = (isFolder ? path[..^1] : path).Split('/');
        if (parts.Any(part => part is "" or "."))
        {
            throw new ArgumentException("A path inside the repository is expected.", nameof(entry));
        }

        if (path.AsSpan().ContainsAny('\r', '\n'))
        {
            throw new ArgumentException("A name with a line end cannot be written in .gitignore.", nameof(entry));
        }

        // On Windows a backslash separates folders, and git's paths never have one.
        if (OperatingSystem.IsWindows() && path.Contains('\\'))
        {
            throw new ArgumentException("A path with forward slashes is expected.", nameof(entry));
        }

        switch (entry.Kind)
        {
            case IgnoreKind.File:
                return "/" + Escape(path);
            case IgnoreKind.Folder:
                return parts.Length > 1
                    ? $"/{Escape(string.Join('/', parts[..^1]))}/"
                    : throw new ArgumentException($"'{path}' is at the top of the checkout, so there is no folder to ignore.", nameof(entry));
            case IgnoreKind.Ending:
                var dot = parts[^1].LastIndexOf('.');
                return !isFolder && dot > 0
                    ? "*" + Escape(parts[^1][dot..])
                    : throw new ArgumentException($"'{path}' has no ending to ignore.", nameof(entry));
            default:
                throw new ArgumentException("What to ignore is not known.", nameof(entry));
        }
    }

    /// <summary>The characters that have a meaning in a pattern, and the spaces at the end, which git would drop.</summary>
    private static string Escape(string text)
    {
        var kept = text.TrimEnd(' ').Length;
        var result = new StringBuilder(text.Length);
        for (var i = 0; i < text.Length; i++)
        {
            if (text[i] is '\\' or '*' or '?' or '[' or ']' || i >= kept)
            {
                result.Append('\\');
            }

            result.Append(text[i]);
        }

        return result.ToString();
    }
}
