using ZeusApps.Git.Drafts;

namespace ZeusApps.Git.Repositories;

/// <summary>Row indices of the matching commits, sorted, and how many there are. Version names the snapshot they refer to.</summary>
public sealed record SearchResult(long SnapshotVersion, IReadOnlyList<int> Rows)
{
    public int Count => Rows.Count;
}

/// <summary>What the check read, kept so that the history read that follows does not run the same git commands again.</summary>
internal sealed record CheckedOutput(string ReferencesText, HeadState Head, string StashesText, IReadOnlyList<string> BrokenNames);

/// <summary>
/// The cheap checks of decision 6. Two values are equal when nothing the app shows has changed. The raw output that the check
/// came from travels along, and is not part of the comparison.
/// </summary>
public sealed record RepositoryCheck(string References, string Stashes, string Worktrees, StatusCounts Status, string WorkingFiles = "", string Operation = "")
{
    public HeadState? Head { get; init; }

    internal CheckedOutput? Output { get; init; }

    /// <summary>True when the status output or the size or modification time of a listed file differs (decision 8 of the diff change).</summary>
    public bool StatusDiffers(RepositoryCheck other) => Status != other.Status || WorkingFiles != other.WorkingFiles;

    public bool Equals(RepositoryCheck? other) =>
        other is not null && References == other.References && Stashes == other.Stashes && Worktrees == other.Worktrees && Status == other.Status
        && WorkingFiles == other.WorkingFiles && Operation == other.Operation;

    public override int GetHashCode() => HashCode.Combine(References, Stashes, Worktrees, Status, WorkingFiles, Operation);
}

/// <summary>
/// One open repository: its identity, and the snapshot of its history (decision 1 and 3). Reading never changes the
/// repository. A failed refresh keeps the last snapshot.
/// </summary>
public sealed class OpenRepository(GitClient git, RepositoryLocation location)
{
    public const int MinimumHashPrefix = 4;

    private readonly SemaphoreSlim refreshing = new(1, 1);
    private readonly WriteQueue queue = WriteQueue.For(location.Key);
    private readonly SharedHistories histories = SharedHistories.For(location.Key);
    // This tab's own lock: a write holds it after the queue, the watcher's check holds only it, so a check never waits for another tab's write.
    private readonly SemaphoreSlim tabLock = new(1, 1);
    private int writing;
    private RepositorySnapshot? snapshot;
    private long version;

    public RepositoryLocation Location { get; } = location;

    /// <summary>The client that reads this repository.</summary>
    public GitClient Git => git;

    /// <summary>True while a write of this tab (network work included) runs. A request that only wants to look again does not wait for it.</summary>
    public bool IsWriting => Volatile.Read(ref writing) > 0;

    /// <summary>Brings this tab's lists up to date after a write that it made, while the shared write queue is still held. Set by the tab that watches this repository.</summary>
    public Func<Task>? AfterWrite { get; set; }

    /// <summary>For tests: runs after the network part and the counts of a pull, just before the branch is moved.</summary>
    internal Func<string, Task>? BeforeBranchMove { get; set; }

    /// <summary>The last good snapshot, or null before the first <see cref="RefreshAsync(CancellationToken)"/> succeeded.</summary>
    public RepositorySnapshot? Snapshot => Volatile.Read(ref snapshot);

    /// <summary>Opens a folder as a repository, or says why not.</summary>
    public static async Task<(OpenRepository? Repository, OpenRepositoryResult Result)> OpenAsync(GitClient git, string folder, CancellationToken cancellationToken = default)
    {
        var result = await RepositoryOpener.OpenAsync(git, folder, cancellationToken);
        return (result.Location is { } location ? new OpenRepository(git, location) : null, result);
    }

    /// <summary>Reads the history again and replaces the snapshot with a new version. On failure the old snapshot stays.</summary>
    public Task<RepositorySnapshot> RefreshAsync(CancellationToken cancellationToken = default) => RefreshAsync(null, cancellationToken);

    /// <summary>
    /// Like <see cref="RefreshAsync(CancellationToken)"/>, with the output of a check that was just made. Its references, HEAD and
    /// stashes are used instead of reading them again.
    /// </summary>
    public async Task<RepositorySnapshot> RefreshAsync(RepositoryCheck? check, CancellationToken cancellationToken = default) =>
        (await ReadAsync(check, cancellationToken)).Snapshot;

    /// <summary>
    /// Reads the history and replaces the snapshot, and returns the check that the read stands on. References, HEAD, stashes and
    /// worktrees are read first (or taken from <paramref name="check"/>), all at once, and finish before the log starts: a change
    /// that happens during the log shows up as a difference at the next check. The remote names and the status are read
    /// beside the log. The log itself does not run when a tab of this repository already has the history of the same input
    /// (<see cref="SharedHistories"/>).
    /// </summary>
    public Task<(RepositorySnapshot Snapshot, RepositoryCheck Check)> ReadAsync(RepositoryCheck? check, CancellationToken cancellationToken = default) =>
        Reading(token => ReadHistoryAsync(check, token), cancellationToken);

    /// <summary>One read of this worktree, which a removal of it ends and waits for.</summary>
    private Task<T> Reading<T>(Func<CancellationToken, Task<T>> read, CancellationToken cancellationToken) =>
        FolderReads.RunAsync(Location.TopFolder, read, cancellationToken);

    private async Task<(RepositorySnapshot Snapshot, RepositoryCheck Check)> ReadHistoryAsync(RepositoryCheck? check, CancellationToken cancellationToken)
    {
        await refreshing.WaitAsync(cancellationToken);
        try
        {
            var output = check?.Output;
            string? worktrees = null;
            if (output is null)
            {
                using var first = new ReadGroup(cancellationToken);
                var referencesTask = first.Add(token => ReferenceStore.ReadAsync(git, Location, token));
                var headTask = first.Add(token => ReferenceReader.ReadHeadAsync(git, Location, token));
                var stashesTask = first.Add(token => git.RunCheckedAsync(Location.TopFolder, GitCommands.Stashes, token));
                var worktreesTask = first.Add(token => git.RunCheckedAsync(Location.TopFolder, GitCommands.Worktrees, token));
                await first.WaitAsync();
                var read = await referencesTask;
                output = new CheckedOutput(read.Text, await headTask, (await stashesTask).StandardOutputText, read.BrokenNames);
                worktrees = (await worktreesTask).StandardOutputText;
            }

            var stashes = HistoryReader.ParseStashes(output.StashesText);
            using var second = new ReadGroup(cancellationToken);
            var remotesTask = second.Add(token => git.RunCheckedAsync(Location.TopFolder, GitCommands.Remotes, token));
            var statusTask = check is null
                ? second.Add(token => StatusReader.ReadWithFilesAsync(git, Location, token))
                : Task.FromResult(new StatusRead(check.Status, check.WorkingFiles));
            var parsed = ReferenceReader.ParseReferences(output.ReferencesText);
            // HEAD is named after the tips, and the input names every commit once: it changes the input only when no tip is that commit.
            var tips = parsed.Select(reference => reference.TargetHash);
            var input = GitCommands.LogInput(output.Head.Hash is { } head ? tips.Append(head) : tips, includeHead: false);
            var historyTask = second.Add(token => histories.GetAsync(input, output.StashesText, Location.TopFolder, shared => ReadSharedAsync(input, stashes, shared), token));
            await second.WaitAsync();

            var history = await historyTask;
            var references = ReferenceReader.Build(parsed, (await remotesTask).StandardOutputText, output.Head, output.BrokenNames);
            var next = new RepositorySnapshot(++version, history, output.Head.Hash is not null, references);
            Volatile.Write(ref snapshot, next);
            return (next, check ?? MakeCheck(output, worktrees!, await statusTask));
        }
        finally
        {
            refreshing.Release();
        }
    }

    private async Task<SharedHistory> ReadSharedAsync(byte[]? input, IReadOnlyList<StashEntry> stashes, CancellationToken cancellationToken)
    {
        var rows = (await HistoryReader.ReadAsync(git, Location, stashes, input, cancellationToken)).ToArray();
        var layout = GraphLayout.Compute([.. rows.Select(row => new LayoutNode(row.Hash, row.Parents, row.Kind == RowKind.Stash))]);
        return new SharedHistory(rows, layout, stashes);
    }

    /// <summary>
    /// Decision 1: runs one write after the writes that arrived before it in any tab with the same git common folder, one at a time, then runs <see cref="AfterWrite"/> before
    /// the next write starts, so the lists are up to date when a write returns. A write is not cancelled once it has started; the
    /// token only ends the wait in the queue. The refresh runs even when the write failed, because git may have changed something
    /// before it failed.
    /// </summary>
    public async Task<T> WriteAsync<T>(Func<Task<T>> write, CancellationToken cancellationToken = default)
    {
        await queue.WaitAsync(cancellationToken);
        // Raised before the wait on the tab lock, so IsWriting is true while this write waits for a running check.
        Interlocked.Increment(ref writing);
        try
        {
            await tabLock.WaitAsync(CancellationToken.None);
            try
            {
                try
                {
                    return await write();
                }
                finally
                {
                    if (AfterWrite is { } refresh)
                    {
                        await refresh();
                    }
                }
            }
            finally
            {
                tabLock.Release();
            }
        }
        finally
        {
            Interlocked.Decrement(ref writing);
            queue.Release();
        }
    }

    /// <summary>Waits until this tab's own write, if any, has finished and holds this tab's lock until the result is disposed. It never takes the shared queue, so a long write in another tab does not hold it. The watcher's check takes it so that it never sees this tab's write half done.</summary>
    public async Task<IDisposable> WaitForWritesAsync(CancellationToken cancellationToken = default)
    {
        await tabLock.WaitAsync(cancellationToken);
        return new Release(tabLock);
    }

    private sealed class Release(SemaphoreSlim gate) : IDisposable
    {
        private int released;

        public void Dispose()
        {
            if (Interlocked.Exchange(ref released, 1) == 0)
            {
                gate.Release();
            }
        }
    }

    /// <summary>
    /// Repairs a broken <c>refs/remotes/&lt;remote&gt;/HEAD</c> of a configured remote, and nothing else: a refusal (<see cref="ArgumentException"/>)
    /// changes nothing. It points at <c>&lt;remote&gt;/main</c>, else <c>&lt;remote&gt;/master</c>, else the ref is removed. No network.
    /// </summary>
    public Task RepairRemoteHeadAsync(string name, CancellationToken cancellationToken = default) =>
        WriteAsync(async () => { await ReferenceRepair.RepairRemoteHeadAsync(git, Location, name); return 0; }, cancellationToken);

    /// <summary>Stages whole files: additions, changes and deletions (decision 3). For a rename give both paths.</summary>
    public Task StageAsync(IReadOnlyList<string> paths, CancellationToken cancellationToken = default) =>
        WriteAsync(async () => { await RepositoryWriter.StageAsync(git, Location, paths); return 0; }, cancellationToken);

    /// <summary>Takes files out of the index, back to <c>HEAD</c>, or out of the index altogether before the first commit.</summary>
    public Task UnstageAsync(IReadOnlyList<string> paths, CancellationToken cancellationToken = default) =>
        WriteAsync(async () => { await RepositoryWriter.UnstageAsync(git, Location, paths); return 0; }, cancellationToken);

    /// <summary>Restores tracked files from the index and deletes untracked files, never a folder. Nothing can bring the changes back.</summary>
    public Task DiscardAsync(IReadOnlyList<string> paths, CancellationToken cancellationToken = default) =>
        WriteAsync(async () => { await RepositoryWriter.DiscardAsync(git, Location, paths); return 0; }, cancellationToken);

    /// <summary>Adds a line for each entry at the end of <c>.gitignore</c> at the top of this checkout, without staging it.</summary>
    public Task IgnoreAsync(IReadOnlyList<IgnoreEntry> entries, CancellationToken cancellationToken = default) =>
        WriteAsync(() => { IgnoreWriter.Add(Location, entries); return Task.FromResult(0); }, cancellationToken);

    /// <summary>
    /// Stages, unstages or discards chosen lines of a text diff (decision 4). <paramref name="hash"/> is <see cref="PatchGuard.Hash"/>
    /// of the diff that the lines were chosen in, and <paramref name="lines"/> are indexes into its kinds.
    /// </summary>
    public Task ApplyLinesAsync(LineAction action, string path, string? oldPath, string hash, IReadOnlyList<int> lines, CancellationToken cancellationToken = default)
    {
        FileDiffReader.ValidatePath(path);
        if (oldPath is not null)
        {
            FileDiffReader.ValidatePath(oldPath);
        }

        return WriteAsync(async () => { await RepositoryWriter.ApplyLinesAsync(git, Location, action, path, oldPath, hash, lines); return 0; }, cancellationToken);
    }

    /// <summary>Commits the index, or amends the last commit (decision 5). Returns the new <c>HEAD</c>.</summary>
    public Task<string> CommitAsync(string message, bool amend, CancellationToken cancellationToken = default) =>
        WriteAsync(() => RepositoryWriter.CommitAsync(git, Location, message, amend), cancellationToken);

    /// <summary>Whether a name can be a new branch or tag name, and whether it exists (decision 3 of step 8). A read; it does not wait in the write queue.</summary>
    public Task<RefNameCheck> CheckRefNameAsync(RefKind kind, string name, CancellationToken cancellationToken = default) =>
        RefWriter.CheckNameAsync(git, Location, kind, name, cancellationToken);

    /// <summary>The commits that only this branch holds. Refuses when the branch is no longer at <paramref name="hash"/>.</summary>
    public Task<LostCommits> ReadLostCommitsAsync(string name, string? hash, CancellationToken cancellationToken = default) =>
        RefWriter.ReadLostAsync(git, Location, name, hash, cancellationToken);

    /// <summary>Creates a branch at a commit, and checks it out when asked.</summary>
    public Task CreateBranchAsync(string name, string? hash, bool checkout, CancellationToken cancellationToken = default) =>
        WriteAsync(async () => { await RefWriter.CreateBranchAsync(git, Location, name, hash, checkout); return 0; }, cancellationToken);

    /// <summary>Checks out a local branch, only if it is still at <paramref name="hash"/>. Never forces.</summary>
    public Task CheckoutBranchAsync(string name, string? hash, CancellationToken cancellationToken = default) =>
        WriteAsync(async () => { await RefWriter.CheckoutBranchAsync(git, Location, name, hash); return 0; }, cancellationToken);

    /// <summary>Checks out a remote branch (<c>origin/feature</c>) through the local branch that tracks it, creating that branch when it does not exist.</summary>
    public Task CheckoutRemoteBranchAsync(string name, string? hash, CancellationToken cancellationToken = default) =>
        WriteAsync(async () => { await RefWriter.CheckoutRemoteBranchAsync(git, Location, name, hash); return 0; }, cancellationToken);

    public Task RenameBranchAsync(string name, string? hash, string newName, CancellationToken cancellationToken = default) =>
        WriteAsync(async () => { await RefWriter.RenameBranchAsync(git, Location, name, hash, newName); return 0; }, cancellationToken);

    /// <summary>Deletes a local branch. Without <paramref name="force"/>, a branch with commits that nothing else holds is refused.</summary>
    public Task DeleteBranchAsync(string name, string? hash, bool force, CancellationToken cancellationToken = default) =>
        WriteAsync(async () => { await RefWriter.DeleteBranchAsync(git, Location, name, hash, force); return 0; }, cancellationToken);

    /// <summary>Creates a lightweight tag, or an annotated one when there is a message.</summary>
    public Task CreateTagAsync(string name, string? hash, string? message, CancellationToken cancellationToken = default) =>
        WriteAsync(async () => { await RefWriter.CreateTagAsync(git, Location, name, hash, message); return 0; }, cancellationToken);

    public Task DeleteTagAsync(string name, string? hash, CancellationToken cancellationToken = default) =>
        WriteAsync(async () => { await RefWriter.DeleteTagAsync(git, Location, name, hash); return 0; }, cancellationToken);

    /// <summary>Stashes all uncommitted changes, untracked files included, with an optional message.</summary>
    public Task StashAsync(string? message, CancellationToken cancellationToken = default) =>
        WriteAsync(async () => { await RefWriter.StashAsync(git, Location, message); return 0; }, cancellationToken);

    /// <summary>Pops, applies or drops <c>stash@{index}</c> (<paramref name="action"/> is <c>pop</c>, <c>apply</c> or <c>drop</c>), only when it still has <paramref name="hash"/>.</summary>
    public Task StashActionAsync(string action, int index, string? hash, CancellationToken cancellationToken = default)
    {
        if (action is not ("pop" or "apply" or "drop"))
        {
            throw new ArgumentException("Unknown stash action.", nameof(action));
        }

        return WriteAsync(async () => { await RefWriter.StashActionAsync(git, Location, action, index, hash); return 0; }, cancellationToken);
    }

    /// <summary>Reads what a piece of network work means now and refuses it (<see cref="WriteRefusedException"/>) when it cannot run. A read.</summary>
    public async Task CheckSyncAsync(SyncRequest request, CancellationToken cancellationToken = default) =>
        await SyncRunner.PlanAsync(git, Location, request, cancellationToken);

    /// <summary>
    /// Runs network work (decision 1 of step 8) and holds the repository's write queue from its start to its end, so every other
    /// write of the repository waits. The token ends the wait in the queue and, once git runs, git and everything it started;
    /// then <see cref="OperationCanceledException"/> follows. The tab's own check runs before this returns, with the queue still held.
    /// </summary>
    public Task<SyncOutcome> SyncAsync(SyncRequest request, Action<SyncProgressInfo>? progress, CancellationToken cancellationToken) =>
        WriteAsync(() => SyncRunner.RunAsync(git, Location, request, progress, BeforeBranchMove, cancellationToken), cancellationToken);

    /// <summary>What the drop menu may offer for two branches (decision 2 of step 10). A read; it does not wait in the write queue.</summary>
    public Task<IntegrationOptions> ReadIntegrationAsync(string source, string target, CancellationToken cancellationToken = default) =>
        IntegrationRunner.ReadOptionsAsync(git, Location, source, target, cancellationToken);

    /// <summary>
    /// Fast-forwards, merges or rebases (decision 3 of step 10). A merge or rebase checks out the branch that changes when it is not checked out; a fast-forward does not. A
    /// merge or rebase that stops on conflicts is a result, not a failure. Refuses when a hash moved or a merge or rebase is in progress.
    /// </summary>
    public Task<IntegrationResult> IntegrateAsync(IntegrationRequest request, CancellationToken cancellationToken = default) =>
        WriteAsync(() => IntegrationRunner.RunAsync(git, Location, request), cancellationToken);

    /// <summary>The paths that are conflicted now, from the index. A read.</summary>
    public Task<IReadOnlyList<string>> ReadConflictedAsync(CancellationToken cancellationToken = default) =>
        OperationReader.ReadConflictedAsync(git, Location, cancellationToken);

    /// <summary>The merge or rebase in progress in this worktree, with its conflicted count, or null (decision 4 of step 10). A read.</summary>
    public Task<OperationState?> ReadOperationAsync(CancellationToken cancellationToken = default) =>
        OperationReader.ReadAsync(git, Location, cancellationToken);

    /// <summary>Finishes a merge with git's prepared message, or continues a rebase; never opens an editor. Refused while files are conflicted.</summary>
    public Task<IntegrationResult> ContinueOperationAsync(CancellationToken cancellationToken = default) =>
        WriteAsync(() => IntegrationRunner.ContinueAsync(git, Location), cancellationToken);

    /// <summary>Returns the branch to where it was before the merge or rebase.</summary>
    public Task AbortOperationAsync(CancellationToken cancellationToken = default) =>
        WriteAsync(async () => { await IntegrationRunner.AbortAsync(git, Location); return 0; }, cancellationToken);

    /// <summary>Stages a conflicted file. Refuses with <see cref="WriteRefusedException.Markers"/> set while it holds conflict markers, unless <paramref name="force"/>.</summary>
    public Task MarkResolvedAsync(string path, bool force, CancellationToken cancellationToken = default) =>
        WriteAsync(async () => { await IntegrationRunner.ResolveAsync(git, Location, path, force); return 0; }, cancellationToken);

    /// <summary>What a commit would meet now: an unfinished merge, rebase, cherry-pick or revert, the last message and the message git prepared.</summary>
    public Task<CommitState> ReadCommitStateAsync(CancellationToken cancellationToken = default) =>
        RepositoryWriter.ReadCommitStateAsync(git, Location, cancellationToken);

    /// <summary>The remote-tracking branches that already contain <c>HEAD</c>.</summary>
    public Task<IReadOnlyList<string>> ReadPushedAsync(CancellationToken cancellationToken = default) =>
        RepositoryWriter.ReadPushedAsync(git, Location, cancellationToken);

    /// <summary>The input of a commit message draft: the prompt, the staged diff within its budget, and the recent subjects. A read; it does not wait in the write queue.</summary>
    public Task<DraftInput> ReadDraftInputAsync(DraftInputRequest request, CancellationToken cancellationToken = default) =>
        Reading(token => DraftInputBuilder.BuildAsync(git, Location, request, cancellationToken: token), cancellationToken);

    /// <summary>The input of a stash message draft: the working tree against HEAD and the untracked files, within the same budget. A read.</summary>
    public Task<DraftInput> ReadStashDraftInputAsync(CancellationToken cancellationToken = default) =>
        Reading(token => DraftInputBuilder.BuildStashAsync(git, Location, cancellationToken: token), cancellationToken);

    public Task<IReadOnlyList<WorktreeEntry>> ReadWorktreesAsync(CancellationToken cancellationToken = default) =>
        WorktreeReader.ReadAsync(git, Location, cancellationToken);

    public Task<StatusCounts> ReadStatusAsync(CancellationToken cancellationToken = default) =>
        Reading(token => StatusReader.ReadAsync(git, Location, token), cancellationToken);

    /// <summary>The number of changed files of one worktree of this repository, without git's optional locks. A read.</summary>
    public Task<int> ReadChangedFilesAsync(string worktree, CancellationToken cancellationToken = default) =>
        FolderReads.RunAsync(worktree, async token => (await StatusReader.ReadAsync(git, Location with { TopFolder = worktree }, token)).Total, cancellationToken);

    public Task<CommitSummary> ReadSummaryAsync(string hash, CancellationToken cancellationToken = default) =>
        CommitSummaryReader.ReadAsync(git, Location, hash, cancellationToken);

    /// <summary>The files that a change target changed (decision 2 of the diff change). Reading never changes the repository.</summary>
    public Task<ChangeList> ReadChangesAsync(ChangeTarget target, CancellationToken cancellationToken = default) =>
        Reading(token => ChangeReader.ReadAsync(git, Location, target, token), cancellationToken);

    /// <summary>One file's diff with the whole file as context (decisions 3 and 4 of the diff change).</summary>
    public Task<FileDiff> ReadFileDiffAsync(ChangeTarget target, string path, string? oldPath = null, bool ignoreWhitespace = false, bool force = false, CancellationToken cancellationToken = default) =>
        Reading(token => FileDiffReader.ReadAsync(git, Location, target, path, oldPath, ignoreWhitespace, force, token), cancellationToken);

    /// <summary>The entries of one folder of the version that a target shows, one level (decision 2 of browsing unchanged files).</summary>
    public Task<IReadOnlyList<FolderEntry>> ListFolderAsync(ChangeTarget target, string? folder, CancellationToken cancellationToken = default) =>
        Reading(token => VersionFiles.ListFolderAsync(git, Location, target, folder, token), cancellationToken);

    /// <inheritdoc cref="LinkFiles.ListAsync"/>
    public Task<IReadOnlyList<FolderEntry>> ListBehindLinkAsync(string link, string? folder, CancellationToken cancellationToken = default) =>
        Reading(token => LinkFiles.ListAsync(git, Location, link, folder, token), cancellationToken);

    /// <inheritdoc cref="LinkFiles.ReadAsync"/>
    public Task<FileDiff> ReadBehindLinkAsync(string link, string? path, bool force = false, CancellationToken cancellationToken = default) =>
        Reading(token => LinkFiles.ReadAsync(git, Location, link, path, force, token), cancellationToken);

    /// <summary>The overview of the OpenSpec folder of this checkout at a place (null is the default), or null when there is none.</summary>
    public Task<OpenSpecOverview?> ReadOpenSpecAsync(string? place, CancellationToken cancellationToken = default) =>
        Reading(async token =>
        {
            // Before git, so that a checkout without the folder costs no git process.
            if (OpenSpecFiles.Find(Location.TopFolder, place) is null)
            {
                return null;
            }

            var head = await ReferenceReader.ReadHeadAsync(git, Location, token);
            return OpenSpecFiles.Overview(Location.TopFolder, place, head.Branch, token);
        }, cancellationToken);

    /// <inheritdoc cref="OpenSpecFiles.List"/>
    public Task<IReadOnlyList<OpenSpecEntry>> ListOpenSpecAsync(string? place, string? folder, CancellationToken cancellationToken = default) =>
        Reading(token => Task.Run(() => OpenSpecFiles.List(Location.TopFolder, place, folder, token), token), cancellationToken);

    /// <inheritdoc cref="OpenSpecFiles.ReadAsync"/>
    public Task<FileDiff> ReadOpenSpecFileAsync(string? place, string path, bool force = false, CancellationToken cancellationToken = default) =>
        Reading(token => OpenSpecFiles.ReadAsync(Location.TopFolder, place, path, force, token), cancellationToken);

    /// <summary>One file of the version that a target shows, read without a diff (decision 3 of browsing unchanged files).</summary>
    public Task<FileDiff> ReadVersionFileAsync(ChangeTarget target, string path, bool force = false, CancellationToken cancellationToken = default) =>
        Reading(token => VersionFiles.ReadAsync(git, Location, target, path, force, token), cancellationToken);

    /// <summary>
    /// Runs the cheap checks, all at once. Compare with the previous result to decide what to read again. A failing command fails
    /// the whole check with git's message.
    /// </summary>
    public Task<RepositoryCheck> CheckAsync(CancellationToken cancellationToken = default) => Reading(CheckNowAsync, cancellationToken);

    private async Task<RepositoryCheck> CheckNowAsync(CancellationToken cancellationToken)
    {
        using var group = new ReadGroup(cancellationToken);
        var references = group.Add(token => ReferenceStore.ReadAsync(git, Location, token));
        var head = group.Add(token => ReferenceReader.ReadHeadAsync(git, Location, token));
        var stashes = group.Add(token => git.RunCheckedAsync(Location.TopFolder, GitCommands.Stashes, token));
        var worktrees = group.Add(token => git.RunCheckedAsync(Location.TopFolder, GitCommands.Worktrees, token));
        var status = group.Add(token => StatusReader.ReadWithFilesAsync(git, Location, token));
        await group.WaitAsync();
        return MakeCheck(
            new CheckedOutput((await references).Text, await head, (await stashes).StandardOutputText, (await references).BrokenNames),
            (await worktrees).StandardOutputText,
            await status);
    }

    /// <summary>The last operation key that could be read; a failed read keeps it, so the bar does not blink while git writes its files.</summary>
    private string lastOperationKey = string.Empty;

    private RepositoryCheck MakeCheck(CheckedOutput output, string worktrees, StatusRead status)
    {
        var key = OperationReader.Key(Location, status.Counts.Conflicted);
        if (key is null)
        {
            key = lastOperationKey;
        }
        else
        {
            lastOperationKey = key;
        }

        return new(output.ReferencesText + "\n" + output.Head.Branch + "\n" + output.Head.Hash + "\n" + string.Join('\n', output.BrokenNames), output.StashesText, worktrees, status.Counts, status.Files, key)
        {
            Head = output.Head,
            Output = output,
        };
    }

    /// <summary>
    /// Decision 8: the full message through git, author name, author email and a hash prefix of at least four characters
    /// in memory. Stash rows match on their message. Cancelling ends the git process.
    /// </summary>
    public async Task<SearchResult> SearchAsync(string text, CancellationToken cancellationToken = default)
    {
        var current = Snapshot ?? throw new InvalidOperationException("The repository has not been read yet.");
        text = text.Trim();
        if (text.Length == 0)
        {
            return new SearchResult(current.Version, []);
        }

        var matches = new SortedSet<int>();
        var rows = current.Rows;
        var prefix = text.Length >= MinimumHashPrefix && text.All(char.IsAsciiHexDigit) ? text.ToLowerInvariant() : null;
        for (var i = 0; i < rows.Count; i++)
        {
            var row = rows[i];
            if (row.Kind == RowKind.Stash
                    ? row.Subject.Contains(text, StringComparison.OrdinalIgnoreCase)
                    : row.AuthorName.Contains(text, StringComparison.OrdinalIgnoreCase) || row.AuthorEmail.Contains(text, StringComparison.OrdinalIgnoreCase))
            {
                matches.Add(i);
            }
            else if (prefix is not null && row.Hash.StartsWith(prefix, StringComparison.Ordinal))
            {
                matches.Add(i);
            }
        }

        // The same refs as the history, from the snapshot's list, so a broken ref cannot stop the search.
        if (GitCommands.LogInput(current.References.Tips, current.IncludesHead) is { } input)
        {
            var result = await git.RunReadWithInputAsync(Location.TopFolder, GitCommands.MessageSearch(text), input, cancellationToken);
            if (result.ExitCode != 0)
            {
                throw new GitException(result.StandardErrorText.Trim(), result.ExitCode, "log");
            }

            foreach (var hash in result.StandardOutputText.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            {
                if (current.IndexOf(hash) is { } index)
                {
                    matches.Add(index);
                }
            }
        }

        return new SearchResult(current.Version, [.. matches]);
    }
}
