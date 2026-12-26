using System.Globalization;
using System.Text;
using ZeusApps.Git.Processes;

namespace ZeusApps.Git.Repositories;

public enum IntegrationKind
{
    FastForward,
    Merge,
    Rebase,
}

/// <summary>One action of the drop menu. <c>Branch</c> is the local branch that changes and a merge or rebase checks out first when it is not (null when the action is not available). <c>WorktreePath</c> is set when that branch is checked out in another worktree, and the action then does not run.</summary>
public sealed record IntegrationChoice(bool Available, string? Branch, bool CheckedOutHere, string? WorktreePath);

/// <summary>
/// What the drop menu may offer for two branches (decision 2 of step 10), from reads only. A side is a local branch or a remote-tracking
/// branch (<c>origin/feature</c>). Fast-forward and merge need a local <c>Target</c>; rebase needs a local <c>Source</c>, which is the
/// branch that is replayed onto <c>Target</c>. <c>SourceCommits</c> and <c>TargetCommits</c> count the commits that only that side has.
/// For rebase, <c>SourceMerges</c> counts the source's own merge commits, which git leaves out, and <c>KeptCommits</c> the own commits
/// that git keeps as they are. <c>PushedCommits</c> counts the own commits that the rebase rewrites and a remote-tracking branch has.
/// <c>ForcePush</c> is set when some of those are on the branch that a push of the source goes to, so that a normal push would fail.
/// </summary>
public sealed record IntegrationOptions(
    string Source,
    string SourceHash,
    bool SourceIsRemote,
    string Target,
    string TargetHash,
    bool TargetIsRemote,
    bool Contained,
    bool CanFastForward,
    IntegrationChoice FastForward,
    IntegrationChoice Merge,
    IntegrationChoice Rebase,
    int PushedCommits,
    int SourceCommits,
    int TargetCommits,
    int SourceMerges,
    int KeptCommits,
    bool ForcePush);

/// <summary>A fast-forward, merge or rebase. Both hashes are what the interface showed; a different hash refuses with "look again".</summary>
public sealed record IntegrationRequest(IntegrationKind Kind, string Source, string? SourceHash, string Target, string? TargetHash);

/// <summary>What a merge, rebase or continue left: finished, or stopped on <c>Conflicted</c> files.</summary>
public sealed record IntegrationResult(bool Conflicts, int Conflicted);

/// <summary>
/// Step 10's writes: fast-forward, merge, rebase, continue, abort and mark resolved. Every write method runs with the repository's write
/// queue held by the caller. No command uses an automatic stash or opens an editor, whatever the repository's configuration says.
/// </summary>
internal static class IntegrationRunner
{
    /// <summary>
    /// Git never starts a text editor or waits for a terminal. <c>:</c> is git's own "no editor" value, which starts no program
    /// (<c>true</c> fails as "cannot spawn" with Git for Windows' <c>mingw64</c> executable), and it beats <c>core.editor</c>.
    /// </summary>
    private static readonly Dictionary<string, string> NoEditor = new() { ["GIT_EDITOR"] = ":" };

    private const string HashNeeded = "The hash that was shown is needed.";

    /// <summary>The merge and the rebase command lines, for this runner and for Pull and merge, Pull and rebase: never a stash, never an edit.</summary>
    internal static string[] MergeCommand(string revision) => ["merge", "--no-ff", "--no-edit", "--no-autostash", revision];

    internal static string[] RebaseCommand(string revision) => ["rebase", "--no-autostash", revision];

    private sealed record Side(string Name, string Ref, string Hash, bool Remote);

    // ---- The options read ------------------------------------------------------------------------------------------------

    private static async Task<Side> ResolveSideAsync(GitClient git, RepositoryLocation location, string name, string? hash, CancellationToken cancellationToken)
    {
        RefWriter.RequirePlausible(name, RefKind.Branch);
        foreach (var (reference, remote) in new[] { ("refs/heads/" + name, false), ("refs/remotes/" + name, true) })
        {
            var found = await RefWriter.ResolveAsync(git, location, reference + "^{commit}", cancellationToken);
            if (found is null)
            {
                continue;
            }

            if (hash is not null && !string.Equals(found, RefWriter.RequireHash(hash, HashNeeded), StringComparison.OrdinalIgnoreCase))
            {
                throw new WriteRefusedException(RefWriter.ChangedMessage("branches"));
            }

            return new Side(name, reference, found, remote);
        }

        throw new WriteRefusedException($"The branch '{name}' no longer exists; look again.");
    }

    private static async Task<bool> IsAncestorAsync(GitClient git, RepositoryLocation location, string ancestor, string descendant, CancellationToken cancellationToken)
    {
        var result = await git.RunAsync(location.TopFolder, ["merge-base", "--is-ancestor", ancestor, descendant], cancellationToken);
        return result.ExitCode switch
        {
            0 => true,
            1 => false,
            _ => throw new GitException(RepositoryWriter.Message(result), result.ExitCode, "merge-base"),
        };
    }

    public static async Task<IntegrationOptions> ReadOptionsAsync(GitClient git, RepositoryLocation location, string source, string target, CancellationToken cancellationToken)
    {
        var from = await ResolveSideAsync(git, location, source, null, cancellationToken);
        var onto = await ResolveSideAsync(git, location, target, null, cancellationToken);
        return await BuildOptionsAsync(git, location, from, onto, forDisplay: true, cancellationToken);
    }

    private static async Task<IntegrationOptions> BuildOptionsAsync(GitClient git, RepositoryLocation location, Side from, Side onto, bool forDisplay, CancellationToken cancellationToken)
    {
        var contained = await IsAncestorAsync(git, location, from.Hash, onto.Hash, cancellationToken);
        var canFastForward = !contained && await IsAncestorAsync(git, location, onto.Hash, from.Hash, cancellationToken);
        var worktrees = await WorktreeReader.ReadAsync(git, location, cancellationToken);

        IntegrationChoice Choice(bool available, Side branch)
        {
            if (!available)
            {
                return new IntegrationChoice(false, null, false, null);
            }

            var holder = worktrees.FirstOrDefault(entry => !entry.Bare && string.Equals(entry.Branch, branch.Name, StringComparison.Ordinal));
            return new IntegrationChoice(true, branch.Name, holder?.IsCurrent == true, holder is { IsCurrent: false } ? holder.Path : null);
        }

        var (sourceOnly, targetOnly) = await CountSidesAsync(git, location, from.Hash, onto.Hash, cancellationToken);
        var rebase = !from.Remote && !contained;
        // What a rebase would rewrite is only shown and asked about; an action does not wait for it.
        var rewrite = rebase && forDisplay ? await ReadRewriteAsync(git, location, from, onto, targetOnly, cancellationToken) : new Rewrite(0, 0, 0, false);

        return new IntegrationOptions(
            from.Name,
            from.Hash,
            from.Remote,
            onto.Name,
            onto.Hash,
            onto.Remote,
            contained,
            canFastForward,
            Choice(canFastForward && !onto.Remote, onto),
            Choice(!contained && !onto.Remote, onto),
            Choice(rebase, from),
            rewrite.Pushed,
            sourceOnly,
            targetOnly,
            rewrite.Merges,
            rewrite.Kept,
            rewrite.ForcePush);
    }

    private sealed record Rewrite(int Merges, int Kept, int Pushed, bool ForcePush);

    /// <summary>The lines of a <c>rev-list</c>, each split at its spaces.</summary>
    private static async Task<List<string[]>> ListAsync(GitClient git, RepositoryLocation location, string[] range, CancellationToken cancellationToken) =>
        [.. (await git.RunCheckedAsync(location.TopFolder, ["rev-list", .. range, "--"], cancellationToken)).StandardOutputText
            .Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(line => line.Split(' '))];

    /// <summary>
    /// What <see cref="RebaseCommand"/> does with the source's own commits. Git takes them in this order and leaves the merge commits out.
    /// When the source already contains the target, it keeps the leading commits that stand one on the other from the target's tip, and
    /// copies the rest; otherwise it copies all.
    /// </summary>
    private static async Task<Rewrite> ReadRewriteAsync(GitClient git, RepositoryLocation location, Side from, Side onto, int targetOnly, CancellationToken cancellationToken)
    {
        // Each line is a commit and its parents.
        var own = await ListAsync(git, location, ["--topo-order", "--reverse", "--parents", from.Hash, "--not", onto.Hash], cancellationToken);
        var kept = new HashSet<string>(StringComparer.Ordinal);
        if (targetOnly == 0)
        {
            var tip = onto.Hash;
            foreach (var commit in own.Where(line => line.Length <= 2))
            {
                if (commit.Length != 2 || commit[1] != tip)
                {
                    break;
                }

                kept.Add(tip = commit[0]);
            }
        }

        var merges = own.Count(line => line.Length > 2);
        var rewritten = own.Select(line => line[0]).Where(hash => !kept.Contains(hash)).ToList();
        if (rewritten.Count == 0)
        {
            return new Rewrite(merges, kept.Count, 0, false);
        }

        var local = (await ListAsync(git, location, [from.Hash, "--not", onto.Hash, "--remotes"], cancellationToken)).Select(line => line[0]).ToHashSet(StringComparer.Ordinal);
        var pushed = rewritten.Where(hash => !local.Contains(hash)).ToList();
        if (pushed.Count == 0 || await SyncRunner.PushTrackingRefAsync(git, location, from.Name, cancellationToken) is not { } target)
        {
            return new Rewrite(merges, kept.Count, pushed.Count, false);
        }

        // A rewritten commit that the push target has is not in the rebased branch, so a normal push to it fails.
        var lacking = (await ListAsync(git, location, [from.Hash, "--not", onto.Hash, target], cancellationToken)).Select(line => line[0]).ToHashSet(StringComparer.Ordinal);
        return new Rewrite(merges, kept.Count, pushed.Count, pushed.Any(hash => !lacking.Contains(hash)));
    }

    /// <summary>How many commits only <paramref name="source"/> has, and how many only <paramref name="target"/> has.</summary>
    private static async Task<(int Source, int Target)> CountSidesAsync(GitClient git, RepositoryLocation location, string source, string target, CancellationToken cancellationToken)
    {
        var output = (await git.RunCheckedAsync(location.TopFolder, ["rev-list", "--left-right", "--count", source + "..." + target, "--"], cancellationToken)).StandardOutputText;
        var counts = output.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
        return (int.Parse(counts[0], CultureInfo.InvariantCulture), int.Parse(counts[1], CultureInfo.InvariantCulture));
    }

    // ---- Fast-forward, merge, rebase -------------------------------------------------------------------------------------

    public static async Task<IntegrationResult> RunAsync(GitClient git, RepositoryLocation location, IntegrationRequest request)
    {
        OperationReader.RefuseWhileInProgress(location);
        var from = await ResolveSideAsync(git, location, request.Source, request.SourceHash ?? throw new ArgumentException(HashNeeded), CancellationToken.None);
        var onto = await ResolveSideAsync(git, location, request.Target, request.TargetHash ?? throw new ArgumentException(HashNeeded), CancellationToken.None);
        var options = await BuildOptionsAsync(git, location, from, onto, forDisplay: false, CancellationToken.None);
        IntegrationChoice choice;
        string[] command;
        switch (request.Kind)
        {
            case IntegrationKind.FastForward:
                choice = options.FastForward;
                command = ["merge", "--ff-only", "--no-autostash", from.Name];
                break;
            case IntegrationKind.Merge:
                choice = options.Merge;
                command = MergeCommand(from.Name);
                break;
            default:
                choice = options.Rebase;
                command = RebaseCommand(onto.Ref);
                break;
        }

        if (!choice.Available)
        {
            throw new WriteRefusedException(NotAvailable(request.Kind, options, onto, from));
        }

        if (choice.WorktreePath is { } elsewhere)
        {
            throw new WriteRefusedException($"The branch '{choice.Branch}' is checked out in another worktree: {elsewhere}");
        }

        // A fast-forward of a branch that is not checked out needs no checkout: git moves the reference alone.
        if (request.Kind == IntegrationKind.FastForward && !choice.CheckedOutHere)
        {
            var moved = await RefWriter.FastForwardRefAsync(git, location, from.Ref, onto.Name);
            return moved.ExitCode == 0
                ? new IntegrationResult(false, 0)
                : throw new GitException(RepositoryWriter.Message(moved), moved.ExitCode, "fetch");
        }

        // Git's own message names the branch as it was typed, so the merge gets the short name; a tag or another branch of that name would win over it.
        if (request.Kind != IntegrationKind.Rebase && await RefWriter.ResolveAsync(git, location, from.Name + "^{commit}") != from.Hash)
        {
            throw new WriteRefusedException($"The name '{from.Name}' also names something else, such as a tag, and cannot be merged by name.");
        }

        // Once, before the check out that a merge or rebase may need first, so that a refusal has changed nothing.
        var action = request.Kind switch { IntegrationKind.FastForward => "Fast-forward", IntegrationKind.Merge => "Merge", _ => "Rebase" };
        var replayed = request.Kind == IntegrationKind.Rebase ? $"{onto.Hash}..{from.Hash}" : null;
        await LinkGuard.RefuseAsync(git, location.TopFolder, action, new([onto.Hash, from.Hash], replayed));

        var switched = false;
        if (!choice.CheckedOutHere)
        {
            var changing = request.Kind == IntegrationKind.Rebase ? from : onto;
            await RefWriter.ExpectBranchAsync(git, location, changing.Name, changing.Hash);
            await RefWriter.SwitchAsync(git, location, changing.Name);
            switched = true;
        }

        return await RunIntegrationAsync(git, location, command, switched ? choice.Branch : null);
    }

    private static string NotAvailable(IntegrationKind kind, IntegrationOptions options, Side onto, Side from) => kind switch
    {
        _ when options.Contained => $"'{from.Name}' is already in '{onto.Name}'; there is nothing to do.",
        IntegrationKind.Rebase when from.Remote => "Only a local branch can be rebased.",
        _ when onto.Remote => "Only a local branch can be changed.",
        IntegrationKind.FastForward => $"'{onto.Name}' cannot be fast-forwarded to '{from.Name}': it has commits of its own.",
        _ => "The action is not available for these branches.",
    };

    /// <summary>
    /// Runs the command and tells whether it finished or stopped on conflicts. Any other failure is a <see cref="GitException"/> with
    /// git's message, and says so when a merge or rebase has stopped without a conflict (a hook refused it) and when a check out came first.
    /// </summary>
    internal static async Task<IntegrationResult> RunIntegrationAsync(GitClient git, RepositoryLocation location, string[] command, string? checkedOut)
    {
        var result = await git.RunWriteAsync(location.TopFolder, command, null, NoEditor);
        return await ClassifyAsync(git, location, result, checkedOut, GitException.SubcommandOf(command));
    }

    private static async Task<IntegrationResult> ClassifyAsync(GitClient git, RepositoryLocation location, ProcessResult result, string? checkedOut, string? subcommand)
    {
        if (result.ExitCode == 0)
        {
            return new IntegrationResult(false, 0);
        }

        var state = OperationReader.Read(location);
        if (state is not null)
        {
            var conflicted = (await OperationReader.ReadConflictedAsync(git, location, CancellationToken.None)).Count;
            if (conflicted > 0)
            {
                return new IntegrationResult(true, conflicted);
            }
        }

        var message = RepositoryWriter.Message(result);
        if (state is not null)
        {
            message += $"\nThe {state.Kind} has stopped but is still in progress. Fix the problem and continue it, or abort it.";
        }

        if (checkedOut is not null)
        {
            message += $"\n'{checkedOut}' is now checked out.";
        }

        throw new GitException(message, result.ExitCode, subcommand);
    }

    // ---- Continue, abort, mark resolved ----------------------------------------------------------------------------------

    public static async Task<IntegrationResult> ContinueAsync(GitClient git, RepositoryLocation location)
    {
        var state = OperationReader.Read(location) ?? throw new WriteRefusedException("No merge or rebase is in progress.");
        var conflicted = (await OperationReader.ReadConflictedAsync(git, location, CancellationToken.None)).Count;
        if (conflicted > 0)
        {
            throw new WriteRefusedException(conflicted == 1 ? "One file is still conflicted." : $"{conflicted} files are still conflicted.");
        }

        await LinkGuard.RefuseAsync(git, location.TopFolder, "Continue", await StoppedAsync(git, location));
        string[] command = state.Kind == OperationReader.Merge ? ["commit", "--no-edit", "--cleanup=strip"] : ["rebase", "--continue"];
        return await RunIntegrationAsync(git, location, command, null);
    }

    public static async Task AbortAsync(GitClient git, RepositoryLocation location)
    {
        var state = OperationReader.Read(location) ?? throw new WriteRefusedException("No merge or rebase is in progress.");
        await LinkGuard.RefuseAsync(git, location.TopFolder, "Abort", await StoppedAsync(git, location), abort: true);
        string[] command = state.Kind == OperationReader.Merge ? ["merge", "--abort"] : ["rebase", "--abort"];
        await git.RunWriteCheckedAsync(location.TopFolder, command);
    }

    /// <summary>
    /// What Continue and Abort of the stopped merge or rebase bring in (decision 4 of step 9e): the merged commits, or the commit that
    /// the rebase goes onto, the head that it started from and the commits between them. What cannot be read is left out, so
    /// <c>HEAD</c> and the index are always checked.
    /// </summary>
    private static async Task<LinkGuard.Incoming> StoppedAsync(GitClient git, RepositoryLocation location)
    {
        async Task<string?> CommitAsync(params string[] file)
        {
            try
            {
                var path = Path.Combine([location.GitFolder, .. file]);
                var name = File.Exists(path) ? File.ReadLines(path).FirstOrDefault()?.Trim() : null;
                return string.IsNullOrEmpty(name) ? null : await RefWriter.ResolveAsync(git, location, name + "^{commit}");
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                return null;
            }
        }

        var folder = Directory.Exists(Path.Combine(location.GitFolder, "rebase-merge")) ? "rebase-merge" : "rebase-apply";
        var onto = await CommitAsync(folder, "onto");
        var original = await CommitAsync(folder, "orig-head");
        var commits = new[] { await CommitAsync("MERGE_HEAD"), onto, original }.OfType<string>().ToList();
        return new LinkGuard.Incoming(commits, onto is not null && original is not null ? $"{onto}..{original}" : null);
    }

    /// <summary>
    /// Stages a conflicted file. When the file still has lines that start a conflict marker, a refusal with <c>Markers</c> set comes
    /// first, unless <paramref name="force"/> is set. A binary file, and one above the size limit of the diff reader, is not read.
    /// </summary>
    public static async Task ResolveAsync(GitClient git, RepositoryLocation location, string path, bool force)
    {
        FileDiffReader.ValidatePath(path);
        var conflicted = await OperationReader.ReadConflictedAsync(git, location, CancellationToken.None);
        if (!conflicted.Contains(path, StringComparer.Ordinal))
        {
            throw new WriteRefusedException("That file is not conflicted; look again.");
        }

        if (!force && HasMarkers(location.TopFolder, path))
        {
            throw new WriteRefusedException("The file still contains conflict markers.") { Markers = true, MayForce = true };
        }

        await git.RunWriteCheckedAsync(location.TopFolder, ["--literal-pathspecs", "add", "--", path]);
    }

    /// <summary>
    /// True when a line starts a conflict marker. A file that is missing, above the size limit of the diff reader, or binary by the
    /// same rule is not read. A file that cannot be read is a refusal with the reason, so the user can look at it or force.
    /// </summary>
    private static bool HasMarkers(string top, string path)
    {
        var file = Path.Combine(top, path);
        var info = new FileInfo(file);
        if (!info.Exists || info.Length > FileDiffReader.SizeLimit || UntrackedFiles.LooksBinary(top, path))
        {
            return false;
        }

        try
        {
            using var reader = new StreamReader(new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete), Encoding.UTF8);
            while (reader.ReadLine() is { } text)
            {
                if (IsMarker(text, "<<<<<<<") || text == "=======" || IsMarker(text, ">>>>>>>"))
                {
                    return true;
                }
            }

            return false;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            throw new WriteRefusedException($"The file could not be read: {e.Message} Mark it resolved anyway, or look at it first.") { MayForce = true };
        }
    }

    private static bool IsMarker(string line, string marker) =>
        line.StartsWith(marker, StringComparison.Ordinal) && (line.Length == marker.Length || line[marker.Length] == ' ');
}
