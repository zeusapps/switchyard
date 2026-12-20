using System.Globalization;
using System.Text.RegularExpressions;

namespace ZeusApps.Git.Repositories;

/// <summary>
/// A merge or rebase that is in progress (decision 4 of step 10). For a merge, <c>Source</c> is the branch that is merged in (null when
/// the message is not git's own) and <c>Target</c> the branch it is merged into; <c>Hash</c> is <c>MERGE_HEAD</c>. For a rebase,
/// <c>Source</c> is the branch that is rebased (null when detached) and <c>Target</c> what it is rebased onto (a branch name when one
/// stands at that commit, else a short hash); <c>Hash</c> is the commit it is rebased onto. <c>Step</c> and <c>Total</c> are the
/// commit being replayed and how many there are.
/// </summary>
public sealed record OperationState(string Kind, string? Source, string? Target, string? Hash, int? Step, int? Total, int Conflicted);

/// <summary>Reads the unfinished merge or rebase of a worktree from its git folder. Cherry-pick and revert are not reported here.</summary>
public static partial class OperationReader
{
    public const string Merge = "merge";
    public const string Rebase = "rebase";

    [GeneratedRegex(@"^Merge (?:branch|remote-tracking branch|tag|commit) '(?<source>[^']+)'(?: of \S+)?(?: into (?<target>.+))?$", RegexOptions.CultureInvariant)]
    private static partial Regex DefaultMessage();

    /// <summary>The state without its conflicted count, from the files only. Null when no merge or rebase is in progress, or when the files cannot be read right now.</summary>
    public static OperationState? Read(RepositoryLocation location) => TryRead(location, out var state) ? state : null;

    /// <summary>
    /// Reads the state files. False when a file could not be read (git is replacing it): the caller keeps what it knew. The rebase
    /// folders come before <c>MERGE_HEAD</c>, because a rebase that stopped at a merge has both and is a rebase.
    /// </summary>
    internal static bool TryRead(RepositoryLocation location, out OperationState? state)
    {
        try
        {
            var folder = location.GitFolder;
            var merging = Path.Combine(folder, "rebase-merge");
            var applying = Path.Combine(folder, "rebase-apply");
            if (Directory.Exists(merging))
            {
                state = ReadRebase(merging, "msgnum", "end");
            }
            else if (Directory.Exists(applying) && !File.Exists(Path.Combine(applying, "applying")))
            {
                state = ReadRebase(applying, "next", "last");
            }
            else
            {
                state = File.Exists(Path.Combine(folder, "MERGE_HEAD")) ? ReadMerge(folder) : null;
            }

            return true;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            state = null;
            return false;
        }
    }

    /// <summary>The one sentence for a write that cannot start while something is unfinished.</summary>
    public static string InProgressMessage(string kind) => $"A {kind} is in progress. Continue or abort it first.";

    /// <summary>Refuses with <see cref="InProgressMessage"/> while a merge or rebase is in progress.</summary>
    public static void RefuseWhileInProgress(RepositoryLocation location)
    {
        if (Read(location) is { } state)
        {
            throw new WriteRefusedException(InProgressMessage(state.Kind));
        }
    }

    /// <summary>A value that is equal for equal states, for the check that the watcher compares. Null when the files could not be read.</summary>
    internal static string? Key(RepositoryLocation location, int conflicted) =>
        !TryRead(location, out var state)
            ? null
            : state is null
                ? string.Empty
                : string.Join('|', state.Kind, state.Source, state.Target, state.Hash, state.Step, state.Total, conflicted.ToString(CultureInfo.InvariantCulture));

    /// <summary>The state with its conflicted count and, for a rebase, the name of the branch that stands at its target commit.</summary>
    public static async Task<OperationState?> ReadAsync(GitClient git, RepositoryLocation location, CancellationToken cancellationToken)
    {
        if (Read(location) is not { } state)
        {
            return null;
        }

        var conflicted = (await ReadConflictedAsync(git, location, cancellationToken)).Count;
        var target = state.Target;
        if (state.Kind == Rebase && state.Hash is { Length: > 0 } onto)
        {
            // Full names: the short name of refs/remotes/origin/HEAD is "origin", so a symbolic ref is dropped before shortening. A local branch comes first.
            var names = await git.RunAsync(location.TopFolder, ["for-each-ref", "--points-at", onto, "--format=%(refname)", "refs/heads", "refs/remotes"], cancellationToken);
            var found = names.ExitCode == 0
                ? names.StandardOutputText.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                    .Where(name => !name.EndsWith("/HEAD", StringComparison.Ordinal))
                    .OrderBy(name => name.StartsWith("refs/heads/", StringComparison.Ordinal) ? 0 : 1)
                    .Select(name => name.StartsWith("refs/heads/", StringComparison.Ordinal) ? name["refs/heads/".Length..] : name["refs/remotes/".Length..])
                    .FirstOrDefault()
                : null;
            target = found ?? target;
        }

        return state with { Conflicted = conflicted, Target = target };
    }

    /// <summary>The paths with unresolved conflicts, each once, from the index.</summary>
    public static async Task<IReadOnlyList<string>> ReadConflictedAsync(GitClient git, RepositoryLocation location, CancellationToken cancellationToken)
    {
        var result = await git.RunCheckedAsync(location.TopFolder, ["ls-files", "-u", "-z"], cancellationToken);
        var paths = new List<string>();
        foreach (var entry in result.StandardOutputText.Split('\0', StringSplitOptions.RemoveEmptyEntries))
        {
            var tab = entry.IndexOf('\t');
            if (tab >= 0 && !paths.Contains(entry[(tab + 1)..], StringComparer.Ordinal))
            {
                paths.Add(entry[(tab + 1)..]);
            }
        }

        return paths;
    }

    private static OperationState ReadMerge(string folder)
    {
        var hash = ReadFirstLine(Path.Combine(folder, "MERGE_HEAD"));
        var head = CurrentBranch(folder);
        string? source = null, target = head;
        var message = ReadFirstLine(Path.Combine(folder, "MERGE_MSG"));
        if (message is not null && DefaultMessage().Match(message) is { Success: true } match)
        {
            source = match.Groups["source"].Value;
            if (match.Groups["target"].Success)
            {
                target = match.Groups["target"].Value;
            }
        }

        return new OperationState(Merge, source, target, hash, null, null, 0);
    }

    private static OperationState ReadRebase(string folder, string stepFile, string totalFile)
    {
        var name = ReadFirstLine(Path.Combine(folder, "head-name"));
        string? source = name is not null && name.StartsWith("refs/heads/", StringComparison.Ordinal) ? name["refs/heads/".Length..] : null;
        var onto = ReadFirstLine(Path.Combine(folder, "onto"));
        return new OperationState(Rebase, source, onto is null ? null : onto[..Math.Min(7, onto.Length)], onto, ReadNumber(Path.Combine(folder, stepFile)), ReadNumber(Path.Combine(folder, totalFile)), 0);
    }

    private static string? CurrentBranch(string folder)
    {
        var head = ReadFirstLine(Path.Combine(folder, "HEAD"));
        return head is not null && head.StartsWith("ref: refs/heads/", StringComparison.Ordinal) ? head["ref: refs/heads/".Length..] : null;
    }

    private static int? ReadNumber(string file) =>
        int.TryParse(ReadFirstLine(file), NumberStyles.None, CultureInfo.InvariantCulture, out var number) ? number : null;

    private static string? ReadFirstLine(string file)
    {
        try
        {
            using var reader = new StreamReader(new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete));
            return reader.ReadLine()?.TrimEnd('\r');
        }
        catch (Exception e) when (e is FileNotFoundException or DirectoryNotFoundException)
        {
            return null;
        }
    }
}
