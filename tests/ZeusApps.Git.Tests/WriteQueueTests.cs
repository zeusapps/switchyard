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

        public async Task<string> OpenAndLoadAsync(GitTestRepo repo)
        {
            var id = await Api.OpenAsync(repo.Path);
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
}
