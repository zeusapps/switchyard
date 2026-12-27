using System.Collections.Concurrent;
using System.Runtime.CompilerServices;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Time.Testing;
using ZeusApps.Git.Processes;
using ZeusApps.Git.Repositories;
using ZeusApps.Git.Server.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>The one history of the tabs of a repository, with real git in a main and a linked worktree.</summary>
public sealed class SharedHistoryTests
{
    /// <summary>Records the git commands, counts the reads of a history (the git log that orders by date), and can hold or fail the next one.</summary>
    private sealed class LogRunner : ProcessRunner
    {
        private Func<CancellationToken, Task<ProcessResult?>>? next;
        private int reads;

        public int Reads => Volatile.Read(ref reads);

        /// <summary>The first word or two of each command, in the order in which they were started.</summary>
        public ConcurrentQueue<string> Commands { get; } = new();

        /// <summary>The next read waits until the returned source is completed, or its token is cancelled. The task says that it waits.</summary>
        public (Task Held, TaskCompletionSource Release) HoldNext()
        {
            var held = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            var release = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            next = async token =>
            {
                held.SetResult();
                await release.Task.WaitAsync(token);
                return null;
            };
            return (held.Task, release);
        }

        public void FailNext() => next = _ => Task.FromResult<ProcessResult?>(new ProcessResult(128, [], "fatal: made to fail"u8.ToArray()));

        public override async Task<ProcessResult> RunStreamingAsync(ProcessRequest request, Func<Stream, Task> consumeOutput, CancellationToken cancellationToken = default)
        {
            Commands.Enqueue(string.Join(' ', request.Arguments.Take(2)));
            if (request.Arguments.Contains("--date-order"))
            {
                Interlocked.Increment(ref reads);
                if (Interlocked.Exchange(ref next, null) is { } instead && await instead(cancellationToken) is { } result)
                {
                    return result;
                }
            }

            return await base.RunStreamingAsync(request, consumeOutput, cancellationToken);
        }
    }

    /// <summary>A repository with one commit on <c>main</c> and a linked worktree on the branch <c>side</c>.</summary>
    private sealed class Worktrees : IDisposable
    {
        private readonly List<RepositoryTab> tabs = [];

        public Worktrees()
        {
            Repo.Commit("one");
            Linked = Repo.Sibling("linked");
            Repo.Run("worktree", "add", "-q", "-b", "side", Linked);
        }

        public GitTestRepo Repo { get; } = new();

        public string Linked { get; }

        public LogRunner Runner { get; } = new();

        public async Task<OpenRepository> OpenAsync(string folder)
        {
            var client = new GitClient(Repo.Client.GitPath, Runner, Repo.BaseEnvironment());
            var (open, result) = await OpenRepository.OpenAsync(client, folder);
            Assert.True(result.Opened, result.Message);
            return open!;
        }

        public async Task<RepositoryTab> OpenTabAsync(string folder)
        {
            var tab = new RepositoryTab(folder, (_, _, _) => Task.CompletedTask, () => Task.CompletedTask, NullLogger.Instance)
            {
                ChangeSources = _ => new FakeChangeSource(),
                Time = new FakeTimeProvider(),
            };
            tab.MarkReady(await OpenAsync(folder));
            tabs.Add(tab);
            await tab.GetSnapshotAsync(CancellationToken.None);
            await tab.WhenIdleAsync();
            return tab;
        }

        public string CommitIn(string folder, string file)
        {
            File.WriteAllText(Path.Combine(folder, file), file);
            Repo.RunIn(folder, "add", "--", file);
            Repo.RunIn(folder, "commit", "-q", "-m", file);
            return Repo.RunIn(folder, "rev-parse", "HEAD");
        }

        public void Dispose()
        {
            foreach (var tab in tabs)
            {
                tab.Dispose();
            }

            Repo.Dispose();
        }
    }

    private static RepositorySnapshot Shown(RepositoryTab tab) => tab.Repository!.Snapshot!;

    [Fact]
    public async Task A_second_tab_opens_without_a_read()
    {
        using var worktrees = new Worktrees();
        var main = await worktrees.OpenTabAsync(worktrees.Repo.Path);

        var linked = await worktrees.OpenTabAsync(worktrees.Linked);

        Assert.Equal(1, worktrees.Runner.Reads);
        Assert.Same(Shown(main).History, Shown(linked).History);
    }

    [Fact]
    public async Task A_commit_in_one_worktree_is_read_once_and_shows_in_both_tabs()
    {
        using var worktrees = new Worktrees();
        var main = await worktrees.OpenTabAsync(worktrees.Repo.Path);
        var linked = await worktrees.OpenTabAsync(worktrees.Linked);
        var (mainVersion, linkedVersion) = (Shown(main).Version, Shown(linked).Version);
        var commit = worktrees.CommitIn(worktrees.Linked, "new.txt");

        await Task.WhenAll(main.EnqueueAsync(), linked.EnqueueAsync());

        Assert.Equal(2, worktrees.Runner.Reads);
        Assert.Same(Shown(main).History, Shown(linked).History);
        Assert.NotNull(Shown(main).IndexOf(commit));
        Assert.True(Shown(main).Version > mainVersion);
        Assert.True(Shown(linked).Version > linkedVersion);
    }

    [Fact]
    public async Task Each_tab_keeps_its_own_checked_out_branch_and_uncommitted_changes()
    {
        using var worktrees = new Worktrees();
        var side = worktrees.CommitIn(worktrees.Linked, "side.txt");
        File.WriteAllText(Path.Combine(worktrees.Linked, "untracked.txt"), "x");

        var main = await worktrees.OpenTabAsync(worktrees.Repo.Path);
        var linked = await worktrees.OpenTabAsync(worktrees.Linked);

        Assert.Same(Shown(main).History, Shown(linked).History);
        Assert.Equal(("main", "main"), (Shown(main).References.Head.Branch, Shown(main).References.References.Single(r => r.IsHead).Name));
        Assert.Equal(("side", "side"), (Shown(linked).References.Head.Branch, Shown(linked).References.References.Single(r => r.IsHead).Name));
        Assert.Equal(Shown(linked).IndexOf(side), Shown(linked).HeadRow);
        Assert.NotEqual(Shown(main).HeadRow, Shown(linked).HeadRow);
        Assert.Equal((0, 1), (main.ChangedFiles, linked.ChangedFiles));
    }

    [Fact]
    public async Task A_detached_commit_shows_only_in_its_own_tab_until_a_branch_reaches_it()
    {
        using var worktrees = new Worktrees();
        worktrees.Repo.RunIn(worktrees.Linked, "switch", "-q", "--detach");
        var loose = worktrees.CommitIn(worktrees.Linked, "loose.txt");
        var main = await worktrees.OpenTabAsync(worktrees.Repo.Path);
        var linked = await worktrees.OpenTabAsync(worktrees.Linked);

        Assert.NotNull(Shown(linked).IndexOf(loose));
        Assert.Equal(Shown(linked).IndexOf(loose), Shown(linked).HeadRow);
        Assert.Null(Shown(main).IndexOf(loose));
        Assert.Equal(2, worktrees.Runner.Reads);

        worktrees.Repo.Run("branch", "kept", loose);
        await Task.WhenAll(main.EnqueueAsync(), linked.EnqueueAsync());

        // The input of both tabs is the same again, so one more read serves both.
        Assert.Equal(3, worktrees.Runner.Reads);
        Assert.Same(Shown(main).History, Shown(linked).History);
        foreach (var tab in new[] { main, linked })
        {
            Assert.NotNull(Shown(tab).IndexOf(loose));
            Assert.Contains(Shown(tab).References.References, reference => reference.Name == "kept" && reference.TargetHash == loose);
        }

        Assert.Null(Shown(linked).References.Head.Branch);
        Assert.Equal("main", Shown(main).References.Head.Branch);
    }

    [Fact]
    public async Task A_read_that_fails_is_not_kept()
    {
        using var worktrees = new Worktrees();
        var main = await worktrees.OpenAsync(worktrees.Repo.Path);
        var linked = await worktrees.OpenAsync(worktrees.Linked);
        worktrees.Runner.FailNext();

        var failure = await Assert.ThrowsAsync<GitException>(() => main.RefreshAsync());
        var snapshot = await linked.RefreshAsync();

        Assert.Contains("made to fail", failure.Message);
        Assert.Single(snapshot.Rows);
        Assert.Equal(2, worktrees.Runner.Reads);
    }

    [Fact]
    public async Task A_cancelled_asker_does_not_end_the_read_that_another_waits_for()
    {
        using var worktrees = new Worktrees();
        var main = await worktrees.OpenAsync(worktrees.Repo.Path);
        var linked = await worktrees.OpenAsync(worktrees.Linked);
        var check = await linked.CheckAsync();
        var (held, release) = worktrees.Runner.HoldNext();
        using var cancel = new CancellationTokenSource();
        var first = main.RefreshAsync(cancel.Token);
        await held;
        // With a check, the refresh has joined the running read when the call returns.
        var second = linked.RefreshAsync(check);

        await cancel.CancelAsync();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => first);
        release.SetResult();

        Assert.Single((await second).Rows);
        Assert.Equal(1, worktrees.Runner.Reads);
    }

    [Fact]
    public async Task A_read_that_nobody_waits_for_ends_and_the_next_asker_reads_again()
    {
        using var worktrees = new Worktrees();
        var main = await worktrees.OpenAsync(worktrees.Repo.Path);
        var (held, _) = worktrees.Runner.HoldNext();
        using var cancel = new CancellationTokenSource();
        var first = main.RefreshAsync(cancel.Token);
        await held;

        await cancel.CancelAsync();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => first);

        Assert.Single((await main.RefreshAsync()).Rows);
        Assert.Equal(2, worktrees.Runner.Reads);
    }

    [Fact]
    public async Task A_removal_of_the_worktree_that_reads_leaves_the_others_to_read_from_their_own_folder()
    {
        using var worktrees = new Worktrees();
        var main = await worktrees.OpenAsync(worktrees.Repo.Path);
        var linked = await worktrees.OpenAsync(worktrees.Linked);
        var check = await main.CheckAsync();
        var (held, _) = worktrees.Runner.HoldNext();
        var first = linked.RefreshAsync();
        await held;
        var second = main.RefreshAsync(check);

        using (await FolderReads.BlockAsync(linked.Location.TopFolder))
        {
            await Assert.ThrowsAsync<FolderBusyException>(() => first);
            Assert.Single((await second).Rows);
        }

        Assert.Equal(2, worktrees.Runner.Reads);
    }

    [Fact]
    public async Task The_start_reads_the_worktree_list_once_for_the_tabs_of_a_repository()
    {
        using var worktrees = new Worktrees();
        var second = worktrees.Repo.Sibling("second");
        var third = worktrees.Repo.Sibling("third");
        worktrees.Repo.Run("worktree", "add", "-q", "-b", "two", second);
        worktrees.Repo.Run("worktree", "add", "-q", "-b", "three", third);
        string[] paths = [worktrees.Repo.Path, worktrees.Linked, second, third];

        await using var app = await TestServer.StartAsync(
            gitEnvironment: worktrees.Repo.BaseEnvironment(),
            seedPreferences: file => new PreferencesStore(file, TimeProvider.System).Update(current => current with { OpenRepositories = paths }),
            configure: options => options with { GitRunner = worktrees.Runner });

        // The restore reads no references: every command before the first for-each-ref is one of the restore.
        var restore = worktrees.Runner.Commands.TakeWhile(command => !command.StartsWith("for-each-ref", StringComparison.Ordinal));
        Assert.Equal(1, restore.Count(command => command == "worktree list"));
        var tabs = app.Server.Repositories.Tabs;
        Assert.Equal(4, tabs.Count);
        // Git reports the folder with its links resolved.
        var mainWorktree = GitTestRepo.Real(worktrees.Repo.Path);
        Assert.All(tabs, tab => Assert.True(RepositoryPath.AreSame(tab.Home?.MainWorktree, mainWorktree)));
    }

    [Fact]
    public async Task The_history_is_freed_when_the_last_tab_of_the_repository_is_closed()
    {
        using var worktrees = new Worktrees();
        await using var app = await TestServer.StartAsync(gitEnvironment: worktrees.Repo.BaseEnvironment());
        var api = await RepositoryApi.SignInAsync(app);
        var main = await api.OpenAsync(worktrees.Repo.Path);
        var linked = await api.OpenAsync(worktrees.Linked);
        var history = await ReadBothAsync(app, main, linked);

        Assert.True(await app.Server.Repositories.CloseAsync(main));
        GC.Collect();

        Assert.True(IsAlive(history));
        worktrees.CommitIn(worktrees.Repo.Path, "after.txt");
        Assert.Equal(2, await RowsAfterACheckAsync(app, linked));

        history = await ReadBothAsync(app, linked, linked);
        Assert.True(await app.Server.Repositories.CloseAsync(linked));

        Assert.True(await IsFreedAsync(history));
    }

    // The reads are in their own methods, so that no local of the test keeps a snapshot alive.
    [MethodImpl(MethodImplOptions.NoInlining)]
    private static async Task<WeakReference<SharedHistory>> ReadBothAsync(TestServer app, string first, string second)
    {
        var one = app.Server.Repositories.Find(first)!;
        var other = app.Server.Repositories.Find(second)!;
        var history = (await one.GetSnapshotAsync(CancellationToken.None)).History;
        Assert.Same(history, (await other.GetSnapshotAsync(CancellationToken.None)).History);
        await one.WhenIdleAsync();
        await other.WhenIdleAsync();
        return new WeakReference<SharedHistory>(history);
    }

    [MethodImpl(MethodImplOptions.NoInlining)]
    private static async Task<int> RowsAfterACheckAsync(TestServer app, string id)
    {
        var tab = app.Server.Repositories.Find(id)!;
        await tab.EnqueueAsync();
        return Shown(tab).RowCount;
    }

    /// <summary>Collects until the history is gone, or gives up. A request or a check that is just ending can hold it for a moment.</summary>
    private static async Task<bool> IsFreedAsync(WeakReference<SharedHistory> history)
    {
        for (var attempt = 0; attempt < 100; attempt++)
        {
            await Task.Delay(50);
            GC.Collect();
            GC.WaitForPendingFinalizers();
            GC.Collect();
            if (!IsAlive(history))
            {
                return true;
            }
        }

        return false;
    }

    [MethodImpl(MethodImplOptions.NoInlining)]
    private static bool IsAlive(WeakReference<SharedHistory> history) => history.TryGetTarget(out _);
}
