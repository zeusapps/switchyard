using System.Text.Json;
using ZeusApps.Git.Repositories;
using ZeusApps.Git.Server.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class WriteQueueTests
{
    [Fact]
    public async Task Writes_run_one_at_a_time_in_the_order_they_arrived()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var log = new List<string>();
        var running = 0;
        var most = 0;
        var firstStarted = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var gate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);

        async Task<int> Write(string name, Task? wait = null, TaskCompletionSource? started = null)
        {
            most = Math.Max(most, Interlocked.Increment(ref running));
            started?.SetResult();
            if (wait is not null)
            {
                await wait;
            }

            await Task.Yield();
            log.Add(name);
            Interlocked.Decrement(ref running);
            return 0;
        }

        var first = open.WriteAsync(() => Write("first", gate.Task, firstStarted));
        await firstStarted.Task;
        var second = open.WriteAsync(() => Write("second"));
        var third = open.WriteAsync(() => Write("third"));
        gate.SetResult();
        await Task.WhenAll(first, second, third);

        Assert.Equal(["first", "second", "third"], log);
        Assert.Equal(1, most);
    }

    [Fact]
    public async Task The_refresh_runs_after_each_write_and_before_the_next_one_starts()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var log = new List<string>();
        open.AfterWrite = async () =>
        {
            await Task.Yield();
            log.Add("refresh");
        };

        await Task.WhenAll(
            open.WriteAsync(async () => { log.Add("write 1"); await Task.Yield(); return 0; }),
            open.WriteAsync(async () => { log.Add("write 2"); await Task.Yield(); return 0; }));

        Assert.Equal(["write 1", "refresh", "write 2", "refresh"], log);
    }

    [Fact]
    public async Task A_failed_write_is_refreshed_too_and_the_queue_goes_on()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var refreshes = 0;
        open.AfterWrite = () =>
        {
            refreshes++;
            return Task.CompletedTask;
        };

        await Assert.ThrowsAsync<GitException>(() => open.WriteAsync<int>(() => throw new GitException("refused", 1)));
        var result = await open.WriteAsync(() => Task.FromResult(7));

        Assert.Equal((7, 2), (result, refreshes));
    }

    private static string Slash(string path) => path.Replace('\\', '/');

    private static async Task WaitForFileAsync(string file)
    {
        using var limit = new CancellationTokenSource(TimeSpan.FromSeconds(30));
        while (!File.Exists(file))
        {
            await Task.Delay(20, limit.Token);
        }
    }

    /// <summary>A repository with a linked worktree, a pre-commit hook in the shared hooks folder that waits for a marker file, and a third unrelated repository.</summary>
    private sealed class Worktrees : IDisposable
    {
        public Worktrees()
        {
            Main.Commit("one");
            Linked = Main.Sibling("linked");
            Main.Run("worktree", "add", "-q", Linked, "-b", "linked");
            Started = Main.Sibling("hook-started");
            Release = Main.Sibling("hook-release");
            var hooks = Path.Combine(Main.Path, ".git", "hooks");
            Directory.CreateDirectory(hooks);
            File.WriteAllText(Path.Combine(hooks, "pre-commit"), $"#!/bin/sh\n: > '{Slash(Started)}'\nwhile [ ! -f '{Slash(Release)}' ]; do sleep 0.05; done\n");
            if (!OperatingSystem.IsWindows())
            {
                File.SetUnixFileMode(Path.Combine(hooks, "pre-commit"), UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute);
            }

            Other.Commit("other");
        }

        public GitTestRepo Main { get; } = new();

        public GitTestRepo Other { get; } = new();

        public string Linked { get; }

        public string Started { get; }

        public string Release { get; }

        public async Task<OpenRepository> OpenLinkedAsync()
        {
            var (open, result) = await OpenRepository.OpenAsync(Main.Client, Linked);
            Assert.True(result.Opened, result.Message);
            return open!;
        }

        public void Dispose()
        {
            File.WriteAllText(Release, string.Empty);
            Other.Dispose();
            Main.Dispose();
        }
    }

    [Fact]
    public async Task Two_worktrees_of_one_repository_share_one_queue_and_an_unrelated_repository_is_not_held()
    {
        using var trees = new Worktrees();
        var a = await ChangeTestSupport.OpenAsync(trees.Main);
        var b = await trees.OpenLinkedAsync();
        var other = await ChangeTestSupport.OpenAsync(trees.Other);
        Assert.Equal(a.Location.Key, b.Location.Key);
        var log = new List<string>();
        a.AfterWrite = () => { log.Add("a refreshed"); return Task.CompletedTask; };
        b.AfterWrite = () => { log.Add("b refreshed"); return Task.CompletedTask; };
        trees.Main.WriteFile("a.txt", "a\n");
        trees.Main.Run("add", "--", "a.txt");
        File.WriteAllText(Path.Combine(trees.Linked, "b.txt"), "b\n");
        trees.Other.WriteFile("o.txt", "o\n");

        var slow = a.CommitAsync("Slow", amend: false);
        await WaitForFileAsync(trees.Started);
        var waiting = b.StageAsync(["b.txt"]);
        await other.StageAsync(["o.txt"]);

        // Only a pause that gives a held write the chance to run: nothing here depends on how long it is.
        await Task.Delay(300);
        Assert.False(waiting.IsCompleted);
        Assert.Empty(log);

        File.WriteAllText(trees.Release, string.Empty);
        await slow;
        await waiting;

        Assert.Equal(["a refreshed", "b refreshed"], log);
        Assert.Equal("b.txt", trees.Main.RunIn(trees.Linked, "diff", "--cached", "--name-only"));
        Assert.Equal("Slow", trees.Main.Run("log", "-1", "--format=%s"));
    }

    [Fact]
    public async Task A_second_tab_of_the_repository_waits_behind_a_running_write_and_goes_on_after_it()
    {
        using var trees = new Worktrees();
        var a = await ChangeTestSupport.OpenAsync(trees.Main);
        var b = await trees.OpenLinkedAsync();
        var started = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var gate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var log = new List<string>();

        var running = a.WriteAsync(async () =>
        {
            started.SetResult();
            await gate.Task;
            log.Add("a");
            return 0;
        });
        await started.Task;
        var next = b.WriteAsync(() => { log.Add("b"); return Task.FromResult(0); });
        await Task.Delay(200);
        Assert.False(next.IsCompleted);

        gate.SetResult();
        await running;
        await next;
        await b.WriteAsync(() => { log.Add("b again"); return Task.FromResult(0); });

        Assert.Equal(["a", "b", "b again"], log);
    }

    [Fact]
    public async Task A_write_waiting_for_a_running_check_already_counts_as_writing()
    {
        using var trees = new Worktrees();
        var open = await ChangeTestSupport.OpenAsync(trees.Main);
        var ran = false;

        var check = await open.WaitForWritesAsync();
        var write = open.WriteAsync(() => { ran = true; return Task.FromResult(0); });
        for (var i = 0; i < 200 && !open.IsWriting; i++)
        {
            await Task.Delay(10);
        }

        Assert.True(open.IsWriting);
        Assert.False(ran);
        Assert.False(write.IsCompleted);

        check.Dispose();
        await write;

        Assert.True(ran);
        Assert.False(open.IsWriting);
    }

    [Fact]
    public async Task A_write_that_is_cancelled_in_the_queue_does_not_leave_the_tab_writing()
    {
        using var trees = new Worktrees();
        var a = await ChangeTestSupport.OpenAsync(trees.Main);
        var b = await trees.OpenLinkedAsync();
        var started = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var gate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var running = a.WriteAsync(async () => { started.SetResult(); await gate.Task; return 0; });
        await started.Task;
        using var cancel = new CancellationTokenSource();
        var next = b.WriteAsync(() => Task.FromResult(0), cancel.Token);
        await cancel.CancelAsync();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => next);

        Assert.False(b.IsWriting);

        gate.SetResult();
        await running;
    }

    private sealed class Fixture : IAsyncDisposable
    {
        private Fixture(TestServer app, RepositoryApi api, LiveClient live, FakeChangeSources sources)
        {
            App = app;
            Api = api;
            Live = live;
            Sources = sources;
        }

        public TestServer App { get; }

        public RepositoryApi Api { get; }

        public LiveClient Live { get; }

        public FakeChangeSources Sources { get; }

        public static async Task<Fixture> StartAsync(GitTestRepo repo)
        {
            var sources = new FakeChangeSources();
            var app = await TestServer.StartAsync(gitEnvironment: repo.BaseEnvironment(), configure: options => options with { ChangeSources = sources.Factory });
            var api = await RepositoryApi.SignInAsync(app);
            var live = await LiveClient.ConnectAsync(app, api.Cookie);
            await live.NextAsync("RepositoriesChanged");
            return new Fixture(app, api, live, sources);
        }

        public Task<string> OpenAndLoadAsync(GitTestRepo repo) => OpenAndLoadAsync(repo.Path);

        public async Task<string> OpenAndLoadAsync(string path)
        {
            var id = await Api.OpenAsync(path);
            await Api.GetAsync($"/api/repositories/{id}/graph");
            await Tab(id).WhenIdleAsync();
            await Live.NextAsync("RepositoriesChanged");
            return id;
        }

        public RepositoryTab Tab(string id) => App.Server.Repositories.Find(id)!;

        public async Task SettleAsync(string id)
        {
            App.Time.Advance(TimeSpan.FromMilliseconds(300));
            await Tab(id).WhenIdleAsync();
        }

        /// <summary>The change notices sent so far; a tab-list message sent after them marks the end.</summary>
        public async Task<List<JsonElement>> NoticesAsync(string id)
        {
            await Api.PostAsync($"/api/repositories/{id}/activate");
            var seen = await Live.ReadThroughAsync("RepositoriesChanged");
            return [.. seen.Where(message => message.Target == "RepositoryChanged").Select(message => message.Argument)];
        }

        public async ValueTask DisposeAsync()
        {
            await Live.DisposeAsync();
            await App.DisposeAsync();
        }
    }

    private static bool Own(JsonElement notice) => notice.GetProperty("summary").GetProperty("ownWrite").GetBoolean();

    [Fact]
    public async Task A_check_that_the_watcher_asks_for_during_a_write_waits_for_it_and_the_write_is_announced_as_its_own()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndLoadAsync(repo);
        var tab = fixture.Tab(id);
        var checksBefore = tab.ChecksRun;
        var started = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var gate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);

        var write = tab.Repository!.WriteAsync(async () =>
        {
            repo.Commit("two");
            started.SetResult();
            await gate.Task;
            return 0;
        });
        await started.Task;
        fixture.Sources.For(repo.Path).Raise(Path.Combine(GitTestRepo.Real(repo.Path), ".git", "refs", "heads", "main"));
        fixture.App.Time.Advance(TimeSpan.FromMilliseconds(300));

        // Only a pause that gives a check that is not held back the chance to run: nothing here depends on how long it is.
        await Task.Delay(250);
        Assert.Equal(checksBefore, tab.ChecksRun);

        gate.SetResult();
        await write;
        await tab.WhenIdleAsync();

        var notice = Assert.Single(await fixture.NoticesAsync(id));
        Assert.True(Own(notice));
        Assert.Contains(ChangeParts.Graph, notice.GetProperty("parts").EnumerateArray().Select(e => e.GetString()));
        Assert.Equal(checksBefore + 2, tab.ChecksRun);
    }

    [Fact]
    public async Task Staging_through_the_endpoint_updates_the_lists_at_once_and_the_watcher_adds_no_second_notice()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.WriteFile("fresh.txt", "x\n");
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndLoadAsync(repo);

        var (status, _) = await fixture.Api.PostAsync($"/api/repositories/{id}/stage", new { paths = new[] { "fresh.txt" } });
        fixture.Sources.For(repo.Path).Raise(Path.Combine(GitTestRepo.Real(repo.Path), ".git", "index"));
        await fixture.SettleAsync(id);

        Assert.Equal(System.Net.HttpStatusCode.NoContent, status);
        var notice = Assert.Single(await fixture.NoticesAsync(id));
        Assert.True(Own(notice));
        var (_, staged) = await fixture.Api.GetAsync($"/api/repositories/{id}/changes?kind=staged");
        Assert.Equal(["fresh.txt"], staged.GetProperty("files").EnumerateArray().Select(f => f.GetProperty("path").GetString()));
    }

    [Fact]
    public async Task A_change_from_outside_is_still_announced_without_the_flag()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndLoadAsync(repo);

        repo.Commit("two");
        fixture.Sources.For(repo.Path).Raise(Path.Combine(GitTestRepo.Real(repo.Path), ".git", "refs", "heads", "main"));
        await fixture.SettleAsync(id);

        var notice = Assert.Single(await fixture.NoticesAsync(id));
        Assert.False(Own(notice));
    }

    [Fact]
    public async Task A_change_made_outside_during_a_write_shows_in_the_lists_after_it()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "a.txt", content: "a\n");
        repo.WriteFile("fresh.txt", "x\n");
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndLoadAsync(repo);
        var tab = fixture.Tab(id);

        await tab.Repository!.WriteAsync(async () =>
        {
            repo.Run("add", "--", "fresh.txt");
            repo.WriteFile("a.txt", "changed by an agent\n");
            return 0;
        });

        var (_, unstaged) = await fixture.Api.GetAsync($"/api/repositories/{id}/changes?kind=unstaged");
        var (_, staged) = await fixture.Api.GetAsync($"/api/repositories/{id}/changes?kind=staged");
        Assert.Equal(["a.txt"], unstaged.GetProperty("files").EnumerateArray().Select(f => f.GetProperty("path").GetString()));
        Assert.Equal(["fresh.txt"], staged.GetProperty("files").EnumerateArray().Select(f => f.GetProperty("path").GetString()));
    }

    [Fact]
    public async Task A_change_in_another_worktree_reaches_its_tab_while_a_hook_holds_the_commit_of_the_first()
    {
        using var trees = new Worktrees();
        await using var fixture = await Fixture.StartAsync(trees.Main);
        var idA = await fixture.OpenAndLoadAsync(trees.Main);
        var idB = await fixture.OpenAndLoadAsync(trees.Linked);
        var tabA = fixture.Tab(idA);
        var tabB = fixture.Tab(idB);
        var checksBefore = tabB.ChecksRun;
        trees.Main.WriteFile("a.txt", "a\n");
        trees.Main.Run("add", "--", "a.txt");

        Task? slow = null;
        try
        {
            slow = tabA.Repository!.CommitAsync("Slow", amend: false);
            await WaitForFileAsync(trees.Started);
            File.WriteAllText(Path.Combine(trees.Linked, "b.txt"), "b\n");
            fixture.Sources.For(trees.Linked).Raise(Path.Combine(trees.Linked, "b.txt"));
            // The limit only stops a hung test: the check of the other tab must not wait for the shared queue the hook holds.
            await fixture.SettleAsync(idB).WaitAsync(TimeSpan.FromSeconds(30));

            // The hook is still held, and the check of the other tab has run.
            Assert.False(slow.IsCompleted);
            Assert.True(tabB.ChecksRun > checksBefore);
        }
        finally
        {
            // A failed check must not leave the hook holding the commit.
            File.WriteAllText(trees.Release, string.Empty);
            if (slow is not null)
            {
                await slow;
            }
        }
    }
}
