namespace ZeusApps.Git.Repositories;

/// <summary>
/// The files behind a link of the working folder, read only, one level at a time (design decision 11). A request names a link and a
/// path below it, never a target: only a link that <see cref="LinkReader"/> reports now is taken, the app reads its target itself,
/// follows no link below it and enters no <c>.git</c>.
/// </summary>
public static class LinkFiles
{
    private static readonly EnumerationOptions Everything = new() { AttributesToSkip = 0, IgnoreInaccessible = false };

    /// <summary>The entries of one folder behind a link. Their paths start with the link's path.</summary>
    /// <exception cref="ArgumentException">The path below the link is not a plain relative path, or names a <c>.git</c>.</exception>
    /// <exception cref="VersionFileNotFoundException">There is no such link or folder now, or it cannot be read.</exception>
    /// <exception cref="GitException">Git failed; its message is the exception's message.</exception>
    public static async Task<IReadOnlyList<FolderEntry>> ListAsync(
        GitClient git, RepositoryLocation location, string link, string? folder, CancellationToken cancellationToken = default)
    {
        var parts = Parts(folder);
        var found = await LinkAsync(git, location, link, cancellationToken);
        if (!found.TargetIsFolder)
        {
            throw new VersionFileNotFoundException("The target of the link is not a folder.");
        }

        var shown = parts.Length == 0 ? link : $"{link}/{string.Join('/', parts)}";
        try
        {
            var current = Path.TrimEndingDirectorySeparator(found.Target);
            foreach (var part in parts)
            {
                if (Find(current, part) is not DirectoryInfo next || FolderTree.IsLink(next))
                {
                    throw NotThere();
                }

                current = Path.Combine(current, part);
            }

            var entries = new List<FolderEntry>();
            foreach (var entry in new DirectoryInfo(FolderTree.Extended(current)).EnumerateFileSystemInfos("*", Everything))
            {
                cancellationToken.ThrowIfCancellationRequested();
                if (!IsGit(entry.Name))
                {
                    var type = FolderTree.IsLink(entry) ? FolderEntryType.SymbolicLink : entry is DirectoryInfo ? FolderEntryType.Folder : FolderEntryType.File;
                    entries.Add(new FolderEntry(entry.Name, $"{shown}/{entry.Name}", type));
                }
            }

            return [.. entries.OrderBy(entry => entry.Type == FolderEntryType.Folder ? 0 : 1).ThenBy(entry => entry.Name, StringComparer.Ordinal)];
        }
        catch (DirectoryNotFoundException)
        {
            throw NotThere();
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            throw new VersionFileNotFoundException(e.Message);
        }
    }

    /// <summary>
    /// One file behind a link, as an unchanged file of the working folder. An empty <paramref name="path"/> reads the target of a
    /// link to a file. A link below the target gives its own target as text.
    /// </summary>
    /// <exception cref="ArgumentException">The path below the link is not a plain relative path, or names a <c>.git</c>.</exception>
    /// <exception cref="VersionFileNotFoundException">There is no such link or file now, or it cannot be read.</exception>
    /// <exception cref="GitException">Git failed; its message is the exception's message.</exception>
    public static async Task<FileDiff> ReadAsync(
        GitClient git, RepositoryLocation location, string link, string? path, bool force, CancellationToken cancellationToken = default)
    {
        var parts = Parts(path);
        var found = await LinkAsync(git, location, link, cancellationToken);
        if (found.TargetIsFolder == (parts.Length == 0))
        {
            throw NotThere();
        }

        var shown = parts.Length == 0 ? link : $"{link}/{string.Join('/', parts)}";
        var target = Path.TrimEndingDirectorySeparator(found.Target);
        var root = target;
        var relative = string.Join('/', parts);
        try
        {
            if (parts.Length == 0)
            {
                root = Path.GetDirectoryName(target) ?? throw NotThere();
                relative = Path.GetFileName(target);
            }
            else
            {
                var current = target;
                for (var i = 0; i < parts.Length; i++)
                {
                    var entry = Find(current, parts[i]) ?? throw NotThere();
                    var isLink = FolderTree.IsLink(entry);
                    if (i == parts.Length - 1 && isLink)
                    {
                        return VersionFiles.LinkView(shown, entry.LinkTarget ?? string.Empty);
                    }

                    if (isLink || entry is DirectoryInfo != i < parts.Length - 1)
                    {
                        throw NotThere();
                    }

                    current = Path.Combine(current, parts[i]);
                }
            }

            return await VersionFiles.ReadDiskFileAsync(root, relative, shown, "100644", untracked: false, force, cancellationToken);
        }
        catch (Exception e) when (e is DirectoryNotFoundException or FileNotFoundException)
        {
            throw NotThere();
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            throw new VersionFileNotFoundException(e.Message);
        }
    }

    private static VersionFileNotFoundException NotThere() => new("This is not there any more, or it is behind another link.");

    private static bool IsGit(string name) => name.Equals(".git", StringComparison.OrdinalIgnoreCase);

    /// <summary>The names of a path below a link. Nothing that could leave the target, and no name that Windows would read as another.</summary>
    private static string[] Parts(string? path)
    {
        if (string.IsNullOrEmpty(path))
        {
            return [];
        }

        var parts = path.Split('/');
        var bad = parts.Any(part => part is "" or "." or ".." || IsGit(part) || part.Contains('\0')
            || OperatingSystem.IsWindows() && (part.Contains('\\') || part.Contains(':') || part.EndsWith('.') || part.EndsWith(' ')));
        return bad ? throw new ArgumentException("This path cannot be read behind a link.", nameof(path)) : parts;
    }

    /// <summary>The link of the working folder at this path, as it is now, with a target that may be read.</summary>
    private static async Task<WorktreeLink> LinkAsync(GitClient git, RepositoryLocation location, string path, CancellationToken cancellationToken)
    {
        var link = (await LinkReader.ReadAsync(git, location.TopFolder, cancellationToken)).FirstOrDefault(found => found.Path == path)
            ?? throw new VersionFileNotFoundException("There is no link at this path any more.");
        // A network target is not asked for, as when the links are read.
        if (link.Target.StartsWith(@"\\", StringComparison.Ordinal))
        {
            throw new VersionFileNotFoundException($"The target {link.Target} is on the network and is not read.");
        }

        if (link.Missing)
        {
            throw new VersionFileNotFoundException($"The target {link.Target} does not exist.");
        }

        return link.Target.Split('/', '\\').Any(IsGit)
            ? throw new VersionFileNotFoundException("The target is inside a .git folder and is not read.")
            : link;
    }

    /// <summary>The entry of a folder with exactly this name: a short name of Windows is not one.</summary>
    private static FileSystemInfo? Find(string folder, string name) =>
        new DirectoryInfo(FolderTree.Extended(folder)).EnumerateFileSystemInfos("*", Everything).FirstOrDefault(entry => entry.Name == name);
}
