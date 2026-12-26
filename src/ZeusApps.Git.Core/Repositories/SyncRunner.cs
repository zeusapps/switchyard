using System.Globalization;
using System.Text.RegularExpressions;
using ZeusApps.Git.Processes;

namespace ZeusApps.Git.Repositories;

public enum SyncKind
{
    Fetch,
    Pull,
    Push,
    ForcePush,

    /// <summary>Fetches the checked-out branch's remote branch and says what a force push would remove there. Changes no branch of yours.</summary>
    PrepareForcePush,
    PushTag,
    DeleteRemoteBranch,

    /// <summary>Fetches, then merges the upstream into the checked-out branch with a merge commit (step 10). Stops on conflicts.</summary>
    PullMerge,

    /// <summary>Fetches, then rebases the checked-out branch onto its upstream (step 10). Stops on conflicts.</summary>
    PullRebase,

    /// <summary>Fetches all remotes once, then fast-forwards every local branch that is only behind its upstream (step 8h).</summary>
    UpdateAll,
}

/// <summary>
/// One piece of network work. <c>Remote</c> is needed for a first push with several remotes, for a tag push with several remotes, and
/// to delete on a remote, and for <see cref="SyncKind.PrepareForcePush"/> as for a push. <c>Lease</c> is the remote branch's hash as
/// <see cref="SyncKind.PrepareForcePush"/> reported it for a force push, or empty when the remote branch was not there. A delete on
/// a remote sends the remote-tracking branch's <c>Hash</c> as its lease. <c>Tag</c> or <c>Branch</c> name what is pushed or deleted, with the <c>Hash</c> that the interface showed for it.
/// <para><see cref="SyncKind.Pull"/>, <see cref="SyncKind.Push"/>, <see cref="SyncKind.PrepareForcePush"/> and <see cref="SyncKind.ForcePush"/> take
/// an optional local <c>Branch</c>; without it they mean the checked-out branch. With it, <c>Hash</c> (the branch's) and <c>Upstream</c> are
/// needed, and a difference refuses with "look again".</para>
/// </summary>
public sealed record SyncRequest(SyncKind Kind)
{
    public string? Remote { get; init; }

    public string? Tag { get; init; }

    public string? Branch { get; init; }

    public string? Hash { get; init; }

    public string? Lease { get; init; }

    /// <summary>For a push, the check before it and a force push: the branch of the local branch's own name on the upstream's remote (or the chosen one), which becomes the upstream, even when the upstream is a branch of another name.</summary>
    public bool NewBranch { get; init; }

    /// <summary>For <see cref="SyncKind.Push"/>, and for every kind with a <c>Branch</c> of yours: the upstream that the interface showed (<c>origin/develop</c>), or an empty string for none. A push refuses with "look again" when it is another now. Null does not check.</summary>
    public string? Upstream { get; init; }

    /// <summary>For <see cref="SyncKind.ForcePush"/>: the remote branch that the question named (<c>origin/feature/x</c>). A force push refuses with "look again" when its target is another now. Null does not check.</summary>
    public string? NamedBranch { get; init; }
}

public enum SyncOutcomeKind
{
    Done,
    UpToDate,
    Diverged,

    /// <summary>The remote has commits that the pushed branch lacks. <see cref="SyncOutcome.RemoteBranch"/> and <see cref="SyncOutcome.RemoteHash"/> say which branch and what the last fetch knew of it.</summary>
    Rejected,
    Failed,
    Cancelled,

    /// <summary>A merge or rebase stopped on conflicted files; <see cref="SyncOutcome.Conflicted"/> says how many. It is in progress now.</summary>
    Conflicts,
}

/// <param name="Message">Git's message, or the app's own sentence; never holds the user info of a URL.</param>
/// <param name="RemoteBranch">For <see cref="SyncOutcomeKind.Rejected"/>: the remote-tracking branch, as <c>origin/main</c>.</param>
/// <param name="RemoteHash">For <see cref="SyncOutcomeKind.Rejected"/>: that branch's hash as of the last fetch, or null when there is none.</param>
/// <param name="LostCount">For <see cref="SyncKind.PrepareForcePush"/>: how many commits of the remote branch the local branch lacks, so a force push would remove them.</param>
/// <param name="LostSubjects">For <see cref="SyncKind.PrepareForcePush"/>: the subjects of the newest five of them.</param>
/// <param name="Conflicted">For <see cref="SyncOutcomeKind.Conflicts"/>: how many files are conflicted.</param>
/// <param name="Updated">For <see cref="SyncKind.UpdateAll"/>: the branches that moved.</param>
/// <param name="LeftOut">For <see cref="SyncKind.UpdateAll"/>: the branches that are behind and did not move.</param>
public sealed record SyncOutcome(SyncOutcomeKind Kind, string? Message = null, string? RemoteBranch = null, string? RemoteHash = null, int? LostCount = null, IReadOnlyList<string>? LostSubjects = null, int? Conflicted = null, IReadOnlyList<string>? Updated = null, IReadOnlyList<LeftOutBranch>? LeftOut = null);

/// <summary>
/// A branch that is behind and that Update all branches did not move. <see cref="Reason"/> is <c>diverged</c>, <c>otherWorktree</c>,
/// <c>otherUpstream</c>, <c>inProgress</c> or <c>failed</c> (git refused, for example because of changes in the way).
/// </summary>
/// <param name="Message">The app's sentence, or git's message for <c>failed</c>.</param>
/// <param name="Worktree">For <c>otherWorktree</c>: that worktree's folder.</param>
public sealed record LeftOutBranch(string Branch, string Reason, string Message, string? Worktree = null);

/// <summary>What a request means now: the remote, the branch and where it goes. Planning only reads, and refuses with a sentence.</summary>
internal sealed record SyncPlan(SyncKind Kind, string? Remote, string? Branch, string? RemoteRef, bool SetUpstream, string? Upstream);

/// <summary>
/// Decisions 1, 2 and 5: fetch, pull, push, force push, push of a tag and delete on a remote. The caller holds the write queue
/// for the whole run. Git runs with the user's environment (credential helpers, SSH) and no terminal. Pull never merges or
/// rebases: it fetches and then only fast-forwards, whatever <c>pull.rebase</c> says.
/// </summary>
internal static partial class SyncRunner
{
    public const string NoRemote = "The repository has no remote.";

    [GeneratedRegex(@"^(?<flag>[ +\-*=!])\t(?<ref>[^\t]*)\t(?<summary>.*)$", RegexOptions.CultureInvariant)]
    private static partial Regex PorcelainLine();

    private static string PickRemote(string? requested, IReadOnlyList<string> remotes)
    {
        if (remotes.Count == 0)
        {
            throw new WriteRefusedException(NoRemote);
        }

        if (requested is not null)
        {
            return remotes.Contains(requested, StringComparer.Ordinal) ? requested : throw new WriteRefusedException($"The remote '{requested}' does not exist.");
        }

        return remotes.Count == 1 ? remotes[0] : throw new WriteRefusedException("Choose a remote.");
    }

    /// <summary>
    /// The remote-tracking branch of where Push sends <paramref name="branch"/>: its upstream; for an upstream of another name, the
    /// branch of the local name on that remote when it exists, which is what the Push question offers first; without an upstream, the
    /// branch of the same name on the remote that a first push would use (the only one, or <c>origin</c>, or the first, as the
    /// interface proposes). Null when there is none yet.
    /// </summary>
    internal static async Task<string?> PushTrackingRefAsync(GitClient git, RepositoryLocation location, string branch, CancellationToken cancellationToken)
    {
        var upstream = (await RefWriter.ReadUpstreamAsync(git, location, branch, cancellationToken)).Upstream;
        string tracking;
        if (upstream is { RemoteName.Length: > 0, RemoteRef.Length: > 0 })
        {
            if (upstream.RemoteName == ".")
            {
                return null;
            }

            var own = $"refs/remotes/{upstream.RemoteName}/{branch}";
            tracking = upstream.RemoteRef != "refs/heads/" + branch && await RefWriter.ResolveAsync(git, location, own + "^{commit}", cancellationToken) is not null
                ? own
                : upstream.Full;
        }
        else
        {
            var remotes = await RefWriter.ReadRemotesAsync(git, location, cancellationToken);
            if (remotes.Count == 0)
            {
                return null;
            }

            tracking = $"refs/remotes/{(remotes.Contains("origin", StringComparer.Ordinal) ? "origin" : remotes[0])}/{branch}";
        }

        return await RefWriter.ResolveAsync(git, location, tracking + "^{commit}", cancellationToken) is null ? null : tracking;
    }

    /// <summary>Reads what a request means, and refuses it with a sentence when it cannot run. A request that is not well formed is an <see cref="ArgumentException"/>.</summary>
    public static async Task<SyncPlan> PlanAsync(GitClient git, RepositoryLocation location, SyncRequest request, CancellationToken cancellationToken)
    {
        // The remote list is read only by the kinds that need it.
        IReadOnlyList<string>? remotes = null;
        async Task<IReadOnlyList<string>> RemotesAsync() => remotes ??= await RefWriter.ReadRemotesAsync(git, location, cancellationToken);

        switch (request.Kind)
        {
            case SyncKind.Fetch:
                if ((await RemotesAsync()).Count == 0)
                {
                    throw new WriteRefusedException(NoRemote);
                }

                // A named remote is fetched alone, so that another remote that fails does not fail this one.
                if (request.Remote is not null && !(await RemotesAsync()).Contains(request.Remote))
                {
                    throw new WriteRefusedException($"There is no remote '{request.Remote}'.");
                }

                return new SyncPlan(request.Kind, request.Remote, null, null, false, null);

            case SyncKind.UpdateAll:
                if ((await RemotesAsync()).Count == 0)
                {
                    throw new WriteRefusedException(NoRemote);
                }

                return new SyncPlan(request.Kind, null, null, null, false, null);

            case SyncKind.Pull or SyncKind.PullMerge or SyncKind.PullRebase:
                {
                    if (request.Branch is not null && request.Kind != SyncKind.Pull)
                    {
                        throw new ArgumentException("A merge or rebase pull works on the checked-out branch only.", nameof(request));
                    }

                    if (request.Kind != SyncKind.Pull)
                    {
                        // Before the queue and before any fetch.
                        OperationReader.RefuseWhileInProgress(location);
                    }

                    var (branch, upstream) = await ReadBranchAsync(git, location, request, cancellationToken);
                    if (upstream is not { RemoteName.Length: > 0 })
                    {
                        throw new WriteRefusedException("The branch has no upstream.");
                    }

                    // A branch that another worktree cannot take now is refused before any fetch.
                    if (request.Branch is not null && (await FindHolderAsync(git, location, branch, cancellationToken))?.Blocked is { } blocked)
                    {
                        throw new WriteRefusedException(blocked);
                    }

                    return new SyncPlan(request.Kind, upstream.RemoteName, branch, null, false, upstream.Full);
                }

            case SyncKind.Push or SyncKind.ForcePush or SyncKind.PrepareForcePush:
                {
                    if (request.Kind == SyncKind.ForcePush)
                    {
                        RefWriter.RequireLease(request.Lease);
                    }

                    var (branch, upstream) = await ReadBranchAsync(git, location, request, cancellationToken);
                    if (request.Branch is null && await RefWriter.ResolveAsync(git, location, "HEAD^{commit}", cancellationToken) is null)
                    {
                        throw new WriteRefusedException("There is no commit to push yet.");
                    }

                    if (request.Branch is null && request.Kind == SyncKind.Push && request.Upstream is not null && request.Upstream != ReferenceReader.ShortUpstream(upstream?.Full ?? string.Empty))
                    {
                        throw new WriteRefusedException("The branch's upstream has changed since it was shown. Look at the branch again.");
                    }

                    if (request.NewBranch)
                    {
                        // The remote that the upstream names (a local upstream, ".", names none); otherwise the one that a first push uses.
                        var remote = upstream is { RemoteName.Length: > 0 } && upstream.RemoteName != "." ? upstream.RemoteName : PickRemote(request.Remote, await RemotesAsync());
                        return Named(request, new SyncPlan(request.Kind, remote, branch, "refs/heads/" + branch, true, null));
                    }

                    if (upstream is { RemoteName.Length: > 0, RemoteRef.Length: > 0 })
                    {
                        if (upstream.RemoteName == ".")
                        {
                            throw new WriteRefusedException("The upstream is a local branch; there is nothing to push to.");
                        }

                        return Named(request, new SyncPlan(request.Kind, upstream.RemoteName, branch, upstream.RemoteRef, false, upstream.Full));
                    }

                    return Named(request, new SyncPlan(request.Kind, PickRemote(request.Remote, await RemotesAsync()), branch, "refs/heads/" + branch, true, null));
                }

            case SyncKind.PushTag:
                {
                    var tag = request.Tag ?? throw new ArgumentException("A tag is needed.", nameof(request));
                    await RefWriter.ExpectTagAsync(git, location, tag, request.Hash);
                    return new SyncPlan(request.Kind, PickRemote(request.Remote, await RemotesAsync()), null, "refs/tags/" + tag, false, null);
                }

            case SyncKind.DeleteRemoteBranch:
                {
                    var remote = request.Remote ?? throw new ArgumentException("A remote is needed.", nameof(request));
                    var branch = request.Branch ?? throw new ArgumentException("A branch is needed.", nameof(request));
                    if (!(await RefWriter.CheckNameAsync(git, location, RefKind.Branch, branch, cancellationToken)).Valid)
                    {
                        throw new ArgumentException($"'{branch}' is not a branch name.", nameof(request));
                    }

                    PickRemote(remote, await RemotesAsync());
                    await RefWriter.ExpectAsync(git, location, $"refs/remotes/{remote}/{branch}", request.Hash, "branches");
                    return new SyncPlan(request.Kind, remote, branch, "refs/heads/" + branch, false, null);
                }

            default:
                throw new ArgumentException("Unknown kind of network work.", nameof(request));
        }
    }

    /// <summary>A force push that names the remote branch the question showed (<c>origin/feature/x</c>) goes only there; another target now is refused before anything is pushed.</summary>
    private static SyncPlan Named(SyncRequest request, SyncPlan plan) =>
        request.Kind == SyncKind.ForcePush && request.NamedBranch is not null && request.NamedBranch != $"{plan.Remote}/{Short(plan.RemoteRef!)}"
            ? throw new WriteRefusedException("The branch the force push goes to has changed since it was shown. Look at the branch again.")
            : plan;

    /// <summary>
    /// The branch that a request means and its upstream. Without a named branch it is the checked-out one, refused when there is none.
    /// A named branch must still have the hash and the upstream that the interface showed.
    /// </summary>
    private static async Task<(string Branch, RefWriter.UpstreamInfo? Upstream)> ReadBranchAsync(GitClient git, RepositoryLocation location, SyncRequest request, CancellationToken cancellationToken)
    {
        if (request.Branch is not { } named)
        {
            var head = await ReferenceReader.ReadHeadAsync(git, location, cancellationToken);
            var current = head.Branch ?? throw new WriteRefusedException("No branch is checked out.");
            return (current, (await RefWriter.ReadUpstreamAsync(git, location, current, cancellationToken)).Upstream);
        }

        var shown = request.Upstream ?? throw new ArgumentException("The upstream that was shown is needed (empty for none).", nameof(request));
        await RefWriter.ExpectBranchAsync(git, location, named, request.Hash);
        var upstream = (await RefWriter.ReadUpstreamAsync(git, location, named, cancellationToken)).Upstream;
        return shown == ReferenceReader.ShortUpstream(upstream?.Full ?? string.Empty)
            ? (named, upstream)
            : throw new WriteRefusedException("The branch's upstream has changed since it was shown. Look at the branch again.");
    }

    private static string Short(string reference) => reference.StartsWith("refs/heads/", StringComparison.Ordinal) ? reference["refs/heads/".Length..] : reference;

    /// <summary>Git's own words for a failure: standard error without its progress lines, or its standard output when it said nothing there, with the user info of URLs removed.</summary>
    private static string MessageOf(ProcessResult result)
    {
        var message = ProgressParser.Clean(result.StandardErrorText);
        if (message.Length == 0)
        {
            message = result.StandardOutputText.Trim();
        }

        return UrlRedactor.Redact(message.Length == 0 ? $"git exited with code {result.ExitCode}." : message);
    }

    public static async Task<SyncOutcome> RunAsync(GitClient git, RepositoryLocation location, SyncRequest request, Action<SyncProgressInfo>? progress, Func<string, Task>? beforeMove, CancellationToken cancellationToken)
    {
        var plan = await PlanAsync(git, location, request, cancellationToken);
        void OnSegment(string segment)
        {
            if (ProgressParser.Parse(segment) is { } info)
            {
                progress?.Invoke(info);
            }
        }

        return plan.Kind switch
        {
            SyncKind.Fetch => await FetchAsync(git, location, plan.Remote, OnSegment, cancellationToken),
            SyncKind.Pull when request.Branch is not null => await PullBranchAsync(git, location, plan, OnSegment, beforeMove, cancellationToken),
            SyncKind.Pull => await PullAsync(git, location, plan, OnSegment, cancellationToken),
            SyncKind.UpdateAll => await UpdateAllAsync(git, location, OnSegment, progress, beforeMove, cancellationToken),
            SyncKind.PullMerge or SyncKind.PullRebase => await PullIntegrateAsync(git, location, plan, OnSegment, cancellationToken),
            SyncKind.Push or SyncKind.ForcePush => await PushAsync(git, location, plan, request, OnSegment, cancellationToken),
            SyncKind.PrepareForcePush => await PrepareForcePushAsync(git, location, plan, OnSegment, cancellationToken),
            SyncKind.PushTag => await PushRefAsync(git, location, plan, [], [$"{plan.RemoteRef}:{plan.RemoteRef}"], OnSegment, cancellationToken),
            _ => await PushRefAsync(git, location, plan, ["--delete", $"--force-with-lease={plan.RemoteRef}:{RefWriter.RequireHash(request.Hash)}"], [plan.RemoteRef!], OnSegment, cancellationToken),
        };
    }

    private static async Task<string> ReadRemoteRefsAsync(GitClient git, RepositoryLocation location, CancellationToken cancellationToken) =>
        (await git.RunCheckedAsync(location.TopFolder, ["for-each-ref", "--format=%(refname) %(objectname)", "refs/remotes", "refs/tags"], cancellationToken)).StandardOutputText;

    // Git that has ended on its own has a real outcome even when a cancel arrives right after it (the network command throws only when
    // the cancel ended it), so what follows a network command is local, short and never cancelled.

    private static async Task<SyncOutcome> FetchAsync(GitClient git, RepositoryLocation location, string? remote, Action<string> onSegment, CancellationToken cancellationToken)
    {
        var before = await ReadRemoteRefsAsync(git, location, cancellationToken);
        string[] arguments = remote is null ? ["fetch", "--all", "--prune", "--progress"] : ["fetch", "--prune", "--progress", "--", remote];
        var result = await git.RunNetworkAsync(location.TopFolder, arguments, onSegment, cancellationToken);
        if (result.ExitCode != 0)
        {
            return new SyncOutcome(SyncOutcomeKind.Failed, MessageOf(result));
        }

        return await ReadRemoteRefsAsync(git, location, CancellationToken.None) == before
            ? new SyncOutcome(SyncOutcomeKind.UpToDate, "Already up to date.")
            : new SyncOutcome(SyncOutcomeKind.Done, "Fetched.");
    }

    /// <summary>
    /// Fetches the upstream's remote, then looks at <c>HEAD...@{upstream}</c>: nothing behind is up to date, own commits and
    /// commits behind is diverged (nothing changes), and only commits behind is a fast-forward with <c>merge --ff-only</c>, which
    /// never stashes (<c>--no-autostash</c> beats <c>merge.autoStash</c>). The merge is not cancelled half way: it is local and short.
    /// </summary>
    private static async Task<SyncOutcome> PullAsync(GitClient git, RepositoryLocation location, SyncPlan plan, Action<string> onSegment, CancellationToken cancellationToken)
    {
        // Before the fetch, so that a link that is in the way already refuses the pull as a whole.
        await LinkGuard.RefuseAsync(git, location.TopFolder, "Pull", LinkGuard.Incoming.Nothing);
        var (early, ahead, behind) = await FetchAndCountAsync(git, location, plan, "HEAD", "@{upstream}", onSegment, cancellationToken);
        if (early is not null)
        {
            return early;
        }

        if (ahead > 0)
        {
            return new SyncOutcome(SyncOutcomeKind.Diverged, $"The branch has diverged from {plan.Upstream!.Replace("refs/remotes/", string.Empty)} and cannot be fast-forwarded. Nothing was changed.");
        }

        await LinkGuard.RefuseAsync(git, location.TopFolder, "Pull", new(["@{upstream}"]));
        var merge = await git.RunWriteAsync(location.TopFolder, ["merge", "--ff-only", "--no-autostash", "--progress", "@{upstream}"]);
        return merge.ExitCode == 0
            ? new SyncOutcome(SyncOutcomeKind.Done, "Fast-forwarded.")
            : new SyncOutcome(SyncOutcomeKind.Failed, MessageOf(merge));
    }

    /// <summary>A worktree that has a branch checked out or is rebasing it. <c>Blocked</c> says why the branch cannot be moved there.</summary>
    private sealed record Holder(string Path, bool IsCurrent, string? Blocked)
    {
        /// <summary>The name of an action on this branch in its worktree, for a refusal; another worktree than the tab's is named.</summary>
        public string Name(string action) => IsCurrent ? action : $"{action} in the worktree {Path}";
    }

    private static async Task<Holder?> FindHolderAsync(GitClient git, RepositoryLocation location, string branch, CancellationToken cancellationToken)
    {
        foreach (var entry in await WorktreeReader.ReadAsync(git, location, cancellationToken))
        {
            // A worktree that rebases a branch is listed as detached.
            if (entry.Bare || (entry.Branch is not null && entry.Branch != branch))
            {
                continue;
            }

            var gitFolder = entry.IsCurrent ? location.GitFolder : WorktreeReader.GitFolderOf(entry.Path);
            var state = gitFolder is null ? null : OperationReader.Read(location with { TopFolder = entry.Path, GitFolder = gitFolder });
            if (entry.Branch is null && (state?.Kind != OperationReader.Rebase || state.Source != branch))
            {
                continue;
            }

            var blocked = gitFolder is null ? $"The folder of the worktree that has '{branch}' is gone: {entry.Path}"
                : state is null ? null
                : entry.IsCurrent ? OperationReader.InProgressMessage(state.Kind)
                : $"A {state.Kind} is in progress in the worktree {entry.Path}. Continue or abort it first.";
            return new Holder(entry.Path, entry.IsCurrent, blocked);
        }

        return null;
    }

    /// <summary>
    /// Moves a local branch forward to its upstream: by git's local fetch when no worktree has it, else by a fast-forward merge
    /// inside that worktree, so its files follow. Uncommitted changes that are in the way make git refuse. Null means it moved.
    /// </summary>
    private static async Task<SyncOutcome?> MoveBranchAsync(GitClient git, RepositoryLocation location, string branch, string upstream, Holder? holder, string action)
    {
        ProcessResult result;
        if (holder is null)
        {
            result = await RefWriter.FastForwardRefAsync(git, location, upstream, branch);
        }
        else
        {
            // The merge goes into whatever is checked out there, so look once more just before it.
            var there = await ReferenceReader.ReadHeadAsync(git, location with { TopFolder = holder.Path });
            if (there.Branch != branch)
            {
                return new SyncOutcome(SyncOutcomeKind.Failed, RefWriter.ChangedMessage("branches"));
            }

            await LinkGuard.RefuseAsync(git, holder.Path, holder.Name(action), new([upstream]));

            result = await git.RunWriteAsync(holder.Path, ["merge", "--ff-only", "--no-autostash", upstream]);
        }

        if (result.ExitCode == 0)
        {
            return null;
        }

        // Another program may have committed to the branch since the counts.
        var (ahead, _) = await CountAsync(git, location, "refs/heads/" + branch, upstream);
        return ahead > 0
            ? Diverged(branch, upstream)
            : new SyncOutcome(SyncOutcomeKind.Failed, $"The branch '{branch}' was not moved.\n{MessageOf(result)}");
    }

    private static SyncOutcome Diverged(string branch, string upstream) =>
        new(SyncOutcomeKind.Diverged, $"The branch '{branch}' has diverged from {upstream.Replace("refs/remotes/", string.Empty)} and was not moved.");

    private static async Task<(int Ahead, int Behind)> CountAsync(GitClient git, RepositoryLocation location, string branch, string upstream)
    {
        var counts = (await git.RunCheckedAsync(location.TopFolder, ["rev-list", "--left-right", "--count", $"{branch}...{upstream}", "--"]))
            .StandardOutputText.Split(['\t', ' ', '\n'], StringSplitOptions.RemoveEmptyEntries);
        return (int.Parse(counts[0], CultureInfo.InvariantCulture), int.Parse(counts[1], CultureInfo.InvariantCulture));
    }

    /// <summary>Pull of a named branch: fetches the upstream's remote and then only fast-forwards that branch.</summary>
    private static async Task<SyncOutcome> PullBranchAsync(GitClient git, RepositoryLocation location, SyncPlan plan, Action<string> onSegment, Func<string, Task>? beforeMove, CancellationToken cancellationToken)
    {
        var branch = plan.Branch!;
        // Before the fetch, as for the checked-out branch.
        if (await FindHolderAsync(git, location, branch, cancellationToken) is { } before)
        {
            await LinkGuard.RefuseAsync(git, before.Path, before.Name("Pull"), LinkGuard.Incoming.Nothing);
        }

        var (early, ahead, _) = await FetchAndCountAsync(git, location, plan, "refs/heads/" + branch, plan.Upstream!, onSegment, cancellationToken);
        if (early is not null)
        {
            return early;
        }

        if (ahead > 0)
        {
            return Diverged(branch, plan.Upstream!);
        }

        if (beforeMove is not null)
        {
            await beforeMove(branch);
        }

        // Read again: the fetch took time.
        var holder = await FindHolderAsync(git, location, branch, CancellationToken.None);
        if (holder?.Blocked is { } blocked)
        {
            return new SyncOutcome(SyncOutcomeKind.Failed, blocked);
        }

        return await MoveBranchAsync(git, location, branch, plan.Upstream!, holder, "Pull") ?? new SyncOutcome(SyncOutcomeKind.Done, "Fast-forwarded.");
    }

    /// <summary>
    /// Fetches every remote once with prune, then takes the local branches that are behind their upstream in turn. Left out, with
    /// a reason, are one that has diverged, whose upstream has another name, that another worktree has, or that cannot be moved.
    /// One failure does not stop the others. A cancel ends the fetch, and no branch has moved then.
    /// </summary>
    private static async Task<SyncOutcome> UpdateAllAsync(GitClient git, RepositoryLocation location, Action<string> onSegment, Action<SyncProgressInfo>? progress, Func<string, Task>? beforeMove, CancellationToken cancellationToken)
    {
        var fetch = await git.RunNetworkAsync(location.TopFolder, ["fetch", "--all", "--prune", "--progress"], onSegment, cancellationToken);
        if (fetch.ExitCode != 0)
        {
            return new SyncOutcome(SyncOutcomeKind.Failed, MessageOf(fetch));
        }

        List<string> updated = [];
        List<LeftOutBranch> leftOut = [];
        var references = await ReferenceReader.ReadAsync(git, location, CancellationToken.None);
        var behind = references.References.Where(reference => reference is { Kind: ReferenceKind.LocalBranch, IsSymbolic: false, Behind: > 0 }).ToList();
        foreach (var (index, reference) in behind.Index())
        {
            // The moves are local, so git reports nothing; without a step the interface takes the silence for a wait on a sign-in.
            progress?.Invoke(new SyncProgressInfo("Updating branches", index * 100 / behind.Count));
            var branch = reference.Name;
            void LeaveOut(string reason, string message, string? worktree = null) => leftOut.Add(new LeftOutBranch(branch, reason, UrlRedactor.Redact(message), worktree));
            try
            {
                if (reference.Ahead > 0)
                {
                    LeaveOut("diverged", "It has diverged from its upstream.");
                    continue;
                }

                var upstream = (await RefWriter.ReadUpstreamAsync(git, location, branch)).Upstream;
                if (upstream is null)
                {
                    continue;
                }

                if (upstream.RemoteRef != "refs/heads/" + branch)
                {
                    LeaveOut("otherUpstream", $"Its upstream {ReferenceReader.ShortUpstream(upstream.Full)} has another name.");
                    continue;
                }

                if (beforeMove is not null)
                {
                    await beforeMove(branch);
                }

                var holder = await FindHolderAsync(git, location, branch, CancellationToken.None);
                if (holder is { IsCurrent: false })
                {
                    LeaveOut("otherWorktree", $"It is checked out in another worktree: {holder.Path}", holder.Path);
                }
                else if (holder?.Blocked is { } blocked)
                {
                    LeaveOut("inProgress", blocked);
                }
                else if (await MoveBranchAsync(git, location, branch, upstream.Full, holder, $"Update of '{branch}'") is { } refused)
                {
                    LeaveOut(refused.Kind == SyncOutcomeKind.Diverged ? "diverged" : "failed", refused.Message!);
                }
                else
                {
                    updated.Add(branch);
                }
            }
            catch (Exception e) when (e is WriteRefusedException or ArgumentException or GitException or IOException or System.ComponentModel.Win32Exception)
            {
                LeaveOut("failed", e.Message);
            }
        }

        var nothing = updated.Count == 0 && leftOut.Count == 0;
        return new SyncOutcome(
            nothing ? SyncOutcomeKind.UpToDate : SyncOutcomeKind.Done,
            nothing ? "All branches are up to date." : updated.Count == 1 ? "Updated 1 branch." : $"Updated {updated.Count} branches.",
            Updated: updated,
            LeftOut: leftOut);
    }

    /// <summary>
    /// Fetches the upstream's remote and counts <c>branch...upstream</c>. The outcome is set when there is nothing more to do: the
    /// fetch failed, the upstream is gone, or nothing is behind.
    /// </summary>
    private static async Task<(SyncOutcome? Early, int Ahead, int Behind)> FetchAndCountAsync(GitClient git, RepositoryLocation location, SyncPlan plan, string branch, string upstream, Action<string> onSegment, CancellationToken cancellationToken)
    {
        if (plan.Remote != ".")
        {
            var fetch = await git.RunNetworkAsync(location.TopFolder, ["fetch", "--prune", "--progress", plan.Remote!], onSegment, cancellationToken);
            if (fetch.ExitCode != 0)
            {
                return (new SyncOutcome(SyncOutcomeKind.Failed, MessageOf(fetch)), 0, 0);
            }
        }

        if (await RefWriter.ResolveAsync(git, location, upstream) is null)
        {
            return (new SyncOutcome(SyncOutcomeKind.Failed, $"The upstream branch {plan.Upstream} no longer exists."), 0, 0);
        }

        var (ahead, behind) = await CountAsync(git, location, branch, upstream);
        return (behind == 0 ? new SyncOutcome(SyncOutcomeKind.UpToDate, "Already up to date.") : null, ahead, behind);
    }

    /// <summary>
    /// Pull and merge, Pull and rebase (decision 3 of step 10): fetches the upstream's remote, and when the branch is behind, merges
    /// the upstream into it with a merge commit (a fast-forward when the branch has no commits of its own) or rebases the branch onto
    /// it. The user's choice decides, whatever <c>pull.rebase</c> and <c>pull.ff</c> say, and nothing is stashed or edited. An
    /// operation in progress was refused in planning. Stopping on conflicts is the outcome <see cref="SyncOutcomeKind.Conflicts"/>.
    /// The local part is not cancelled half way.
    /// </summary>
    private static async Task<SyncOutcome> PullIntegrateAsync(GitClient git, RepositoryLocation location, SyncPlan plan, Action<string> onSegment, CancellationToken cancellationToken)
    {
        await LinkGuard.RefuseAsync(git, location.TopFolder, "Pull", LinkGuard.Incoming.Nothing);
        var (early, ahead, _) = await FetchAndCountAsync(git, location, plan, "HEAD", "@{upstream}", onSegment, cancellationToken);
        if (early is not null)
        {
            return early;
        }

        await LinkGuard.RefuseAsync(git, location.TopFolder, "Pull", new(["@{upstream}"], plan.Kind == SyncKind.PullRebase ? "@{upstream}..HEAD" : null));
        var fastForward = plan.Kind == SyncKind.PullMerge && ahead == 0;
        string[] command = fastForward
            ? ["merge", "--ff-only", "--no-autostash", "@{upstream}"]
            : plan.Kind == SyncKind.PullMerge ? IntegrationRunner.MergeCommand("@{upstream}") : IntegrationRunner.RebaseCommand("@{upstream}");
        try
        {
            var result = await IntegrationRunner.RunIntegrationAsync(git, location, command, null);
            return result.Conflicts
                ? new SyncOutcome(SyncOutcomeKind.Conflicts, "Stopped on conflicts.", Conflicted: result.Conflicted)
                : new SyncOutcome(SyncOutcomeKind.Done, fastForward ? "Fast-forwarded." : plan.Kind == SyncKind.PullMerge ? "Merged." : "Rebased.");
        }
        catch (GitException e)
        {
            return new SyncOutcome(SyncOutcomeKind.Failed, UrlRedactor.Redact(e.Message));
        }
    }

    /// <summary>
    /// Decision 2: fetches only the remote branch that a push of the branch goes to, into its remote-tracking branch,
    /// and reports its hash (null when the branch is not on the remote; a stale remote-tracking branch is removed then) with the
    /// commits that the remote branch has and the branch lacks, which a force push would remove. The interface sends the hash back
    /// as the lease of the force push.
    /// </summary>
    private static async Task<SyncOutcome> PrepareForcePushAsync(GitClient git, RepositoryLocation location, SyncPlan plan, Action<string> onSegment, CancellationToken cancellationToken)
    {
        var name = Short(plan.RemoteRef!);
        var tracking = $"refs/remotes/{plan.Remote}/{name}";
        var result = await git.RunNetworkAsync(location.TopFolder, ["fetch", "--progress", "--no-tags", "--", plan.Remote!, $"+{plan.RemoteRef}:{tracking}"], onSegment, cancellationToken);
        if (result.ExitCode != 0)
        {
            if (!result.StandardErrorText.Contains("couldn't find remote ref", StringComparison.Ordinal))
            {
                return new SyncOutcome(SyncOutcomeKind.Failed, MessageOf(result));
            }

            if (await RefWriter.ResolveAsync(git, location, tracking) is not null)
            {
                await git.RunCheckedAsync(location.TopFolder, ["update-ref", "-d", tracking]);
            }
        }

        var hash = await RefWriter.ResolveAsync(git, location, tracking);
        var lost = hash is null ? new LostCommits(0, []) : await RefWriter.ReadCommitsAsync(git, location, [hash, "--not", "refs/heads/" + plan.Branch, "--"], CancellationToken.None);
        return new SyncOutcome(SyncOutcomeKind.Done, hash is null ? "The branch is not on the remote." : "Fetched.", $"{plan.Remote}/{name}", hash, lost.Count, lost.Subjects);
    }

    private static Task<SyncOutcome> PushAsync(GitClient git, RepositoryLocation location, SyncPlan plan, SyncRequest request, Action<string> onSegment, CancellationToken cancellationToken)
    {
        List<string> options = [];
        if (plan.SetUpstream)
        {
            options.Add("--set-upstream");
        }

        if (request.Kind == SyncKind.ForcePush)
        {
            options.Add($"--force-with-lease={plan.RemoteRef}:{RefWriter.RequireLease(request.Lease)}");
        }

        return PushRefAsync(git, location, plan, options, [$"refs/heads/{plan.Branch}:{plan.RemoteRef}"], onSegment, cancellationToken, rejectionIsOffered: true);
    }

    /// <summary>
    /// Runs <c>git push --progress --porcelain</c> with the options, then the remote (checked against the repository's remotes) and
    /// the refspecs, and reads the outcome from the porcelain lines: <c>!</c> with <c>[rejected] (non-fast-forward)</c> or
    /// <c>(fetch first)</c> is a rejected push (only for a branch push); every other failure is git's message.
    /// </summary>
    private static async Task<SyncOutcome> PushRefAsync(GitClient git, RepositoryLocation location, SyncPlan plan, IReadOnlyList<string> options, IReadOnlyList<string> refspecs, Action<string> onSegment, CancellationToken cancellationToken, bool rejectionIsOffered = false)
    {
        var result = await git.RunNetworkAsync(location.TopFolder, ["push", "--progress", "--porcelain", .. options, "--", plan.Remote!, .. refspecs], onSegment, cancellationToken);
        var lines = result.StandardOutputText.Split('\n', StringSplitOptions.RemoveEmptyEntries)
            .Select(line => PorcelainLine().Match(line.TrimEnd('\r')))
            .Where(match => match.Success)
            .ToList();

        if (rejectionIsOffered && lines.Any(match => match.Groups["flag"].Value == "!" && IsBehind(match.Groups["summary"].Value)))
        {
            var branch = Short(plan.RemoteRef!);
            var hash = await RefWriter.ResolveAsync(git, location, $"refs/remotes/{plan.Remote}/{branch}");
            return new SyncOutcome(SyncOutcomeKind.Rejected, PushMessage(result, lines), $"{plan.Remote}/{branch}", hash);
        }

        if (result.ExitCode != 0)
        {
            return new SyncOutcome(SyncOutcomeKind.Failed, PushMessage(result, lines));
        }

        var changed = lines.Any(match => match.Groups["flag"].Value is " " or "+" or "-" or "*");
        return changed || lines.Count == 0
            ? new SyncOutcome(SyncOutcomeKind.Done, plan.Kind == SyncKind.DeleteRemoteBranch ? "Deleted on the remote." : "Pushed.")
            : new SyncOutcome(SyncOutcomeKind.UpToDate, "Everything is up to date.");
    }

    /// <summary>
    /// Git's message for a push, redacted once: what a hook printed to standard output (the lines that are not porcelain), standard
    /// error, and the refs that the remote refused with the reason (git's porcelain output holds them, not standard error).
    /// </summary>
    private static string PushMessage(ProcessResult result, List<Match> lines)
    {
        var hookOutput = result.StandardOutputText.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(line => !PorcelainLine().IsMatch(line) && !line.StartsWith("To ", StringComparison.Ordinal) && line != "Done");
        var refused = lines.Where(match => match.Groups["flag"].Value == "!").Select(match => $"{match.Groups["ref"].Value} {match.Groups["summary"].Value}");
        var message = string.Join("\n", hookOutput.Append(ProgressParser.Clean(result.StandardErrorText)).Concat(refused).Where(line => line.Length > 0));
        return UrlRedactor.Redact(message.Length == 0 ? $"git exited with code {result.ExitCode}." : message);
    }

    private static bool IsBehind(string summary) =>
        summary.Contains("[rejected]", StringComparison.Ordinal)
        && (summary.Contains("(non-fast-forward)", StringComparison.Ordinal) || summary.Contains("(fetch first)", StringComparison.Ordinal));
}
