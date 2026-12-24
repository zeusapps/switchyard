using ZeusApps.Git.Processes;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>How a ref file is damaged: bytes that are all zero (a write cut short), text that is not a ref, or a valid name of an object that is not there.</summary>
public enum RefDamage
{
    NulBytes,
    TextGarbage,
    MissingObject,
}

/// <summary>
/// A temporary repository for tests, isolated from the global and system git configuration. Identity and dates are set
/// through the environment, so nothing is written to any configuration.
/// </summary>
internal sealed class GitTestRepo : IDisposable
{
    private static readonly Lazy<string> GitPath = new(() =>
        new GitLocator().FindAsync().GetAwaiter().GetResult() ?? throw new InvalidOperationException("git is needed to run these tests"));

    private static readonly DateTimeOffset Start = new(2024, 1, 1, 12, 0, 0, TimeSpan.Zero);

    private readonly TempFolder folder = new();
    private int clock;

    public GitTestRepo(bool init = true)
    {
        File.WriteAllText(folder.File("empty.gitconfig"), string.Empty);
        Path = folder.File("repo");
        Directory.CreateDirectory(Path);
        if (init)
        {
            Run("init", "-q", "-b", "main");
        }
    }

    /// <summary>The working tree.</summary>
    public string Path { get; }

    /// <summary>The disposable folder that holds the repository and everything a test makes beside it.</summary>
    public string Root => folder.Path;

    /// <summary>A folder next to the repository for clones and worktrees.</summary>
    public string Sibling(string name) => folder.File(name);

    public GitClient Client => new(GitPath.Value, environment: BaseEnvironment());

    public Dictionary<string, string> BaseEnvironment() => IsolatedEnvironment(folder.File("empty.gitconfig"));

    private static Dictionary<string, string> IsolatedEnvironment(string configFile) => new()
    {
        ["GIT_CONFIG_GLOBAL"] = configFile,
        ["GIT_CONFIG_NOSYSTEM"] = "1",
        ["GIT_AUTHOR_NAME"] = "Test Author",
        ["GIT_AUTHOR_EMAIL"] = "author@example.com",
        ["GIT_COMMITTER_NAME"] = "Test Committer",
        ["GIT_COMMITTER_EMAIL"] = "committer@example.com",
    };

    public string Run(params string[] arguments) => RunIn(Path, arguments);

    /// <summary>Runs another program, for example to make a directory junction.</summary>
    public void RunProgram(string program, params string[] arguments)
    {
        var result = new ProcessRunner().RunAsync(new ProcessRequest(program, arguments)).GetAwaiter().GetResult();
        if (result.ExitCode != 0)
        {
            throw new InvalidOperationException($"{program} failed: {result.StandardOutputText}{result.StandardErrorText}");
        }
    }

    public string RunIn(string directory, params string[] arguments) => RunWith(directory, null, arguments);

    public string RunWith(string directory, IReadOnlyDictionary<string, string>? extra, params string[] arguments)
    {
        var environment = BaseEnvironment();
        foreach (var (name, value) in extra ?? new Dictionary<string, string>())
        {
            environment[name] = value;
        }

        var result = new ProcessRunner()
            .RunAsync(new ProcessRequest(GitPath.Value, arguments) { WorkingDirectory = directory, Environment = environment })
            .GetAwaiter().GetResult();
        if (result.ExitCode != 0)
        {
            throw new InvalidOperationException($"git {string.Join(' ', arguments)} failed: {result.StandardErrorText}");
        }

        return result.StandardOutputText.Trim();
    }

    /// <summary>Commits one change to a file, one minute after the previous commit unless a time is given.</summary>
    public string Commit(string message, string file = "file.txt", DateTimeOffset? at = null, string? content = null, string? authorName = null, string? authorEmail = null)
    {
        WriteFile(file, content ?? message + "\n");
        Run("add", "--", file);
        return CommitStaged(message, at, authorName, authorEmail);
    }

    public string CommitStaged(string message, DateTimeOffset? at = null, string? authorName = null, string? authorEmail = null)
    {
        var time = (at ?? Start.AddMinutes(++clock)).ToString("o");
        var extra = new Dictionary<string, string> { ["GIT_AUTHOR_DATE"] = time, ["GIT_COMMITTER_DATE"] = time };
        if (authorName is not null)
        {
            extra["GIT_AUTHOR_NAME"] = authorName;
        }

        if (authorEmail is not null)
        {
            extra["GIT_AUTHOR_EMAIL"] = authorEmail;
        }

        RunWith(Path, extra, "commit", "-q", "-m", message);
        return Run("rev-parse", "HEAD");
    }

    /// <summary>The time of the n-th commit made without an explicit time, plus any fraction of a minute.</summary>
    public static DateTimeOffset At(double minutes) => Start.AddMinutes(minutes);

    public string Stash(string message, DateTimeOffset at, bool untracked = false)
    {
        var time = at.ToString("o");
        var extra = new Dictionary<string, string> { ["GIT_AUTHOR_DATE"] = time, ["GIT_COMMITTER_DATE"] = time };
        RunWith(Path, extra, untracked ? ["stash", "push", "-q", "-u", "-m", message] : ["stash", "push", "-q", "-m", message]);
        return Run("rev-parse", "stash@{0}");
    }

    /// <summary>Merges a branch with a merge commit, at a time after the previous commit.</summary>
    public string Merge(string branch, string message)
    {
        var time = Start.AddMinutes(++clock).ToString("o");
        RunWith(Path, new Dictionary<string, string> { ["GIT_AUTHOR_DATE"] = time, ["GIT_COMMITTER_DATE"] = time }, "merge", "-q", "--no-ff", "-m", message, branch);
        return Run("rev-parse", "HEAD");
    }

    /// <summary>
    /// A repository with a second branch and a merge, a configured remote (never contacted) with the remote branches
    /// <c>origin/main</c> and <c>origin/feature</c>, a lightweight and an annotated tag, and a stash. Commits share times, so a change in the
    /// order of equal times shows. Returns the hashes of the commits.
    /// </summary>
    public string[] AddRefsOfEveryKind()
    {
        var first = Commit("first", at: At(1));
        Run("branch", "feature");
        var second = Commit("second", at: At(2));
        Run("switch", "-q", "feature");
        var side = Commit("side", "side.txt", at: At(2));
        Run("switch", "-q", "main");
        var merge = Merge("feature", "merge");
        Run("remote", "add", "origin", Sibling("nowhere"));
        Run("update-ref", "refs/remotes/origin/main", second);
        Run("update-ref", "refs/remotes/origin/feature", side);
        Run("tag", "light", first);
        Run("tag", "-a", "annotated", "-m", "annotated", side);
        WriteFile("file.txt", "changed\n");
        Stash("a stash", At(10));
        return [first, second, side, merge];
    }

    /// <summary>
    /// Damages a ref. A packed ref is first moved into <c>packed-refs</c>: a missing object is then written into that file, and the
    /// other damage is a loose file that hides the packed entry, as a cut-short write does.
    /// </summary>
    public void Break(string refName, RefDamage damage, bool packed = false)
    {
        var loose = System.IO.Path.Combine(Path, ".git", refName.Replace('/', System.IO.Path.DirectorySeparatorChar));
        Directory.CreateDirectory(System.IO.Path.GetDirectoryName(loose)!);
        const string Missing = "1111111111111111111111111111111111111111";
        var packedFile = System.IO.Path.Combine(Path, ".git", "packed-refs");
        if (packed)
        {
            if (!File.Exists(loose))
            {
                Run("update-ref", refName, Run("rev-parse", "main"));
            }

            Run("pack-refs", "--all");
            if (damage == RefDamage.MissingObject)
            {
                var lines = File.ReadAllLines(packedFile).Select(line => line.EndsWith(" " + refName, StringComparison.Ordinal) ? Missing + " " + refName : line);
                File.WriteAllText(packedFile, string.Concat(lines.Select(line => line + "\n")));
                return;
            }

            Directory.CreateDirectory(System.IO.Path.GetDirectoryName(loose)!);
        }

        switch (damage)
        {
            case RefDamage.NulBytes:
                File.WriteAllBytes(loose, new byte[30]);
                break;
            case RefDamage.TextGarbage:
                File.WriteAllText(loose, "this is not a ref\n");
                break;
            default:
                File.WriteAllText(loose, Missing + "\n");
                break;
        }
    }

    public void WriteFile(string name, string content)
    {
        var full = System.IO.Path.Combine(Path, name);
        Directory.CreateDirectory(System.IO.Path.GetDirectoryName(full)!);
        File.WriteAllText(full, content);
    }

    /// <summary>
    /// The path as git reports it: every folder of it that is a link (on macOS the temporary folder, <c>/var</c>, is one to <c>/private/var</c>;
    /// a junction on Windows) replaced by its target.
    /// </summary>
    public static string Real(string path) => Real(path, 0);

    // A link's target may itself lie under links (the target of a link made inside the macOS temporary folder is written as /var/..., and /var is a link),
    // so the target is resolved the same way, from its own root. The depth guards against links that point at each other.
    private static string Real(string path, int depth)
    {
        if (depth > 40)
        {
            throw new IOException($"Too many nested links resolving {path}.");
        }

        var full = System.IO.Path.GetFullPath(path);
        var root = System.IO.Path.GetPathRoot(full)!;
        var resolved = root;
        foreach (var part in full[root.Length..].Split(System.IO.Path.DirectorySeparatorChar, StringSplitOptions.RemoveEmptyEntries))
        {
            resolved = System.IO.Path.Combine(resolved, part);
            var info = new DirectoryInfo(resolved);
            if (info.LinkTarget is not null && info.ResolveLinkTarget(returnFinalTarget: true) is { } target)
            {
                resolved = Real(target.FullName, depth + 1);
            }
        }

        return resolved;
    }

    public void Dispose()
    {
        // Git writes its object files read-only, which blocks deleting them on Windows. Links are not followed.
        var everything = new EnumerationOptions { RecurseSubdirectories = true, AttributesToSkip = FileAttributes.ReparsePoint };
        foreach (var file in Directory.EnumerateFiles(folder.Path, "*", everything))
        {
            File.SetAttributes(file, FileAttributes.Normal);
        }

        folder.Dispose();
    }
}
