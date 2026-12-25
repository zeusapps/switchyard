using System.Text;

namespace ZeusApps.Git.Repositories;

/// <summary>What the app can say about committing now (decision 5). Reading it never changes the repository.</summary>
/// <param name="InProgress"><c>merge</c>, <c>rebase</c>, <c>cherry-pick</c> or <c>revert</c> while one is unfinished, else null.</param>
/// <param name="HasCommit">False before the first commit.</param>
/// <param name="Detached">True while <c>HEAD</c> names a commit and no branch.</param>
/// <param name="PreparedMessage">The text git prepared in <c>MERGE_MSG</c> or <c>SQUASH_MSG</c> without its comment lines, or null.</param>
/// <param name="LastMessage">The message of the last commit, or null before the first one.</param>
public sealed record CommitState(string? InProgress, bool HasCommit, bool Detached, string? PreparedMessage, string? LastMessage);

/// <summary>
/// The writes of the staging change (decisions 3 to 5). Every method runs with the repository's write queue already held by the
/// caller, and none of them reads or changes git's configuration. Paths are relative to the top folder and are given to git after
/// <c>--</c> with <c>--literal-pathspecs</c>, so no name is read as an option or a pattern.
/// </summary>
internal static class RepositoryWriter
{
    private static readonly string[] Literal = ["--literal-pathspecs"];

    private static string[] CheckPaths(IReadOnlyList<string> paths)
    {
        if (paths.Count == 0)
        {
            throw new ArgumentException("At least one path is needed.", nameof(paths));
        }

        foreach (var path in paths)
        {
            FileDiffReader.ValidatePath(path);
        }

        return [.. paths.Distinct(StringComparer.Ordinal)];
    }

    // The paths go to git on standard input, so their number and length never meet the limit of a command line.
    private static readonly string[] FromStandardInput = ["--pathspec-from-file=-", "--pathspec-file-nul"];

    private static byte[] PathList(IEnumerable<string> paths) => Encoding.UTF8.GetBytes(string.Concat(paths.Select(path => path + "\0")));

    /// <summary>
    /// The given paths that git lists as tracked (<c>--cached</c>) or as untracked and not ignored (<c>--others</c>). <c>ls-files</c>
    /// cannot read pathspecs from standard input, so the paths go in batches that stay far below the command-line limit.
    /// </summary>
    private static async Task<HashSet<string>> ListAsync(GitClient git, RepositoryLocation location, string kind, IReadOnlyList<string> paths)
    {
        const int BatchLength = 16_000;
        var found = new HashSet<string>(StringComparer.Ordinal);
        var batch = new List<string>();
        var length = 0;
        foreach (var path in paths.Append(null))
        {
            if (batch.Count > 0 && (path is null || length + path.Length + 1 > BatchLength))
            {
                string[] arguments = kind == "--others"
                    ? [.. Literal, "ls-files", "-z", "--others", "--exclude-standard", "--", .. batch]
                    : [.. Literal, "ls-files", "-z", "--cached", "--", .. batch];
                found.UnionWith(Names((await git.RunCheckedAsync(location.TopFolder, arguments)).StandardOutputText));
                batch.Clear();
                length = 0;
            }

            if (path is not null)
            {
                batch.Add(path);
                length += path.Length + 1;
            }
        }

        return found;
    }

    /// <summary>Git's message: its standard error, and its standard output when it said nothing else (a hook may use either).</summary>
    internal static string Message(Processes.ProcessResult result)
    {
        var error = result.StandardErrorText.Trim();
        var output = result.StandardOutputText.Trim();
        return error.Length > 0 && output.Length > 0 ? output + "\n" + error : error + output;
    }

    public static async Task StageAsync(GitClient git, RepositoryLocation location, IReadOnlyList<string> paths)
    {
        var checkedPaths = CheckPaths(paths);
        await git.RunWriteCheckedAsync(location.TopFolder, [.. Literal, "add", "-A", .. FromStandardInput], PathList(checkedPaths));
    }

    public static async Task UnstageAsync(GitClient git, RepositoryLocation location, IReadOnlyList<string> paths)
    {
        var checkedPaths = CheckPaths(paths);
        // One command for both cases: it also works before the first commit, and with HEAD it takes both paths of a rename.
        await git.RunWriteCheckedAsync(location.TopFolder, [.. Literal, "reset", "-q", .. FromStandardInput], PathList(checkedPaths));
    }

    /// <summary>
    /// Restores tracked files from the index and deletes untracked ones. Each path has to be exactly a tracked file, or a file
    /// that git neither tracks nor ignores: a folder or an ignored file is refused before anything changes. A symbolic link is
    /// removed itself, and its target is never touched. A restore never clears a place that something else has taken.
    /// </summary>
    public static async Task DiscardAsync(GitClient git, RepositoryLocation location, IReadOnlyList<string> paths)
    {
        var checkedPaths = CheckPaths(paths);
        RefuseBehindLink(location, checkedPaths);
        var tracked = await ListAsync(git, location, "--cached", checkedPaths);
        var untracked = await ListAsync(git, location, "--others", checkedPaths);
        var restore = new List<string>();
        var delete = new List<string>();
        foreach (var path in checkedPaths)
        {
            if (tracked.Contains(path))
            {
                restore.Add(path);
            }
            else if (untracked.Contains(path))
            {
                delete.Add(path);
            }
            else
            {
                throw new ArgumentException($"'{path}' is not a tracked or untracked file that can be discarded.", nameof(paths));
            }
        }

        await RefuseTakenPlaceAsync(git, location, restore);
        foreach (var path in delete)
        {
            var full = Path.GetFullPath(Path.Combine(location.TopFolder, path));
            if (!FileDiffReader.IsInsideWithoutLinkAbove(location.TopFolder, full))
            {
                throw new ArgumentException($"'{path}' is not inside the repository.", nameof(paths));
            }

            if (IsRealFolder(full))
            {
                throw new ArgumentException($"'{path}' is a folder, and a folder is never deleted.", nameof(paths));
            }
        }

        if (restore.Count > 0)
        {
            await git.RunWriteCheckedAsync(location.TopFolder, [.. Literal, "restore", "--worktree", .. FromStandardInput], PathList(restore));
        }

        foreach (var path in delete)
        {
            DeleteUntracked(Path.GetFullPath(Path.Combine(location.TopFolder, path)), path);
        }
    }

    /// <summary>
    /// Nothing is changed through a link: one path behind a link refuses the whole discard, before anything changes. A link itself
    /// is not behind a link.
    /// </summary>
    private static void RefuseBehindLink(RepositoryLocation location, IReadOnlyList<string> paths)
    {
        var plain = new HashSet<string>(StringComparer.Ordinal);
        foreach (var path in paths)
        {
            for (var end = path.IndexOf('/'); end >= 0; end = path.IndexOf('/', end + 1))
            {
                var folder = path[..end];
                if (plain.Contains(folder))
                {
                    continue;
                }

                bool? isLink;
                try
                {
                    isLink = FolderTree.LinkAt(Path.Combine(location.TopFolder, folder.Replace('/', Path.DirectorySeparatorChar)));
                }
                catch (Exception e) when (e is IOException or UnauthorizedAccessException)
                {
                    throw new WriteRefusedException($"'{path}' cannot be discarded: it cannot be checked whether '{folder}' is a link. Nothing was discarded.");
                }

                // Nothing is there, so there is nothing to go through: a deleted folder is restored as real folders.
                if (isLink is null)
                {
                    break;
                }

                if (isLink.Value)
                {
                    var target = LinkReader.Read(location.TopFolder, folder) is { } link ? $", which points at {link.Target}" : string.Empty;
                    throw new WriteRefusedException($"'{path}' is behind the link '{folder}'{target}. Nothing was discarded.");
                }

                plain.Add(folder);
            }
        }
    }

    /// <summary>
    /// Git clears what stands where it writes a committed file: a folder with all its content, also through a junction in it or
    /// that it is, and a file where a folder of the path must be. So one such path refuses the whole discard, before anything
    /// changes. A symbolic link at the path is replaced itself, and a submodule is a folder that git leaves.
    /// </summary>
    private static async Task RefuseTakenPlaceAsync(GitClient git, RepositoryLocation location, IReadOnlyList<string> paths)
    {
        var folders = new HashSet<string>(StringComparer.Ordinal);
        foreach (var path in paths)
        {
            var absent = false;
            for (var end = path.IndexOf('/'); end >= 0 && !absent; end = path.IndexOf('/', end + 1))
            {
                var folder = path[..end];
                if (folders.Contains(folder))
                {
                    continue;
                }

                switch (Look(location, path, folder))
                {
                    case FolderTree.Standing.Nothing:
                        absent = true;
                        break;
                    case FolderTree.Standing.Folder:
                        folders.Add(folder);
                        break;
                    default:
                        throw new WriteRefusedException(
                            $"'{path}' cannot be restored: a file is in the way at '{folder}'. Move it away first. Nothing was discarded.");
                }
            }

            if (!absent && Look(location, path, path) == FolderTree.Standing.Folder && !await IsSubmoduleAsync(git, location, path))
            {
                throw new WriteRefusedException(
                    $"'{path}' cannot be restored: a folder is in the way. Move it away first. Nothing was discarded.");
            }
        }
    }

    private static FolderTree.Standing Look(RepositoryLocation location, string path, string at)
    {
        try
        {
            return FolderTree.At(Path.Combine(location.TopFolder, at.Replace('/', Path.DirectorySeparatorChar)));
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            throw new WriteRefusedException($"'{path}' cannot be discarded: '{at}' cannot be looked at. Nothing was discarded.");
        }
    }

    private static async Task<bool> IsSubmoduleAsync(GitClient git, RepositoryLocation location, string path)
    {
        var entries = (await git.RunCheckedAsync(location.TopFolder, [.. Literal, "ls-files", "-z", "-s", "--", path])).StandardOutputText;
        return Names(entries).Any(entry => entry.StartsWith("160000 ", StringComparison.Ordinal) && entry.EndsWith("\t" + path, StringComparison.Ordinal));
    }

    /// <summary>A folder that is not a link (git lists an untracked nested repository as a path).</summary>
    private static bool IsRealFolder(string full)
    {
        try
        {
            var attributes = File.GetAttributes(full);
            return (attributes & FileAttributes.Directory) != 0 && (attributes & FileAttributes.ReparsePoint) == 0;
        }
        catch (Exception e) when (e is FileNotFoundException or DirectoryNotFoundException)
        {
            return false;
        }
    }

    private static HashSet<string> Names(string text) => [.. text.Split('\0', StringSplitOptions.RemoveEmptyEntries)];

    private static void DeleteUntracked(string full, string path)
    {
        FileAttributes attributes;
        try
        {
            attributes = File.GetAttributes(full);
        }
        catch (Exception e) when (e is FileNotFoundException or DirectoryNotFoundException)
        {
            return;
        }

        var isLink = (attributes & FileAttributes.ReparsePoint) != 0;
        var isFolder = (attributes & FileAttributes.Directory) != 0;
        if (isFolder && !isLink)
        {
            throw new ArgumentException($"'{path}' is a folder, and a folder is never deleted.", nameof(path));
        }

        if (isLink && isFolder)
        {
            // Removes the link only; a recursive delete would follow it.
            Directory.Delete(full, recursive: false);
            return;
        }

        if (!isLink && (attributes & FileAttributes.ReadOnly) != 0)
        {
            File.SetAttributes(full, attributes & ~FileAttributes.ReadOnly);
        }

        File.Delete(full);
    }

    /// <summary>
    /// Stages, unstages or discards chosen lines of one file. The diff is read again here, under the write queue; a hash that
    /// differs from the one the user saw is refused (decision 4).
    /// </summary>
    public static async Task ApplyLinesAsync(
        GitClient git,
        RepositoryLocation location,
        LineAction action,
        string path,
        string? oldPath,
        string hash,
        IReadOnlyList<int> lines)
    {
        if (action == LineAction.Discard)
        {
            RefuseBehindLink(location, [path]);
            await RefuseTakenPlaceAsync(git, location, [path]);
        }

        byte[] patchBytes = [];
        var target = action == LineAction.Unstage ? ChangeTarget.Staged : ChangeTarget.Unstaged;
        var diff = await FileDiffReader.ReadAsync(git, location, target, path, oldPath, false, false, bytes => patchBytes = bytes);
        if (diff.Kind == FileDiffKind.Unchanged)
        {
            throw new WriteRefusedException(StaleMessage);
        }

        if (diff.Kind != FileDiffKind.Text)
        {
            throw new WriteRefusedException("Lines of this file cannot be chosen; use the whole file.");
        }

        if (PatchGuard.Hash(diff) != hash)
        {
            throw new WriteRefusedException(StaleMessage);
        }

        if (diff.Untracked || diff.Conflicted || diff.Status is ChangeKind.Renamed or ChangeKind.Copied or ChangeKind.TypeChanged)
        {
            throw new WriteRefusedException("Lines of an untracked, conflicted, renamed or copied file cannot be chosen; use the whole file.");
        }

        var patch = PatchBuilder.Build(patchBytes, diff.Status, lines, action == LineAction.Stage ? PatchDirection.Forward : PatchDirection.Reverse, diff.Lines.Count);
        string[] command = action switch
        {
            LineAction.Stage => ["apply", "--cached", "--whitespace=nowarn", "-"],
            LineAction.Unstage => ["apply", "--cached", "--reverse", "--whitespace=nowarn", "-"],
            _ => ["apply", "--reverse", "--whitespace=nowarn", "-"],
        };
        await git.RunWriteCheckedAsync(location.TopFolder, command, patch);
    }

    public const string StaleMessage = "The file changed; look again.";

    private static string? InProgress(RepositoryLocation location)
    {
        if (OperationReader.Read(location) is { } state)
        {
            return state.Kind;
        }

        var folder = location.GitFolder;
        if (File.Exists(Path.Combine(folder, "CHERRY_PICK_HEAD")))
        {
            return "cherry-pick";
        }

        return File.Exists(Path.Combine(folder, "REVERT_HEAD")) ? "revert" : null;
    }

    public static async Task<CommitState> ReadCommitStateAsync(GitClient git, RepositoryLocation location, CancellationToken cancellationToken)
    {
        var head = await git.RunAsync(location.TopFolder, GitCommands.HeadCommit, cancellationToken);
        var hasCommit = head.ExitCode == 0;
        var detached = hasCommit && (await git.RunAsync(location.TopFolder, GitCommands.HeadBranch, cancellationToken)).ExitCode != 0;
        string? last = null;
        if (hasCommit)
        {
            last = (await git.RunCheckedAsync(location.TopFolder, GitCommands.LastMessage, cancellationToken)).StandardOutputText.TrimEnd();
        }

        return new CommitState(InProgress(location), hasCommit, detached, ReadPrepared(location), last);
    }

    /// <summary>The message of a merge or a squash that git prepared, as text and never run. Lines that start with <c>#</c> are git's comments and are left out.</summary>
    private static string? ReadPrepared(RepositoryLocation location)
    {
        foreach (var name in new[] { "MERGE_MSG", "SQUASH_MSG" })
        {
            var file = Path.Combine(location.GitFolder, name);
            if (!File.Exists(file))
            {
                continue;
            }

            string text;
            try
            {
                text = File.ReadAllText(file, new UTF8Encoding(false));
            }
            catch (IOException)
            {
                continue;
            }

            var kept = text.Replace("\r\n", "\n").Split('\n').Where(line => !line.StartsWith('#'));
            var message = string.Join("\n", kept).Trim();
            if (message.Length > 0)
            {
                return message;
            }
        }

        return null;
    }

    /// <summary>The remote-tracking branches that contain <c>HEAD</c>, from <c>git branch -r --contains HEAD</c>; empty before the first commit.</summary>
    public static async Task<IReadOnlyList<string>> ReadPushedAsync(GitClient git, RepositoryLocation location, CancellationToken cancellationToken)
    {
        if ((await git.RunAsync(location.TopFolder, GitCommands.HeadCommit, cancellationToken)).ExitCode != 0)
        {
            return [];
        }

        var result = await git.RunCheckedAsync(location.TopFolder, ["branch", "--no-color", "-r", "--contains", "HEAD"], cancellationToken);
        return [.. result.StandardOutputText.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).Where(line => !line.Contains(" -> ", StringComparison.Ordinal))];
    }

    /// <summary>
    /// Commits the index, or amends the last commit. The message goes to git on standard input, so no shell and no argument
    /// limit is involved. Hooks run and git's own configuration decides about signing and the author. Returns the new <c>HEAD</c>.
    /// </summary>
    public static async Task<string> CommitAsync(GitClient git, RepositoryLocation location, string message, bool amend)
    {
        var state = await ReadCommitStateAsync(git, location, CancellationToken.None);
        if (state.InProgress is { } kind)
        {
            throw new WriteRefusedException(OperationReader.InProgressMessage(kind));
        }

        if (amend && !state.HasCommit)
        {
            throw new WriteRefusedException("There is no commit to amend yet.");
        }

        if (amend && state.Detached)
        {
            throw new WriteRefusedException("A commit cannot be amended while HEAD is detached.");
        }

        if (string.IsNullOrWhiteSpace(message))
        {
            throw new WriteRefusedException("A commit message is needed.");
        }

        if (!amend)
        {
            var staged = await git.RunAsync(location.TopFolder, ["diff", "--cached", "--quiet", "--exit-code"]);
            if (staged.ExitCode == 0)
            {
                throw new WriteRefusedException("Nothing is staged.");
            }

            if (staged.ExitCode != 1)
            {
                throw new GitException(Message(staged), staged.ExitCode, "diff");
            }
        }

        string[] command = amend ? ["commit", "--amend", "-F", "-"] : ["commit", "-F", "-"];
        await git.RunWriteCheckedAsync(location.TopFolder, command, new UTF8Encoding(false).GetBytes(message));
        return (await git.RunCheckedAsync(location.TopFolder, GitCommands.HeadCommit)).StandardOutputText.Trim();
    }
}

/// <summary>What chosen lines are used for.</summary>
public enum LineAction
{
    /// <summary>Add the lines to the index.</summary>
    Stage,

    /// <summary>Take the lines out of the index; the working tree keeps them.</summary>
    Unstage,

    /// <summary>Take the lines out of the working tree.</summary>
    Discard,
}
