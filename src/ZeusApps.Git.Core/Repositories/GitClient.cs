using ZeusApps.Git.Processes;

namespace ZeusApps.Git.Repositories;

/// <summary>
/// Git failed with an exit code other than the expected ones. The message is git's standard error output. <see cref="Command"/> is the
/// git subcommand (<c>log</c>), never its arguments, which can hold paths; it is null when the caller did not say.
/// </summary>
public sealed class GitException(string message, int exitCode, string? command = null) : Exception(message)
{
    public int ExitCode { get; } = exitCode;

    public string? Command { get; } = command;

    /// <summary>The subcommand of a git command line: the first argument that is not an option or the value of <c>-c</c>.</summary>
    public static string? SubcommandOf(IReadOnlyList<string> arguments)
    {
        for (var i = 0; i < arguments.Count; i++)
        {
            if (arguments[i] == "-c")
            {
                i++;
            }
            else if (!arguments[i].StartsWith('-'))
            {
                return arguments[i];
            }
        }

        return null;
    }
}

/// <summary>
/// Runs read-only git commands through the process runner. Every call disables git's optional locks, so reading never
/// rewrites the index.
/// </summary>
public sealed class GitClient(string gitPath, ProcessRunner? runner = null, IReadOnlyDictionary<string, string>? environment = null)
{
    private readonly ProcessRunner runner = runner ?? new ProcessRunner();

    public string GitPath { get; } = gitPath;

    private IReadOnlyDictionary<string, string>? Merge(IReadOnlyDictionary<string, string>? extra)
    {
        if (extra is null || extra.Count == 0)
        {
            return environment;
        }

        var merged = new Dictionary<string, string>(environment ?? new Dictionary<string, string>());
        foreach (var (name, value) in extra)
        {
            merged[name] = value;
        }

        return merged;
    }

    /// <summary>Runs git in the folder and returns the result whatever the exit code is.</summary>
    public Task<ProcessResult> RunAsync(string workingDirectory, IReadOnlyList<string> arguments, CancellationToken cancellationToken = default, IReadOnlyDictionary<string, string>? extraEnvironment = null) =>
        FolderReads.RunAsync(workingDirectory, token => ReadAsync(workingDirectory, arguments, token, extraEnvironment), cancellationToken);

    private async Task<ProcessResult> ReadAsync(string workingDirectory, IReadOnlyList<string> arguments, CancellationToken cancellationToken, IReadOnlyDictionary<string, string>? extraEnvironment)
    {
        var result = await runner.RunAsync(
            new ProcessRequest(GitPath, arguments)
            {
                WorkingDirectory = workingDirectory,
                DisableOptionalLocks = true,
                Environment = Merge(extraEnvironment),
            },
            cancellationToken);

        // A process that was ended by the cancellation can still look like a normal failure to the caller.
        cancellationToken.ThrowIfCancellationRequested();
        return result;
    }

    /// <summary>
    /// Runs git and hands its standard output to the consumer as a stream, so a big output is never held whole. The result has
    /// the exit code and standard error; its standard output is empty.
    /// </summary>
    public Task<ProcessResult> RunStreamingAsync(string workingDirectory, IReadOnlyList<string> arguments, Func<Stream, Task> consumeOutput, CancellationToken cancellationToken = default, IReadOnlyDictionary<string, string>? extraEnvironment = null, byte[]? input = null) =>
        FolderReads.RunAsync(workingDirectory, token => StreamAsync(workingDirectory, arguments, consumeOutput, token, extraEnvironment, input), cancellationToken);

    private async Task<ProcessResult> StreamAsync(string workingDirectory, IReadOnlyList<string> arguments, Func<Stream, Task> consumeOutput, CancellationToken cancellationToken, IReadOnlyDictionary<string, string>? extraEnvironment, byte[]? input)
    {
        var result = await runner.RunStreamingAsync(
            new ProcessRequest(GitPath, arguments)
            {
                WorkingDirectory = workingDirectory,
                DisableOptionalLocks = true,
                Input = input,
                Environment = Merge(extraEnvironment),
            },
            consumeOutput,
            cancellationToken);
        cancellationToken.ThrowIfCancellationRequested();
        return result;
    }

    /// <summary>
    /// Runs a command that writes: git's optional locks stay allowed, so it takes the index lock as git normally does, and the
    /// input goes to standard input. The caller holds the repository's write queue. Nothing cancels it half way, because ending
    /// git in the middle of a write could leave a lock file behind.
    /// </summary>
    public Task<ProcessResult> RunWriteAsync(string workingDirectory, IReadOnlyList<string> arguments, byte[]? input = null, IReadOnlyDictionary<string, string>? extraEnvironment = null) =>
        runner.RunAsync(new ProcessRequest(GitPath, arguments) { WorkingDirectory = workingDirectory, Input = input, Environment = Merge(extraEnvironment) });

    /// <summary>Runs a write and throws <see cref="GitException"/> with git's message (its standard output when standard error is empty, as hooks may use either) and the subcommand when the exit code is not 0.</summary>
    public async Task<ProcessResult> RunWriteCheckedAsync(string workingDirectory, IReadOnlyList<string> arguments, byte[]? input = null, IReadOnlyDictionary<string, string>? extraEnvironment = null)
    {
        var result = await RunWriteAsync(workingDirectory, arguments, input, extraEnvironment);
        if (result.ExitCode != 0)
        {
            throw new GitException(RepositoryWriter.Message(result), result.ExitCode, GitException.SubcommandOf(arguments));
        }

        return result;
    }

    /// <summary>
    /// Runs a command that writes only to a private index copy and a private object folder (named in <paramref name="extraEnvironment"/>),
    /// so ending git half way leaves no lock file in the repository. Cancelling ends git and everything it started.
    /// </summary>
    public Task<ProcessResult> RunPrivateWriteAsync(string workingDirectory, IReadOnlyList<string> arguments, byte[] input, IReadOnlyDictionary<string, string> extraEnvironment, CancellationToken cancellationToken) =>
        FolderReads.RunAsync(workingDirectory, token => PrivateWriteAsync(workingDirectory, arguments, input, extraEnvironment, token), cancellationToken);

    private async Task<ProcessResult> PrivateWriteAsync(string workingDirectory, IReadOnlyList<string> arguments, byte[] input, IReadOnlyDictionary<string, string> extraEnvironment, CancellationToken cancellationToken)
    {
        var result = await runner.RunAsync(
            new ProcessRequest(GitPath, arguments) { WorkingDirectory = workingDirectory, Input = input, Environment = Merge(extraEnvironment) },
            cancellationToken);
        if (result.EndedByCancel)
        {
            cancellationToken.ThrowIfCancellationRequested();
        }

        return result;
    }

    /// <summary>
    /// Runs a command that talks to a remote: optional locks stay allowed, standard input is closed, and each piece of standard
    /// error goes to <paramref name="onErrorSegment"/> as it arrives (git's progress). The environment is the client's own, so the
    /// user's credential helpers and SSH setup apply. Cancelling ends git and everything it started
    /// (<see cref="OperationCanceledException"/>); git that ended by itself keeps its own result, even when a cancel arrived just after.
    /// </summary>
    public async Task<ProcessResult> RunNetworkAsync(string workingDirectory, IReadOnlyList<string> arguments, Action<string>? onErrorSegment, CancellationToken cancellationToken)
    {
        var result = await runner.RunAsync(
            new ProcessRequest(GitPath, arguments) { WorkingDirectory = workingDirectory, Environment = environment, OnErrorSegment = onErrorSegment },
            cancellationToken);
        if (result.EndedByCancel)
        {
            cancellationToken.ThrowIfCancellationRequested();
        }

        return result;
    }

    /// <summary>Runs a read-only git command that takes its input on standard input (for example <c>check-attr --stdin</c>).</summary>
    public Task<ProcessResult> RunReadWithInputAsync(string workingDirectory, IReadOnlyList<string> arguments, byte[] input, CancellationToken cancellationToken = default) =>
        FolderReads.RunAsync(workingDirectory, token => ReadWithInputAsync(workingDirectory, arguments, input, token), cancellationToken);

    private async Task<ProcessResult> ReadWithInputAsync(string workingDirectory, IReadOnlyList<string> arguments, byte[] input, CancellationToken cancellationToken)
    {
        var result = await runner.RunAsync(
            new ProcessRequest(GitPath, arguments) { WorkingDirectory = workingDirectory, DisableOptionalLocks = true, Input = input, Environment = environment },
            cancellationToken);
        cancellationToken.ThrowIfCancellationRequested();
        return result;
    }

    /// <summary>Runs git and throws <see cref="GitException"/> with git's own message when the exit code is not 0.</summary>
    public async Task<ProcessResult> RunCheckedAsync(string workingDirectory, IReadOnlyList<string> arguments, CancellationToken cancellationToken = default, IReadOnlyDictionary<string, string>? extraEnvironment = null)
    {
        var result = await RunAsync(workingDirectory, arguments, cancellationToken, extraEnvironment);
        if (result.ExitCode != 0)
        {
            throw new GitException(result.StandardErrorText.Trim(), result.ExitCode, GitException.SubcommandOf(arguments));
        }

        return result;
    }
}

/// <summary>The command lines of every read, shared by the readers and the cheap change checks.</summary>
internal static class GitCommands
{
    public const char FieldSeparator = '\u001f';

    /// <summary>Settings that make log and show output predictable whatever the user has configured.</summary>
    private static readonly string[] Plain = ["-c", "log.showSignature=false", "-c", "i18n.logOutputEncoding=UTF-8"];

    /// <summary>
    /// A log of the revisions that are named on standard input (<see cref="LogInput"/>), one per line. The refs come from the one list
    /// that the sidebar shows, so a ref that git cannot read is never named, which <c>--branches --remotes --tags</c> could not promise.
    /// </summary>
    public static string[] Log(params string[] more) => [.. Plain, "log", "--stdin", .. more, "--"];

    public static string[] History() =>
        Log("--date-order", "-z", "--format=%H%x1f%P%x1f%an%x1f%ae%x1f%at%x1f%ct%x1f%s%x1f%b");

    public static string[] MessageSearch(string text) =>
        Log("-i", "-F", "--grep=" + text, "--format=%H");

    /// <summary>The standard input of <see cref="Log"/>: the object names of the tips, and HEAD last when it is wanted. Null when there is nothing to read.</summary>
    public static byte[]? LogInput(IEnumerable<string> tips, bool includeHead)
    {
        var lines = tips.Distinct(StringComparer.Ordinal).ToList();
        if (includeHead)
        {
            lines.Add("HEAD");
        }

        return lines.Count == 0 ? null : System.Text.Encoding.UTF8.GetBytes(string.Join('\n', lines) + "\n");
    }

    /// <summary>The message of the last commit, read as <see cref="Show"/> reads it (no signature check in the output).</summary>
    public static readonly string[] LastMessage = [.. Plain, "log", "-1", "--format=%B", "HEAD", "--"];

    public static string[] Show(string hash) =>
        [.. Plain, "show", "-s", "--no-notes", "--format=%H%x1f%P%x1f%an%x1f%ae%x1f%aI%x1f%cn%x1f%ce%x1f%cI%x1f%B", hash, "--"];

    public static readonly string[] Stashes =
        [.. Plain, "stash", "list", "-z", "--format=%H%x1f%P%x1f%gd%x1f%ct%x1f%s"];

    public static readonly string[] References =
    [
        "for-each-ref",
        "--format=%(refname)%1f%(objectname)%1f%(*objectname)%1f%(HEAD)%1f%(upstream)%1f%(upstream:track,nobracket)%1f%(symref)%1f%(upstream:remotename)%1f%(upstream:remoteref)%00",
        "refs/heads",
        "refs/remotes",
        "refs/tags",
    ];

    /// <summary>
    /// The refs that git can name, with their object names, without opening any object, so a ref whose object is missing is still listed.
    /// A ref whose file git cannot read is left out.
    /// </summary>
    public static readonly string[] ReferenceNames =
    [
        "for-each-ref",
        "--format=%(refname)%1f%(objectname)%00",
        "refs/heads",
        "refs/remotes",
        "refs/tags",
    ];

    /// <summary>The named refs only, in the form of <see cref="References"/>. The names follow as arguments.</summary>
    public static string[] ReferencesOf(IEnumerable<string> names) => [.. References.Take(2), .. names];

    public static readonly string[] ObjectTypes = ["cat-file", "--batch-check"];

    public static readonly string[] Remotes = ["remote"];

    public static readonly string[] HeadBranch = ["symbolic-ref", "-q", "HEAD"];

    public static readonly string[] HeadCommit = ["rev-parse", "--verify", "-q", "HEAD^{commit}"];

    public static readonly string[] Worktrees = ["worktree", "list", "--porcelain", "-z"];

    public static readonly string[] Status = ["-c", "core.fsmonitor=false", "status", "--porcelain=v2", "-z", "--untracked-files=all"];

    /// <summary>The status of one path, as <see cref="Status"/> lists it.</summary>
    public static string[] StatusOf(string path) =>
        ["--literal-pathspecs", "-c", "core.fsmonitor=false", "status", "--porcelain=v2", "-z", "--untracked-files=all", "--", path];

    /// <summary>The largest context that git accepts for <c>-U</c> is far beyond any file; this one (int.MaxValue) is the same on every platform.</summary>
    public const string WholeFileContext = "-U2147483647";

    /// <summary>
    /// Options of every diff read: literal paths (no pathspec magic in a file name), names left unquoted, no color, no external
    /// diff or text conversion, submodules as commit lines, and renames and copies found as git's default similarity does.
    /// </summary>
    private static readonly string[] DiffBase =
    [
        "--literal-pathspecs", "-c", "core.fsmonitor=false", "-c", "core.quotepath=false", "-c", "diff.suppressBlankEmpty=false", "diff",
        "--no-color", "--no-ext-diff", "--no-textconv", "--src-prefix=a/", "--dst-prefix=b/", "--submodule=short", "-M", "-C",
    ];

    /// <summary>The subjects of the last commits of the current branch, newest first. Fails before the first commit.</summary>
    public static string[] RecentSubjects(int count) => [.. Plain, "log", "-" + count, "--format=%s", "HEAD", "--"];

    /// <summary>
    /// The patch of every change for a commit message: default context, no paths (so the command line has a fixed length however many
    /// files are staged), and the options of <see cref="DiffList"/>, so its sections follow that list's records. A changed text file
    /// above 1 MB is diffed like any other, so its change can be sent when it fits the budget.
    /// </summary>
    public static string[] DiffDraft(IReadOnlyList<string> revisions) =>
        [.. DiffBase, .. revisions, "--"];

    public static readonly string[] CheckGenerated = ["check-attr", "-z", "--stdin", "linguist-generated"];

    public static string[] RevListParents(string hash) => ["rev-list", "--parents", "-n", "1", hash, "--"];

    public static string[] MergeBase(string left, string right) => ["merge-base", left, right];

    public static string[] DiffList(IReadOnlyList<string> revisions) =>
        [.. DiffBase, "--raw", "--numstat", "-z", "--no-abbrev", .. revisions, "--"];

    public static string[] DiffRaw(IReadOnlyList<string> revisions, IReadOnlyList<string> paths) =>
        [.. DiffBase, "--raw", "-z", "--no-abbrev", .. revisions, "--", .. paths];

    public static string[] DiffPatch(IReadOnlyList<string> revisions, IReadOnlyList<string> paths, bool ignoreWhitespace) =>
        [.. DiffBase, WholeFileContext, .. (ignoreWhitespace ? new[] { "-w" } : []), .. revisions, "--", .. paths];

    /// <summary>An untracked file against the null device, which git itself recognizes on every platform. Exit code 1 means a difference.</summary>
    public static string[] DiffNoIndex(string path, bool ignoreWhitespace) =>
        ["-c", "core.quotepath=false", "diff", "--no-index", "--no-color", "--no-ext-diff", "--no-textconv", WholeFileContext, .. (ignoreWhitespace ? new[] { "-w" } : []), "--", "/dev/null", path];

    public static string[] ObjectSize(string id) => ["cat-file", "-s", id];

    public static string[] ObjectContent(string id) => ["cat-file", "blob", id];

    public static string[] UntrackedPath(string path) => ["--literal-pathspecs", "ls-files", "--others", "--exclude-standard", "-z", "--", path];

    /// <summary>The entries of a tree or of one folder of it, one level, with the path and its type (<c>mode type id TAB path</c>).</summary>
    public static string[] TreeEntries(string tree, string? folder) =>
        ["--literal-pathspecs", "ls-tree", "-z", "-l", tree, "--", .. (folder is null ? [] : new[] { folder })];

    /// <summary>The index entries below a folder, or all of them (<c>mode id stage TAB path</c>).</summary>
    public static string[] IndexEntries(string? folder) =>
        ["--literal-pathspecs", "ls-files", "-z", "-s", "--", .. (folder is null ? [] : new[] { folder })];

    /// <summary>The files git does not track and does not ignore, below a folder or everywhere.</summary>
    public static string[] OtherEntries(string? folder) =>
        ["--literal-pathspecs", "ls-files", "-z", "--others", "--exclude-standard", "--", .. (folder is null ? [] : new[] { folder })];

    /// <summary>Marks the untracked files named on standard input (NUL separated) as intent-to-add in the index that git is pointed at. Their content is not read.</summary>
    public static readonly string[] IntentToAdd = ["--literal-pathspecs", "add", "-N", "--pathspec-from-file=-", "--pathspec-file-nul"];

    public static readonly string[] Identify =
        ["rev-parse", "--is-bare-repository", "--is-inside-git-dir", "--absolute-git-dir", "--path-format=absolute", "--git-common-dir", "--show-toplevel"];
}
