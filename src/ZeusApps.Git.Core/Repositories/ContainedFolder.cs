namespace ZeusApps.Git.Repositories;

/// <summary>
/// The rule that keeps a read inside one folder, for the files behind a link (<see cref="LinkFiles"/>) and for the OpenSpec folder
/// (<see cref="OpenSpecFiles"/>): a request names plain names below the folder, no link below it is followed, and no <c>.git</c> is
/// listed or entered. Each reader finds its folder, orders its entries and words its refusals itself.
/// </summary>
internal static class ContainedFolder
{
    private static readonly EnumerationOptions Everything = new() { AttributesToSkip = 0, IgnoreInaccessible = false };

    public static bool IsGit(string name) => name.Equals(".git", StringComparison.OrdinalIgnoreCase);

    /// <summary>A link with such a target is not read: a network target is not asked for.</summary>
    public static bool IsNetwork(string target) => target.StartsWith(@"\\", StringComparison.Ordinal);

    /// <summary>A link with such a target is not read: nothing inside a <c>.git</c> folder is.</summary>
    public static bool IsInGit(string target) => target.Split('/', '\\').Any(IsGit);

    /// <summary>The names of a path below the folder. Nothing that could leave it, and no name that Windows would read as another.</summary>
    /// <exception cref="ArgumentException">The path has another name; <paramref name="refusal"/> is the message.</exception>
    public static string[] Parts(string? path, string refusal)
    {
        if (string.IsNullOrEmpty(path))
        {
            return [];
        }

        var parts = path.Split('/');
        var bad = parts.Any(part => part is "" or "." or ".." || IsGit(part) || part.Contains('\0')
            || OperatingSystem.IsWindows() && (part.Contains('\\') || part.Contains(':') || part.EndsWith('.') || part.EndsWith(' ')));
        return bad ? throw new ArgumentException(refusal, nameof(path)) : parts;
    }

    /// <summary>The folder at these names below the root, reached through folders only, or null.</summary>
    public static string? Walk(string root, IEnumerable<string> parts)
    {
        var current = root;
        foreach (var part in parts)
        {
            if (Exact(current, part) is not DirectoryInfo next || FolderTree.IsLink(next))
            {
                return null;
            }

            current = Path.Combine(current, part);
        }

        return current;
    }

    /// <summary>The entries of a folder without <c>.git</c>, in no order. A link is an entry of its own kind.</summary>
    public static IEnumerable<(FileSystemInfo Entry, FolderEntryType Type)> Entries(string folder, CancellationToken cancellationToken)
    {
        foreach (var entry in new DirectoryInfo(FolderTree.Extended(folder)).EnumerateFileSystemInfos("*", Everything))
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (!IsGit(entry.Name))
            {
                yield return (entry, FolderTree.IsLink(entry) ? FolderEntryType.SymbolicLink : entry is DirectoryInfo ? FolderEntryType.Folder : FolderEntryType.File);
            }
        }
    }

    /// <summary>
    /// The file at these names below the root, as an unchanged file of the disk, or null when there is none. A link as the last name
    /// gives its target as text. <paramref name="shown"/> is the path in the answer; <paramref name="parts"/> holds at least one name.
    /// </summary>
    public static async Task<FileDiff?> ReadAsync(string root, string[] parts, string shown, bool force, CancellationToken cancellationToken)
    {
        if (Walk(root, parts[..^1]) is not { } folder || Exact(folder, parts[^1]) is not { } entry)
        {
            return null;
        }

        if (FolderTree.IsLink(entry))
        {
            return VersionFiles.LinkView(shown, entry.LinkTarget ?? string.Empty);
        }

        return entry is DirectoryInfo
            ? null
            : await VersionFiles.ReadDiskFileAsync(root, string.Join('/', parts), shown, "100644", untracked: false, force, cancellationToken);
    }

    /// <summary>The entry of a folder with exactly this name, as a listing gave it: a short name of Windows is not one.</summary>
    private static FileSystemInfo? Exact(string folder, string name) =>
        new DirectoryInfo(FolderTree.Extended(folder)).EnumerateFileSystemInfos("*", Everything).FirstOrDefault(entry => entry.Name == name);
}
