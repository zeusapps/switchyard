using Microsoft.Extensions.Logging;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Server.Repositories;

public enum TabState
{
    /// <summary>The repository was identified and can be read.</summary>
    Ready,

    /// <summary>The folder does not exist (any more).</summary>
    Missing,

    /// <summary>Git refused to open it. <see cref="RepositoryTab.Message"/> is git's own message.</summary>
    Error,

    /// <summary>A linked worktree that was removed: its folder, or the folder's <c>.git</c> file, is gone.</summary>
    Removed,
}

/// <summary>What is left of a removed worktree: files in its folder, and a main worktree that can be opened.</summary>
internal sealed record RemovedWorktree(bool FilesLeft, bool CanOpenMain);

/// <summary>The parts of a tab that a change notice says have to be read again.</summary>
public static class ChangeParts
{
    /// <summary>The history snapshot was read again; its version is new.</summary>
    public const string Graph = "graph";

    /// <summary>Branches, remotes, tags, stashes or worktrees changed.</summary>
    public const string Sidebar = "sidebar";

    /// <summary>The counts of uncommitted changes changed.</summary>
    public const string Status = "status";

    /// <summary>A merge or rebase began, ended or moved on (a new step, another count of conflicted files), whoever started it.</summary>
    public const string Operation = "operation";

    /// <summary>A file event touched the OpenSpec folder of the checkout, also one that git does not report.</summary>
    public const string OpenSpec = "openspec";
}

/// <summary>What a change notice says besides its parts. <c>OwnWrite</c> is true when the app's own write caused it, so the interface does not announce it as a change from outside.</summary>
internal sealed record RepositoryChangeSummary(bool HistoryChanged, int? ChangedFiles, bool OwnWrite = false);

/// <summary>One open repository: its state, its snapshot and its watcher (decisions 1, 3 and 6).</summary>
internal sealed class RepositoryTab : IDisposable
{
    public const string RemovedMessage = "The worktree was removed.";

    private static readonly TimeSpan Quiet = TimeSpan.FromMilliseconds(300);
    private static readonly TimeSpan Longest = TimeSpan.FromSeconds(2);

    private readonly Func<RepositoryTab, IReadOnlyList<string>, RepositoryChangeSummary, Task> publish;
    private readonly ILogger log;
    private readonly SemaphoreSlim loading = new(1, 1);
    private readonly CancellationTokenSource stopped = new();
    private readonly Lock gate = new();
    private Task tail = Task.CompletedTask;
    private Task<IReadOnlyList<string>>? waiting;
    private IChangeSource? source;
    private Debouncer? debouncer;
    private OpenSpecWatch? openSpec;
    private RepositoryCheck? baseline;
    private volatile bool removing;

    public RepositoryTab(string path, Func<RepositoryTab, IReadOnlyList<string>, RepositoryChangeSummary, Task> publish, Func<Task> tabsChanged, ILogger log)
    {
        Path = path;
        this.publish = publish;
        TabsChanged = tabsChanged;
        this.log = log;
    }

    /// <summary>Valid until the app ends. Every repository endpoint takes it.</summary>
    public string Id { get; } = Guid.NewGuid().ToString("N");

    /// <summary>The top folder, or the remembered folder while the tab is missing or in error.</summary>
    public string Path { get; private set; }

    public TabState State { get; private set; }

    public string? Message { get; private set; }

    /// <summary>Git's message from the last failed refresh. The tab keeps its last good snapshot meanwhile.</summary>
    public string? RefreshError { get; private set; }

    public OpenRepository? Repository { get; private set; }

    /// <summary>The repository that the tab belongs to, kept while the tab cannot be read. Null while it is unknown.</summary>
    public TabRepository? Home { get; private set; }

    public TabPlace Place => new(Path, Home);

    /// <summary>Set while <see cref="State"/> is <see cref="TabState.Removed"/>.</summary>
    public RemovedWorktree? Removed { get; private set; }

    /// <summary>The number of files with uncommitted changes, or null while it is unknown.</summary>
    public int? ChangedFiles { get; private set; }

    /// <summary>How many times the settled changes were checked. For tests.</summary>
    public int ChecksRun { get; private set; }

    private Func<Task> TabsChanged { get; }

    internal Func<RepositoryLocation, IChangeSource> ChangeSources { get; set; } = location => new FileSystemChangeSource(location);

    internal TimeProvider Time { get; set; } = TimeProvider.System;

    /// <summary>The stored place of the OpenSpec folder of a repository, or null for the default place.</summary>
    internal Func<RepositoryLocation, string?> OpenSpecPlaceSetting { get; set; } = _ => null;

    /// <summary>Watches one folder outside the checkout: the target of a linked OpenSpec folder.</summary>
    internal Func<string, IChangeSource> FolderSources { get; set; } = folder => new FileSystemChangeSource([folder]);

    /// <summary>
    /// Watches the OpenSpec folder that holds now. Called when the tab starts watching and before each read of its overview, which
    /// follows a change of the setting, of the place and of a link.
    /// </summary>
    public void FollowOpenSpec()
    {
        if (Repository is { } repository)
        {
            openSpec?.Follow(repository.Location, OpenSpecPlaceSetting(repository.Location));
        }
    }

    public void MarkReady(OpenRepository repository, TabRepository? home = null)
    {
        StopWatching();
        Home = home;
        Removed = null;
        ChangedFiles = null;
        repository.AfterWrite = () => CheckCoreAsync(ownWrite: true);
        Repository = repository;
        Path = repository.Location.TopFolder;
        State = TabState.Ready;
        Message = null;
        RefreshError = null;
        baseline = null;
        StartWatching(repository.Location);
    }

    /// <summary>The remembered repository of a tab that is not ready.</summary>
    public void Remember(TabRepository? home) => Home = home;

    public void MarkMissing(string message)
    {
        StopWatching();
        Repository = null;
        ChangedFiles = null;
        State = TabState.Missing;
        Message = message;
        RefreshError = null;
    }

    public void MarkError(string message)
    {
        StopWatching();
        Repository = null;
        ChangedFiles = null;
        State = TabState.Error;
        Message = message;
        RefreshError = null;
    }

    /// <summary>
    /// Turns the tab into the removed state when its linked worktree was removed, and says whether it was. The tab list is pushed
    /// when the state or what is left of the worktree changed.
    /// </summary>
    public async Task<bool> EndIfRemovedAsync()
    {
        // The app's own removal closes the tab itself. The flag is read after the folder, and it is set before the folder is touched.
        if (Home is not { } home || !Place.IsLinked || !WorktreeReader.IsRemoved(Path) || removing)
        {
            return false;
        }

        var left = new RemovedWorktree(HasFiles(Path), WorktreeReader.HasGitEntry(home.MainWorktree));
        if (State != TabState.Removed || Removed != left)
        {
            StopWatching();
            Repository = null;
            ChangedFiles = null;
            RefreshError = null;
            Removed = left;
            Message = RemovedMessage;
            State = TabState.Removed;
            await TabsChanged();
        }

        return true;
    }

    private static bool HasFiles(string folder)
    {
        try
        {
            return Directory.Exists(folder) && Directory.EnumerateFileSystemEntries(folder).Any();
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            // A folder that cannot be listed is still there.
            return Directory.Exists(folder);
        }
    }

    /// <summary>True while the app removes this tab's worktree: the tab watches nothing and reads nothing.</summary>
    public bool IsBeingRemoved => removing;

    /// <summary>Ends the watching and waits for the checks that are queued, so that the worktree can be removed.</summary>
    public async Task PauseForRemovalAsync()
    {
        removing = true;
        StopWatching();
        await WhenIdleAsync();
    }

    /// <summary>The worktree stays: the tab watches it again and looks at what happened meanwhile.</summary>
    public void ResumeAfterRemoval()
    {
        // A removal that ended before it paused this tab left the watching as it was.
        if (!removing)
        {
            return;
        }

        removing = false;
        if (Repository is { } repository && !stopped.IsCancellationRequested)
        {
            StartWatching(repository.Location);
            _ = EnqueueAsync();
        }
    }

    /// <summary>Brings the lists up to date after a write of the app that another part of it made. The caller holds this tab's lock.</summary>
    internal Task CheckAfterOwnWriteAsync() => CheckCoreAsync(ownWrite: true);

    /// <summary>Stores the number of changed files and says whether it is another one.</summary>
    private bool Count(StatusCounts status)
    {
        if (ChangedFiles == status.Total)
        {
            return false;
        }

        ChangedFiles = status.Total;
        return true;
    }

    /// <summary>The snapshot, read on first use. A cancelled request leaves nothing half done.</summary>
    public async Task<RepositorySnapshot> GetSnapshotAsync(CancellationToken cancellationToken)
    {
        var repository = Repository ?? throw new InvalidOperationException("The repository is not open.");
        if (repository.Snapshot is { } existing)
        {
            return existing;
        }

        RepositorySnapshot snapshot;
        var counted = false;
        await loading.WaitAsync(cancellationToken);
        try
        {
            if (repository.Snapshot is { } loaded)
            {
                return loaded;
            }

            // References and stashes are read before the log starts, so a change that happens while the history is read shows up as a difference later.
            (snapshot, var first) = await repository.ReadAsync(null, cancellationToken);
            baseline = first;
            if (Repository == repository)
            {
                counted = Count(first.Status);
            }

            // A check that ran during the read had no baseline and adopted its own result, which the line above replaced with the older one.
            // Checking once more compares against the read's baseline, so what changed meanwhile is reported. Nothing is sent when nothing did.
            // Queued before the lock is released, so a request that shared this read finds the check queued.
            _ = EnqueueAsync();
        }
        finally
        {
            loading.Release();
        }

        if (counted)
        {
            await TabsChanged();
        }

        return snapshot;
    }

    /// <summary>The first read of the history when no request asked for it. Closing the tab ends it.</summary>
    internal async Task ReadUnlessClosedAsync(CancellationToken cancellationToken)
    {
        using var either = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken, stopped.Token);
        await GetSnapshotAsync(either.Token);
    }

    private void StartWatching(RepositoryLocation location)
    {
        debouncer = new Debouncer(Time, Quiet, Longest, () => _ = EnqueueAsync());
        var watch = new OpenSpecWatch(FolderSources, () => debouncer?.Notify());
        openSpec = watch;
        source = ChangeSources(location);
        source.Changed += path =>
        {
            if (path is null || ChangeFilter.IsRelevant(location, path))
            {
                watch.Saw(path);
                debouncer?.Notify();
            }
        };
        watch.Follow(location, OpenSpecPlaceSetting(location));
    }

    private void StopWatching()
    {
        source?.Dispose();
        openSpec?.Dispose();
        debouncer?.Dispose();
        source = null;
        openSpec = null;
        debouncer = null;
    }

    /// <summary>Waits until every check that was queued so far has finished. For tests.</summary>
    public Task WhenIdleAsync()
    {
        lock (gate)
        {
            return tail;
        }
    }

    /// <summary>
    /// True while a write of this tab runs. A request that only asks to look again (the window returning to the foreground) answers
    /// with nothing instead of waiting: the write's own check follows it.
    /// </summary>
    public bool IsWriting => Repository?.IsWriting == true;

    /// <summary>
    /// Checks the repository now, after the queued checks, and returns the parts that changed. At most one check waits per tab: a
    /// request that finds one that has not started yet shares it, because it will look at the repository after this request.
    /// </summary>
    public Task<IReadOnlyList<string>> EnqueueAsync()
    {
        lock (gate)
        {
            if (waiting is { } pending)
            {
                return pending;
            }

            var next = tail.ContinueWith(_ => CheckAsync(), CancellationToken.None, TaskContinuationOptions.None, TaskScheduler.Default).Unwrap();
            tail = next;
            waiting = next;
            return next;
        }
    }

    /// <summary>The check that was waiting has the tab's lock (or ended without it): the next request queues a new one.</summary>
    private void CheckStarted()
    {
        lock (gate)
        {
            waiting = null;
        }
    }

    /// <summary>A check that the watcher or a first read asked for. It waits for a running write (decision 1), so it never sees one half done.</summary>
    private async Task<IReadOnlyList<string>> CheckAsync()
    {
        var started = false;
        try
        {
            if (Repository is not { } repository || stopped.IsCancellationRequested)
            {
                return [];
            }

            using var queue = await repository.WaitForWritesAsync(stopped.Token);
            started = true;
            CheckStarted();
            return await CheckCoreAsync(ownWrite: false);
        }
        catch (OperationCanceledException) when (stopped.IsCancellationRequested)
        {
            return [];
        }
        finally
        {
            if (!started)
            {
                CheckStarted();
            }
        }
    }

    /// <summary>The check itself. After a write it runs inside the write queue with <paramref name="ownWrite"/> set, and what it publishes says so.</summary>
    private async Task<IReadOnlyList<string>> CheckCoreAsync(bool ownWrite)
    {
        if (Repository is not { } repository || stopped.IsCancellationRequested || removing)
        {
            return [];
        }

        ChecksRun++;
        // The folder is looked at first: one that goes between the two looks is then found removed by the next check or below, and
        // not left as a missing folder.
        var exists = Directory.Exists(repository.Location.TopFolder);
        if (await EndIfRemovedAsync())
        {
            return [];
        }

        if (!exists)
        {
            MarkMissing("The folder no longer exists.");
            await TabsChanged();
            return [];
        }

        try
        {
            var check = await repository.CheckAsync(stopped.Token);
            // Removed while git ran: what it read may come from a repository above the folder.
            if (await EndIfRemovedAsync())
            {
                return [];
            }

            var counted = Count(check.Status);
            if (baseline is null)
            {
                // Nothing has been shown yet, so there is nothing to bring up to date but the tab's mark.
                baseline = check;
                if (counted)
                {
                    await TabsChanged();
                }

                return [];
            }

            var graph = check.References != baseline.References || check.Stashes != baseline.Stashes;
            var headMoved = check.Head != baseline.Head;
            var statusChanged = check.StatusDiffers(baseline);
            var historyChanged = false;
            var parts = new List<string>();
            if (graph && repository.Snapshot is { } past)
            {
                var next = await repository.RefreshAsync(check, stopped.Token);
                historyChanged = next.HistoryDiffers(past);
                parts.Add(ChangeParts.Graph);
            }

            if (graph || check.Worktrees != baseline.Worktrees)
            {
                parts.Add(ChangeParts.Sidebar);
            }

            if (headMoved || statusChanged || ownWrite)
            {
                parts.Add(ChangeParts.Status);
            }

            // A check that overlaps the start of an operation can pair the older status with the newer state files, so its key is the key
            // after the conflict is resolved, while the page read another count in between. During an operation, a change of the status or
            // of HEAD therefore sends the part too.
            if (check.Operation != baseline.Operation || (check.Operation.Length > 0 && (headMoved || statusChanged)))
            {
                parts.Add(ChangeParts.Operation);
            }

            if (openSpec?.Take() == true)
            {
                parts.Add(ChangeParts.OpenSpec);
            }

            baseline = check;
            var recovered = RefreshError is not null;
            RefreshError = null;
            if (parts.Count > 0)
            {
                var counts = check.Status;
                await publish(this, parts, new(historyChanged, statusChanged ? counts.Modified + counts.Added + counts.Deleted : null, ownWrite));
            }

            if (recovered || counted)
            {
                await TabsChanged();
            }

            return parts;
        }
        catch (Exception e) when (e is GitException or System.ComponentModel.Win32Exception or IOException)
        {
            // A removal that started meanwhile ended this check; that is no failure to show.
            if (await EndIfRemovedAsync() || removing)
            {
                return [];
            }

            // The last good snapshot stays. The baseline stays too, so the next change tries again.
            if (e is GitException failure)
            {
                GitFailureLog.Read(log, Id, failure);
            }
            else
            {
                GitFailureLog.Unreachable(log, Id, e);
            }

            RefreshError = e.Message;
            await TabsChanged();
            return [];
        }
        catch (OperationCanceledException) when (stopped.IsCancellationRequested)
        {
            return [];
        }
    }

    public void Dispose()
    {
        stopped.Cancel();
        StopWatching();
    }
}
