namespace ZeusApps.Git.Repositories;

/// <summary>
/// The files behind a link of the working folder, read only, one level at a time (design decision 11). A request names a link and a
/// path below it, never a target: only a link that All files shows now is taken (<see cref="LinkReader.FindAsync"/>), the app reads its target itself,
/// follows no link below it and enters no <c>.git</c>.
/// </summary>
public static class LinkFiles
{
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
            var current = ContainedFolder.Walk(Path.TrimEndingDirectorySeparator(found.Target), parts) ?? throw NotThere();
            var entries = ContainedFolder.Entries(current, cancellationToken)
                .Select(item => new FolderEntry(item.Entry.Name, $"{shown}/{item.Entry.Name}", item.Type));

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
        try
        {
            if (parts.Length > 0)
            {
                return await ContainedFolder.ReadAsync(target, parts, shown, force, cancellationToken) ?? throw NotThere();
            }

            var folder = Path.GetDirectoryName(target) ?? throw NotThere();
            return await VersionFiles.ReadDiskFileAsync(folder, Path.GetFileName(target), shown, "100644", untracked: false, force, cancellationToken);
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

    private static string[] Parts(string? path) => ContainedFolder.Parts(path, "This path cannot be read behind a link.");

    /// <summary>The link of the working folder at this path, as it is now, with a target that may be read.</summary>
    private static async Task<WorktreeLink> LinkAsync(GitClient git, RepositoryLocation location, string path, CancellationToken cancellationToken)
    {
        var link = await LinkReader.FindAsync(git, location.TopFolder, path, cancellationToken)
            ?? throw new VersionFileNotFoundException("There is no link at this path any more.");
        // A network target is not asked for, as when the links are read.
        if (ContainedFolder.IsNetwork(link.Target))
        {
            throw new VersionFileNotFoundException($"The target {link.Target} is on the network and is not read.");
        }

        if (link.Missing)
        {
            throw new VersionFileNotFoundException($"The target {link.Target} does not exist.");
        }

        return ContainedFolder.IsInGit(link.Target)
            ? throw new VersionFileNotFoundException("The target is inside a .git folder and is not read.")
            : link;
    }
}
