using ZeusApps.Git.Processes;

namespace ZeusApps.Git.Repositories;

/// <summary>Git failed with an exit code other than the expected ones. The message is git's standard error output.</summary>
public sealed class GitException(string message, int exitCode) : Exception(message)
{
    public int ExitCode { get; } = exitCode;
}

/// <summary>
/// Runs read-only git commands through the process runner. Every call disables git's optional locks, so reading never
/// rewrites the index.
/// </summary>
public sealed class GitClient(string gitPath, ProcessRunner? runner = null, IReadOnlyDictionary<string, string>? environment = null)
{
    private readonly ProcessRunner runner = runner ?? new ProcessRunner();

    public string GitPath { get; } = gitPath;

    /// <summary>Runs git in the folder and returns the result whatever the exit code is.</summary>
    public async Task<ProcessResult> RunAsync(string workingDirectory, IReadOnlyList<string> arguments, CancellationToken cancellationToken = default)
    {
        var result = await runner.RunAsync(
            new ProcessRequest(GitPath, arguments)
            {
                WorkingDirectory = workingDirectory,
                DisableOptionalLocks = true,
                Environment = environment,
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
    public async Task<ProcessResult> RunStreamingAsync(string workingDirectory, IReadOnlyList<string> arguments, Func<Stream, Task> consumeOutput, CancellationToken cancellationToken = default)
    {
        var result = await runner.RunStreamingAsync(
            new ProcessRequest(GitPath, arguments)
            {
                WorkingDirectory = workingDirectory,
                DisableOptionalLocks = true,
                Environment = environment,
            },
            consumeOutput,
            cancellationToken);
        cancellationToken.ThrowIfCancellationRequested();
        return result;
    }

    /// <summary>Runs git and throws <see cref="GitException"/> with git's own message when the exit code is not 0.</summary>
    public async Task<ProcessResult> RunCheckedAsync(string workingDirectory, IReadOnlyList<string> arguments, CancellationToken cancellationToken = default)
    {
        var result = await RunAsync(workingDirectory, arguments, cancellationToken);
        if (result.ExitCode != 0)
        {
            throw new GitException(result.StandardErrorText.Trim(), result.ExitCode);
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

    public static string[] Log(bool includeHead, params string[] more) =>
        [.. Plain, "log", "--branches", "--remotes", "--tags", .. (includeHead ? new[] { "HEAD" } : []), .. more, "--"];

    public static string[] History(bool includeHead) =>
        Log(includeHead, "--date-order", "-z", "--format=%H%x1f%P%x1f%an%x1f%ae%x1f%at%x1f%ct%x1f%s%x1f%b");

    public static string[] MessageSearch(bool includeHead, string text) =>
        Log(includeHead, "-i", "-F", "--grep=" + text, "--format=%H");

    public static string[] Show(string hash) =>
        [.. Plain, "show", "-s", "--no-notes", "--format=%H%x1f%P%x1f%an%x1f%ae%x1f%aI%x1f%cn%x1f%ce%x1f%cI%x1f%B", hash, "--"];

    public static readonly string[] Stashes =
        [.. Plain, "stash", "list", "-z", "--format=%H%x1f%P%x1f%gd%x1f%ct%x1f%s"];

    public static readonly string[] References =
    [
        "for-each-ref",
        "--format=%(refname)%1f%(objectname)%1f%(*objectname)%1f%(HEAD)%1f%(upstream)%1f%(upstream:track,nobracket)%1f%(symref)%00",
        "refs/heads",
        "refs/remotes",
        "refs/tags",
    ];

    public static readonly string[] Remotes = ["remote"];

    public static readonly string[] HeadBranch = ["symbolic-ref", "-q", "HEAD"];

    public static readonly string[] HeadCommit = ["rev-parse", "--verify", "-q", "HEAD^{commit}"];

    public static readonly string[] Worktrees = ["worktree", "list", "--porcelain", "-z"];

    public static readonly string[] Status = ["-c", "core.fsmonitor=false", "status", "--porcelain=v2", "-z", "--untracked-files=all"];

    public static readonly string[] Identify =
        ["rev-parse", "--is-bare-repository", "--is-inside-git-dir", "--absolute-git-dir", "--path-format=absolute", "--git-common-dir", "--show-toplevel"];
}
