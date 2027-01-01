using System.Text;

namespace ZeusApps.Git.Repositories;

public enum FolderEntryType
{
    File,
    Folder,
    SymbolicLink,
    Submodule,
}

/// <summary>One entry of a folder of a version: its name, its path from the top folder and what it is.</summary>
public sealed record FolderEntry(string Name, string Path, FolderEntryType Type);

/// <summary>The file is not in the version that the target shows (it was removed, or git does not list it).</summary>
public sealed class VersionFileNotFoundException(string message) : Exception(message);

internal enum VersionSourceKind
{
    Tree,
    Index,
    WorkingTree,
}

/// <summary>Where a part of a version is read from. A tree is named by its commit or tree ID.</summary>
internal sealed record VersionSource(VersionSourceKind Kind, string? Tree = null);

/// <summary>
/// Decision 1 of browsing unchanged files: the one place that maps a change target to the version that the list and the reader
/// show, so both always agree. A commit shows its own tree, a stash the stash commit with the tree of its untracked files, a
/// comparison its second side, the staged group the index, and the unstaged group and a comparison with the files as they are now
/// the working folder.
/// </summary>
internal static class VersionSources
{
    public static async Task<IReadOnlyList<VersionSource>> ResolveAsync(GitClient git, RepositoryLocation location, ChangeTarget target, CancellationToken cancellationToken)
    {
        target.Validate();
        switch (target.Kind)
        {
            // A validated full hash is listed as it is: git fails with its own message for one that does not exist.
            case ChangeTargetKind.Commit:
                return [new VersionSource(VersionSourceKind.Tree, target.Hash!)];
            case ChangeTargetKind.Stash:
                {
                    var (commit, parents) = await ChangePlan.ReadCommitAsync(git, location, target.Hash!, cancellationToken);
                    return parents.Length > 2
                        ? [new VersionSource(VersionSourceKind.Tree, commit), new VersionSource(VersionSourceKind.Tree, parents[2])]
                        : [new VersionSource(VersionSourceKind.Tree, commit)];
                }

            case ChangeTargetKind.Compare:
                return [new VersionSource(VersionSourceKind.Tree, target.Other!)];
            case ChangeTargetKind.Staged:
                return [new VersionSource(VersionSourceKind.Index)];
            default:
                return [new VersionSource(VersionSourceKind.WorkingTree)];
        }
    }
}

/// <summary>
/// Decisions 2 and 3: one folder of a version, one level at a time, and the content of one file of a version that the file list
/// shows without a change. Reading never writes to the repository. Paths are given after <c>--</c> with literal pathspecs.
/// </summary>
public static class VersionFiles
{
    private const string TreeMode = "040000";

    /// <summary>One file of git's output: a path, its mode, and the blob or commit ID where the source has one.</summary>
    private sealed record Item(string Path, string Mode, string Id, long? Size = null);

    /// <exception cref="ArgumentException">A hash of the target is not a full hash, or the folder is rooted or leaves the repository.</exception>
    /// <exception cref="GitException">Git failed; its message is the exception's message.</exception>
    public static async Task<IReadOnlyList<FolderEntry>> ListFolderAsync(
        GitClient git, RepositoryLocation location, ChangeTarget target, string? folder, CancellationToken cancellationToken = default)
    {
        folder = NormalizeFolder(folder);
        var sources = await VersionSources.ResolveAsync(git, location, target, cancellationToken);
        var entries = new Dictionary<string, FolderEntry>(StringComparer.Ordinal);
        foreach (var source in sources)
        {
            foreach (var item in await ListItemsAsync(git, location, source, folder, cancellationToken))
            {
                Add(entries, item, folder);
            }
        }

        return [.. entries.Values
            .OrderBy(entry => entry.Type == FolderEntryType.Folder ? 0 : 1)
            .ThenBy(entry => entry.Name, StringComparer.Ordinal)];
    }

    /// <exception cref="ArgumentException">A hash of the target is not a full hash, or the path is empty, rooted or leaves the repository.</exception>
    /// <exception cref="VersionFileNotFoundException">The file is not in the version.</exception>
    /// <exception cref="GitException">Git failed; its message is the exception's message.</exception>
    public static async Task<FileDiff> ReadAsync(
        GitClient git, RepositoryLocation location, ChangeTarget target, string path, bool force, CancellationToken cancellationToken = default)
    {
        FileDiffReader.ValidatePath(path);
        var sources = await VersionSources.ResolveAsync(git, location, target, cancellationToken);
        foreach (var source in sources)
        {
            var item = await FindAsync(git, location, source, path, cancellationToken);
            if (item is null)
            {
                continue;
            }

            return source.Kind == VersionSourceKind.WorkingTree
                ? await ReadWorkingFileAsync(git, location, item, force, cancellationToken)
                : await ReadBlobFileAsync(git, location, item, force, cancellationToken);
        }

        throw new VersionFileNotFoundException("The file is not in this version.");
    }

    private static string? NormalizeFolder(string? folder)
    {
        if (string.IsNullOrEmpty(folder))
        {
            return null;
        }

        FileDiffReader.ValidatePath(folder);
        folder = folder.TrimEnd('/');
        return folder.Length == 0 ? null : folder;
    }

    private static void Add(Dictionary<string, FolderEntry> entries, Item item, string? folder)
    {
        var prefix = folder is null ? string.Empty : folder + "/";
        if (!item.Path.StartsWith(prefix, StringComparison.Ordinal))
        {
            return;
        }

        var rest = item.Path[prefix.Length..];
        var slash = rest.IndexOf('/');
        if (slash >= 0 || item.Mode == TreeMode)
        {
            var name = slash >= 0 ? rest[..slash] : rest;
            entries[name] = new FolderEntry(name, prefix + name, FolderEntryType.Folder);
            return;
        }

        if (rest.Length == 0 || entries.TryGetValue(rest, out var existing) && existing.Type == FolderEntryType.Folder)
        {
            return;
        }

        var type = item.Mode switch
        {
            DiffRecord.SymbolicLink => FolderEntryType.SymbolicLink,
            DiffRecord.Submodule => FolderEntryType.Submodule,
            _ => FolderEntryType.File,
        };
        entries[rest] = new FolderEntry(rest, prefix + rest, type);
    }

    private static async Task<List<Item>> ListItemsAsync(GitClient git, RepositoryLocation location, VersionSource source, string? folder, CancellationToken cancellationToken)
    {
        var pathspec = folder is null ? null : folder + "/";
        switch (source.Kind)
        {
            case VersionSourceKind.Tree:
                return ParseTree((await git.RunCheckedAsync(location.TopFolder, GitCommands.TreeEntries(source.Tree!, pathspec), cancellationToken)).StandardOutputText);
            case VersionSourceKind.Index:
                return ParseIndex((await git.RunCheckedAsync(location.TopFolder, GitCommands.IndexEntries(pathspec), cancellationToken)).StandardOutputText);
            default:
                {
                    using var group = new ReadGroup(cancellationToken);
                    var tracked = group.Add(token => git.RunCheckedAsync(location.TopFolder, GitCommands.IndexEntries(pathspec), token));
                    var others = group.Add(token => git.RunCheckedAsync(location.TopFolder, GitCommands.OtherEntries(pathspec), token));
                    await group.WaitAsync();
                    var items = ParseIndex((await tracked).StandardOutputText);
                    AddUntracked(items, location, folder, (await others).StandardOutputText);
                    return items;
                }
        }
    }

    /// <summary>
    /// The untracked entries of the next level of the working folder. Git lists the files below a link or junction as well; they are
    /// never listed: nothing is listed in a folder that is below a link, and a link to a folder is one entry that does not open.
    /// </summary>
    private static void AddUntracked(List<Item> items, RepositoryLocation location, string? folder, string output)
    {
        var top = Path.GetFullPath(location.TopFolder);
        var prefix = folder is null ? string.Empty : folder + "/";
        if (folder is not null && FileDiffReader.ContainsLink(top, Path.Combine(top, folder)))
        {
            return;
        }

        var seen = new HashSet<string>(StringComparer.Ordinal);
        foreach (var path in output.Split('\0', StringSplitOptions.RemoveEmptyEntries))
        {
            if (!path.StartsWith(prefix, StringComparison.Ordinal))
            {
                continue;
            }

            var rest = path.AsSpan(prefix.Length);
            var slash = rest.IndexOf('/');
            if (slash < 0)
            {
                items.Add(new Item(path, IsLink(Path.Combine(top, path)) ? DiffRecord.SymbolicLink : "100644", string.Empty));
            }
            else if (slash == rest.Length - 1)
            {
                // A repository inside this one comes as a folder name with a slash and is a submodule-like entry.
                items.Add(new Item(path.TrimEnd('/'), DiffRecord.Submodule, string.Empty));
            }
            else
            {
                var name = prefix + rest[..slash].ToString();
                if (seen.Add(name))
                {
                    items.Add(FileDiffReader.ContainsLink(top, Path.Combine(top, name))
                        ? new Item(name, DiffRecord.SymbolicLink, string.Empty)
                        : new Item(name + "/", TreeMode, string.Empty));
                }
            }
        }
    }

    private static bool IsLink(string fullPath)
    {
        try
        {
            return new FileInfo(fullPath).LinkTarget is not null;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return false;
        }
    }

    /// <summary><c>mode SP type SP id SP size TAB path</c> entries separated by NUL (the size is <c>-</c> for a folder or a gitlink).</summary>
    private static List<Item> ParseTree(string text)
    {
        var items = new List<Item>();
        foreach (var entry in text.Split('\0', StringSplitOptions.RemoveEmptyEntries))
        {
            var tab = entry.IndexOf('\t');
            var head = entry[..Math.Max(tab, 0)].Split(' ', StringSplitOptions.RemoveEmptyEntries);
            if (tab < 0 || head.Length < 4)
            {
                throw new GitException("git gave an unexpected answer for the files of the folder.", 0, "ls-tree");
            }

            items.Add(new Item(entry[(tab + 1)..], head[1] == "tree" ? TreeMode : head[0], head[2], long.TryParse(head[3], out var size) ? size : null));
        }

        return items;
    }

    /// <summary><c>mode SP id SP stage TAB path</c> entries separated by NUL. A conflicted path comes more than once.</summary>
    private static List<Item> ParseIndex(string text)
    {
        var items = new List<Item>();
        foreach (var entry in text.Split('\0', StringSplitOptions.RemoveEmptyEntries))
        {
            var tab = entry.IndexOf('\t');
            var head = entry[..Math.Max(tab, 0)].Split(' ');
            if (tab < 0 || head.Length < 3)
            {
                throw new GitException("git gave an unexpected answer for the files of the folder.", 0, "ls-tree");
            }

            items.Add(new Item(entry[(tab + 1)..], head[0], head[1]));
        }

        return items;
    }

    private static async Task<Item?> FindAsync(GitClient git, RepositoryLocation location, VersionSource source, string path, CancellationToken cancellationToken)
    {
        switch (source.Kind)
        {
            case VersionSourceKind.Tree:
                {
                    var result = await git.RunCheckedAsync(location.TopFolder, GitCommands.TreeEntries(source.Tree!, path), cancellationToken);
                    return ParseTree(result.StandardOutputText).FirstOrDefault(item => item.Path == path && item.Mode != TreeMode);
                }

            case VersionSourceKind.Index:
                return await FindInIndexAsync(git, location, path, cancellationToken);
            default:
                {
                    // Only what git lists is read from the disk: a tracked file, or an untracked one that is not ignored.
                    var tracked = await FindInIndexAsync(git, location, path, cancellationToken);
                    if (tracked is not null)
                    {
                        return tracked;
                    }

                    var others = await git.RunCheckedAsync(location.TopFolder, GitCommands.OtherEntries(path), cancellationToken);
                    var listed = others.StandardOutputText.Split('\0', StringSplitOptions.RemoveEmptyEntries);
                    if (listed.Contains(path, StringComparer.Ordinal))
                    {
                        return new Item(path, "100644", string.Empty);
                    }

                    // A repository inside the working folder is listed as the folder name with a slash.
                    if (listed.Contains(path + "/", StringComparer.Ordinal))
                    {
                        return new Item(path, DiffRecord.Submodule, string.Empty);
                    }

                    // Git for Windows lists the files below a junction, never the junction itself. The listing shows it as a link, so it opens as one.
                    return listed.Any(entry => entry.StartsWith(path + "/", StringComparison.Ordinal)) && FileDiffReader.ContainsLink(Path.GetFullPath(location.TopFolder), Path.Combine(Path.GetFullPath(location.TopFolder), path))
                        ? new Item(path, DiffRecord.SymbolicLink, string.Empty)
                        : null;
                }
        }
    }

    private static async Task<Item?> FindInIndexAsync(GitClient git, RepositoryLocation location, string path, CancellationToken cancellationToken)
    {
        var result = await git.RunCheckedAsync(location.TopFolder, GitCommands.IndexEntries(path), cancellationToken);
        return ParseIndex(result.StandardOutputText).FirstOrDefault(item => item.Path == path);
    }

    private static FileDiff Describe(Item item, FileDiffKind kind, long? size, bool untracked = false) =>
        FileDiff.Empty(kind, ChangeKind.Unchanged, item.Path, null, item.Mode, item.Mode) with
        {
            OldSize = size,
            NewSize = size,
            Untracked = untracked,
        };

    private static async Task<FileDiff> ReadBlobFileAsync(GitClient git, RepositoryLocation location, Item item, bool force, CancellationToken cancellationToken)
    {
        if (item.Mode == DiffRecord.Submodule)
        {
            return Describe(item, FileDiffKind.Submodule, null) with { OldTarget = item.Id, NewTarget = item.Id };
        }

        var size = item.Size ?? await FileDiffReader.BlobSizeAsync(git, location, item.Id, cancellationToken);
        if (item.Mode == DiffRecord.SymbolicLink)
        {
            var link = Encoding.UTF8.GetString(await ReadBlobAsync(git, location, item.Id, cancellationToken)).TrimEnd('\n', '\r');
            return Describe(item, FileDiffKind.SymbolicLink, size) with { OldTarget = link, NewTarget = link };
        }

        if (FileDiffReader.IsRasterPath(item.Path) && await FileDiffReader.ReadImageBlobAsync(git, location, item.Id, item.Mode, size, cancellationToken) is { } image)
        {
            return Describe(item, FileDiffKind.Binary, size) with { NewImage = image };
        }

        if (!force && size > FileDiffReader.SizeLimit)
        {
            return Describe(item, await FileDiffReader.BlobLooksBinaryAsync(git, location, item.Id, cancellationToken) ? FileDiffKind.Binary : FileDiffKind.TooLarge, size);
        }

        return Text(Describe(item, FileDiffKind.Text, size), await ReadBlobAsync(git, location, item.Id, cancellationToken));
    }

    private static async Task<byte[]> ReadBlobAsync(GitClient git, RepositoryLocation location, string id, CancellationToken cancellationToken) =>
        (await git.RunCheckedAsync(location.TopFolder, GitCommands.ObjectContent(id), cancellationToken)).StandardOutput;

    private static async Task<FileDiff> ReadWorkingFileAsync(GitClient git, RepositoryLocation location, Item item, bool force, CancellationToken cancellationToken)
    {
        var untracked = item.Id.Length == 0;
        if (item.Mode == DiffRecord.Submodule)
        {
            return Describe(item, FileDiffKind.Submodule, null, untracked) with { OldTarget = item.Id, NewTarget = item.Id };
        }

        var top = Path.GetFullPath(location.TopFolder);
        var full = Path.GetFullPath(Path.Combine(top, item.Path));
        if (!FileDiffReader.IsInsideWithoutLinkAbove(top, full))
        {
            throw new VersionFileNotFoundException("The file is not in this version.");
        }

        return await ReadDiskFileAsync(top, item.Path, item.Path, item.Mode, untracked, force, cancellationToken);
    }

    /// <summary>The view of a link: its target as text. A link is never followed.</summary>
    internal static FileDiff LinkView(string shown, string target, long? size = null, bool untracked = false)
    {
        var item = new Item(shown, DiffRecord.SymbolicLink, string.Empty);
        return Describe(item, FileDiffKind.SymbolicLink, size, untracked) with { OldTarget = target, NewTarget = target };
    }

    /// <summary>
    /// A file of the disk as an unchanged file: with the size limit, the binary check and the image preview. The caller has checked
    /// that no folder between <paramref name="root"/> and the file is a link. <paramref name="shown"/> is the path that the view names.
    /// </summary>
    internal static async Task<FileDiff> ReadDiskFileAsync(
        string root, string relative, string shown, string mode, bool untracked, bool force, CancellationToken cancellationToken)
    {
        var item = new Item(shown, mode, string.Empty);
        var full = Path.GetFullPath(Path.Combine(root, relative));
        FileInfo info;
        string? linkTarget;
        try
        {
            info = new FileInfo(full);
            linkTarget = info.LinkTarget;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            throw new VersionFileNotFoundException("The file is not in this version.");
        }

        if (linkTarget is not null)
        {
            return LinkView(shown, linkTarget, untracked: untracked);
        }

        if (!info.Exists)
        {
            throw new VersionFileNotFoundException("The file is not in this version.");
        }

        var size = info.Length;
        if (item.Mode == DiffRecord.SymbolicLink)
        {
            // A link that was checked out as a plain file (no link support): the file holds the target.
            var text = Encoding.UTF8.GetString(await ReadFileAsync(full, 4096, cancellationToken)).TrimEnd('\n', '\r');
            return Describe(item, FileDiffKind.SymbolicLink, size, untracked) with { OldTarget = text, NewTarget = text };
        }

        if (FileDiffReader.IsRasterPath(shown) && await FileDiffReader.ReadWorkingImageAsync(root, relative, item.Mode, size, cancellationToken) is { } image)
        {
            return Describe(item, FileDiffKind.Binary, size, untracked) with { NewImage = image };
        }

        if (!force && size > FileDiffReader.SizeLimit)
        {
            return Describe(item, UntrackedFiles.LooksBinary(root, relative) ? FileDiffKind.Binary : FileDiffKind.TooLarge, size, untracked);
        }

        return Text(Describe(item, FileDiffKind.Text, size, untracked), await ReadFileAsync(full, int.MaxValue, cancellationToken));
    }

    private static async Task<byte[]> ReadFileAsync(string full, int limit, CancellationToken cancellationToken)
    {
        try
        {
            await using var stream = new FileStream(full, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete, 8192, FileOptions.Asynchronous | FileOptions.SequentialScan);
            using var buffer = new MemoryStream();
            var bytes = new byte[8192];
            int read;
            while (buffer.Length < limit && (read = await stream.ReadAsync(bytes.AsMemory(0, (int)Math.Min(bytes.Length, limit - buffer.Length)), cancellationToken)) > 0)
            {
                buffer.Write(bytes, 0, read);
            }

            return buffer.ToArray();
        }
        catch (Exception e) when (e is FileNotFoundException or DirectoryNotFoundException)
        {
            throw new VersionFileNotFoundException("The file is not in this version.");
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            throw new GitException(e.Message, 0, "cat-file");
        }
    }

    /// <summary>
    /// The lines of a text file, every one as an unchanged line, with the endings and the missing final newline as
    /// <see cref="PatchParser"/> reports them for a diff. A file that holds a NUL byte near its start is binary, as for git.
    /// </summary>
    private static FileDiff Text(FileDiff header, byte[] bytes)
    {
        if (bytes.AsSpan(0, Math.Min(bytes.Length, UntrackedFiles.BinaryProbeLength)).Contains((byte)0))
        {
            return header with { Kind = FileDiffKind.Binary };
        }

        var text = Encoding.UTF8.GetString(bytes);
        var lines = new List<string>();
        var carriageReturns = 0;
        var start = 0;
        while (start < text.Length)
        {
            var end = text.IndexOf('\n', start);
            var stop = end < 0 ? text.Length : end;
            var cr = stop > start && text[stop - 1] == '\r' && end >= 0;
            lines.Add(text[start..(cr ? stop - 1 : stop)]);
            carriageReturns += cr ? 1 : 0;
            start = end < 0 ? text.Length : end + 1;
        }

        var noFinalNewline = text.Length > 0 && text[^1] != '\n';
        var terminated = lines.Count - (noFinalNewline ? 1 : 0);
        var endings = PatchParser.Endings(terminated, carriageReturns);
        return header with
        {
            Kinds = new string(' ', lines.Count),
            Lines = lines,
            OldNoFinalNewline = noFinalNewline,
            NewNoFinalNewline = noFinalNewline,
            OldEndings = endings,
            NewEndings = endings,
        };
    }
}
