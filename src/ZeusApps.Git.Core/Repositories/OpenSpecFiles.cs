using System.Text;

namespace ZeusApps.Git.Repositories;

/// <summary>
/// The OpenSpec folder of one checkout. <paramref name="Folder"/> is the folder that is read: the folder at the place, or the target of the
/// link there. <paramref name="Place"/> is the place from the top of the checkout, spelled as on the disk.
/// </summary>
public sealed record OpenSpecRoot(string Folder, string Place, bool Linked);

/// <summary>One open change. <paramref name="Path"/> is from the OpenSpec folder.</summary>
public sealed record OpenSpecChange(string Name, string Path, TaskProgress Tasks, LedgerStatus? Status, DateTimeOffset? Edited);

/// <summary>The open changes, the last edited first, the one of the worktree, and how many specs and archived changes there are.</summary>
public sealed record OpenSpecOverview(string Place, bool Linked, IReadOnlyList<OpenSpecChange> Changes, string? WorktreeChange, int Specs, int Archived);

/// <summary>One entry of a folder of the OpenSpec folder. <paramref name="Path"/> is from the OpenSpec folder; a link has its target.</summary>
public sealed record OpenSpecEntry(string Name, string Path, FolderEntryType Type, string? Target);

/// <summary>
/// The OpenSpec folder of a checkout, read from the disk as it is now, also where git ignores it. A request names a path below the
/// folder, never a target. The folder itself may be a link; nothing below it is followed, no <c>.git</c> is listed or entered, and
/// nothing is written.
/// </summary>
public static class OpenSpecFiles
{
    private const int TasksLimit = 1024 * 1024;
    private const int LedgerStart = 4096;
    private const string Changes = "changes";
    private const string Specs = "specs";
    private const string Archive = "archive";

    private static readonly EnumerationOptions Everything = new() { AttributesToSkip = 0, IgnoreInaccessible = false };

    // One name, matched by the case rule of the system. A valid place holds no wildcard.
    private static readonly EnumerationOptions OneName = new() { AttributesToSkip = 0, IgnoreInaccessible = false, MatchType = MatchType.Simple };

    private static readonly string[] Planning = ["proposal.md", "design.md", Specs, "tasks.md"];

    /// <summary>
    /// The OpenSpec folder at the place, or null when there is none: the place is not valid, a folder above its last part is a link,
    /// or what is there is no folder (or link to a folder) that holds a folder <c>changes</c> or <c>specs</c>.
    /// </summary>
    public static OpenSpecRoot? Find(string topFolder, string? place)
    {
        place ??= OpenSpecPlace.Default;
        if (!OpenSpecPlace.IsValid(place))
        {
            return null;
        }

        try
        {
            var parts = place.Split('/');
            var current = topFolder;
            var names = new string[parts.Length];
            var linked = false;
            for (var i = 0; i < parts.Length; i++)
            {
                var entry = Named(current, parts[i]);
                if (entry is null)
                {
                    return null;
                }

                names[i] = entry.Name;
                var isLink = FolderTree.IsLink(entry);
                if (i == parts.Length - 1 && isLink)
                {
                    if (Target(current, entry.Name) is not { } target)
                    {
                        return null;
                    }

                    current = target;
                    linked = true;
                }
                else if (isLink || entry is not DirectoryInfo)
                {
                    return null;
                }
                else
                {
                    current = Path.Combine(current, entry.Name);
                }
            }

            return RealFolder(current, Changes) is null && RealFolder(current, Specs) is null ? null : new OpenSpecRoot(current, string.Join('/', names), linked);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return null;
        }
    }

    /// <summary>The overview of the folder, or null when the checkout has none.</summary>
    /// <exception cref="VersionFileNotFoundException">The folder cannot be read.</exception>
    public static OpenSpecOverview? Overview(string topFolder, string? place, string? branch, CancellationToken cancellationToken = default)
    {
        if (Find(topFolder, place) is not { } root)
        {
            return null;
        }

        try
        {
            var changes = new List<OpenSpecChange>();
            var archived = 0;
            if (RealFolder(root.Folder, Changes) is { } folder)
            {
                foreach (var name in Folders(folder))
                {
                    cancellationToken.ThrowIfCancellationRequested();
                    if (RepositoryPath.Comparer.Equals(name, Archive))
                    {
                        archived = Folders(Path.Combine(folder, name)).Count;
                    }
                    else
                    {
                        changes.Add(Change(Path.Combine(folder, name), name));
                    }
                }
            }

            var specs = RealFolder(root.Folder, Specs) is { } all ? Folders(all).Count : 0;
            var own = OpenSpecRules.ChangeOfWorktree(Path.GetFileName(RepositoryPath.Normalize(topFolder)), branch, changes.Select(change => change.Name));
            return new OpenSpecOverview(
                root.Place,
                root.Linked,
                [.. changes.OrderByDescending(change => change.Edited ?? DateTimeOffset.MinValue).ThenBy(change => change.Name, StringComparer.Ordinal)],
                own,
                specs,
                archived);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            throw new VersionFileNotFoundException(e.Message);
        }
    }

    /// <summary>
    /// The entries of one folder below the OpenSpec folder; an empty <paramref name="folder"/> is the OpenSpec folder itself. Folders
    /// come first, then by name; in the folder of a change the planning files lead, in reading order.
    /// </summary>
    /// <exception cref="ArgumentException">The path is not a plain relative path, or names a <c>.git</c>.</exception>
    /// <exception cref="VersionFileNotFoundException">There is no such folder now, or it cannot be read.</exception>
    public static IReadOnlyList<OpenSpecEntry> List(string topFolder, string? place, string? folder, CancellationToken cancellationToken = default)
    {
        var parts = Parts(folder);
        var root = Find(topFolder, place) ?? throw NotThere();
        try
        {
            var current = ContainedFolder.Walk(root.Folder, parts) ?? throw NotThere();
            var entries = ContainedFolder.Entries(current, cancellationToken)
                .Select(item => new OpenSpecEntry(
                    item.Entry.Name,
                    string.Join('/', [.. parts, item.Entry.Name]),
                    item.Type,
                    item.Type == FolderEntryType.SymbolicLink ? item.Entry.LinkTarget : null));

            var change = IsChange(parts);
            return [.. entries
                .OrderBy(entry => change ? Rank(entry.Name) : Planning.Length)
                .ThenBy(entry => entry.Type == FolderEntryType.Folder ? 0 : 1)
                .ThenBy(entry => entry.Name, StringComparer.Ordinal)];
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
    /// One file below the OpenSpec folder, as an unchanged file of the disk. Its path in the answer is from the top of the checkout. A
    /// link gives its target as text.
    /// </summary>
    /// <exception cref="ArgumentException">The path is empty or not a plain relative path, or names a <c>.git</c>.</exception>
    /// <exception cref="VersionFileNotFoundException">There is no such file now, or it cannot be read.</exception>
    public static async Task<FileDiff> ReadAsync(string topFolder, string? place, string? path, bool force, CancellationToken cancellationToken = default)
    {
        var parts = Parts(path);
        if (parts.Length == 0)
        {
            throw new ArgumentException("A path is needed.", nameof(path));
        }

        var root = Find(topFolder, place) ?? throw NotThere();
        var relative = string.Join('/', parts);
        var shown = $"{root.Place}/{relative}";
        try
        {
            return await ContainedFolder.ReadAsync(root.Folder, parts, shown, force, cancellationToken) ?? throw NotThere();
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

    private static VersionFileNotFoundException NotThere() => new("This is not there any more, or it is behind a link.");

    private static string[] Parts(string? path) => ContainedFolder.Parts(path, "This path cannot be read in the OpenSpec folder.");

    /// <summary>A folder of a change, open or archived.</summary>
    private static bool IsChange(string[] parts) =>
        parts.Length >= 2 && RepositoryPath.Comparer.Equals(parts[0], Changes)
        && (RepositoryPath.Comparer.Equals(parts[1], Archive) ? parts.Length == 3 : parts.Length == 2);

    private static int Rank(string name)
    {
        var rank = Array.FindIndex(Planning, planned => RepositoryPath.Comparer.Equals(planned, name));
        return rank < 0 ? Planning.Length : rank;
    }

    /// <summary>The entry of a folder with this name, by the case rule of the system, or null.</summary>
    private static FileSystemInfo? Named(string folder, string name) =>
        new DirectoryInfo(FolderTree.Extended(folder)).EnumerateFileSystemInfos(name, OneName).FirstOrDefault();

    /// <summary>The path of a folder in a folder that is a folder itself and no link, or null.</summary>
    private static string? RealFolder(string folder, string name) =>
        Named(folder, name) is DirectoryInfo found && !FolderTree.IsLink(found) ? Path.Combine(folder, found.Name) : null;

    private static FileInfo? RealFile(string folder, string name) =>
        Named(folder, name) is FileInfo found && !FolderTree.IsLink(found) ? found : null;

    private static List<string> Folders(string folder) =>
        [.. new DirectoryInfo(FolderTree.Extended(folder)).EnumerateDirectories("*", Everything)
            .Where(entry => !ContainedFolder.IsGit(entry.Name) && !FolderTree.IsLink(entry))
            .Select(entry => entry.Name)];

    /// <summary>The link at the place: its target when it is a folder that may be read, else null.</summary>
    private static string? Target(string folder, string name) =>
        LinkReader.Read(folder, name) is { Missing: false, TargetIsFolder: true } link
            // A network target is not asked for, and nothing inside a .git folder is read, as behind a link of All files.
            && !ContainedFolder.IsNetwork(link.Target)
            && !ContainedFolder.IsInGit(link.Target)
            ? link.Target
            : null;

    /// <summary>One open change. A file of it that cannot be read now counts as not there, so one change does not hide the others.</summary>
    private static OpenSpecChange Change(string folder, string name)
    {
        var tasks = TaskProgress.None;
        LedgerStatus? status = null;
        DateTimeOffset? edited = null;
        try
        {
            var list = RealFile(folder, "tasks.md");
            var ledger = RealFolder(folder, "reports") is { } reports ? RealFile(reports, "ledger.md") : null;
            foreach (var file in new[] { RealFile(folder, "proposal.md"), RealFile(folder, "design.md"), list, ledger })
            {
                if (file is not null && (edited is null || file.LastWriteTimeUtc > edited.Value.UtcDateTime))
                {
                    edited = new DateTimeOffset(file.LastWriteTimeUtc, TimeSpan.Zero);
                }
            }

            if (list is not null && list.Length <= TasksLimit)
            {
                tasks = OpenSpecRules.Progress(Start(list.FullName, TasksLimit));
            }

            if (ledger is not null)
            {
                status = OpenSpecRules.Status(Start(ledger.FullName, LedgerStart));
            }
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            // What was read so far stands.
        }

        return new OpenSpecChange(name, $"{Changes}/{name}", tasks, status, edited);
    }

    /// <summary>The first bytes of a file as text. The share mode lets another program write, rename and delete meanwhile.</summary>
    private static string Start(string file, int limit)
    {
        using var stream = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
        var bytes = new byte[(int)Math.Min(limit, stream.Length)];
        var read = stream.ReadAtLeast(bytes, bytes.Length, throwOnEndOfStream: false);
        return Encoding.UTF8.GetString(bytes, 0, read);
    }
}
