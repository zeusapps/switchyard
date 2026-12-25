using System.Net;
using System.Text.Json;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>The removal through the server: tabs, the app's own reads, several at once and the marks of finished worktrees.</summary>
public sealed class RemovalEndpointTests
{
    private sealed class Fixture(TestServer app, RepositoryApi api, LiveClient live) : IAsyncDisposable
    {
        public TestServer App { get; } = app;

        public RepositoryApi Api { get; } = api;

        public LiveClient Live { get; } = live;

        public static async Task<Fixture> StartAsync(RemovalRepo repo)
        {
            var sources = new FakeChangeSources();
            var app = await TestServer.StartAsync(gitEnvironment: repo.Git.BaseEnvironment(), configure: options => options with { ChangeSources = sources.Factory });
            var api = await RepositoryApi.SignInAsync(app);
            return new Fixture(app, api, await LiveClient.ConnectAsync(app, api.Cookie));
        }

        public async Task<JsonElement> AskAsync(string tab, string worktree)
        {
            var (status, body) = await Api.GetAsync($"/api/repositories/{tab}/worktrees/removal?path={Uri.EscapeDataString(worktree)}");
            Assert.Equal(HttpStatusCode.OK, status);
            return body;
        }

        public async Task<JsonElement[]> RemoveAsync(RemovalRepo repo, string tab, params (string Path, string? Token)[] items)
        {
            var body = new { items = items.Select(item => new { path = repo.Inside(item.Path), token = item.Token }).ToArray() };
            var (status, answer) = await Api.PostAsync($"/api/repositories/{tab}/worktrees/remove", body);
            Assert.Equal(HttpStatusCode.OK, status);
            return [.. answer.GetProperty("results").EnumerateArray()];
        }

        public async Task<string[]> TabIdsAsync() =>
            [.. (await Api.GetAsync("/api/repositories")).Body.GetProperty("tabs").EnumerateArray().Select(tab => tab.GetProperty("id").GetString()!)];

        public async ValueTask DisposeAsync()
        {
            await Live.DisposeAsync();
            await App.DisposeAsync();
        }
    }

    private static string Text(JsonElement element, string name) => element.GetProperty(name).GetString()!;

    [Fact]
    public async Task A_worktree_just_opened_is_removed_and_its_tab_closes_without_the_removed_message()
    {
        using var repo = new RemovalRepo();
        var work = repo.AddWorktree("work");
        await using var fixture = await Fixture.StartAsync(repo);
        var mainTab = await fixture.Api.OpenAsync(repo.Main);
        var workTab = await fixture.Api.OpenAsync(work);
        var question = await fixture.AskAsync(workTab, work);
        // The tab's reads run while the removal starts.
        var reads = Task.WhenAll(
            fixture.Api.GetAsync($"/api/repositories/{workTab}/graph"),
            fixture.Api.GetAsync($"/api/repositories/{workTab}/status"),
            fixture.Api.GetAsync($"/api/repositories/{mainTab}/worktrees/changes"));

        var result = Assert.Single(await fixture.RemoveAsync(repo, workTab, (work, Text(question, "token"))));
        await reads;

        Assert.Equal("removed", Text(result, "outcome"));
        Assert.False(Directory.Exists(work));
        Assert.Equal([mainTab], await fixture.TabIdsAsync());
        var pushed = await fixture.Live.DrainAsync();
        Assert.DoesNotContain(pushed.Where(message => message.Target == "RepositoriesChanged"),
            message => message.Argument.GetProperty("tabs").EnumerateArray().Any(tab => Text(tab, "state") == "removed"));
    }

    [Fact]
    public async Task A_removal_that_cannot_run_leaves_the_tab_as_it_was()
    {
        if (!OperatingSystem.IsWindows())
        {
            return;
        }

        using var repo = new RemovalRepo();
        var work = repo.AddWorktree("work");
        await using var fixture = await Fixture.StartAsync(repo);
        var workTab = await fixture.Api.OpenAsync(work);
        var question = await fixture.AskAsync(workTab, work);
        using (new FileStream(Path.Combine(work, "src", "code.txt"), FileMode.Open, FileAccess.Read, FileShare.Read))
        {
            var result = Assert.Single(await fixture.RemoveAsync(repo, workTab, (work, Text(question, "token"))));
            Assert.Equal("inUse", Text(result, "outcome"));
        }

        Assert.Equal([workTab], await fixture.TabIdsAsync());
        var (status, body) = await fixture.Api.GetAsync($"/api/repositories/{workTab}/status");
        Assert.Equal(HttpStatusCode.OK, status);
        Assert.False(body.GetProperty("hasChanges").GetBoolean());

        // Try again with the same question.
        var again = Assert.Single(await fixture.RemoveAsync(repo, workTab, (work, Text(question, "token"))));
        Assert.Equal("removed", Text(again, "outcome"));
    }

    [Fact]
    public async Task A_removal_without_the_question_asks_and_removes_nothing()
    {
        using var repo = new RemovalRepo();
        var work = repo.AddWorktree("work");
        await using var fixture = await Fixture.StartAsync(repo);
        var tab = await fixture.Api.OpenAsync(repo.Main);

        var result = Assert.Single(await fixture.RemoveAsync(repo, tab, (work, "made up")));

        Assert.Equal("changed", Text(result, "outcome"));
        Assert.NotEmpty(Text(result.GetProperty("question"), "token"));
        Assert.True(repo.Lists(work));
        var relative = await fixture.Api.PostAsync($"/api/repositories/{tab}/worktrees/remove", new { items = new[] { new { path = "work" } } });
        Assert.Equal(HttpStatusCode.BadRequest, relative.Status);
    }

    [Fact]
    public async Task Of_several_the_free_ones_are_removed_and_the_one_in_use_says_why()
    {
        if (!OperatingSystem.IsWindows())
        {
            return;
        }

        using var repo = new RemovalRepo();
        var free = repo.AddWorktree("free");
        var busy = repo.AddWorktree("busy");
        await using var fixture = await Fixture.StartAsync(repo);
        var tab = await fixture.Api.OpenAsync(repo.Main);
        var freeToken = Text(await fixture.AskAsync(tab, free), "token");
        var busyToken = Text(await fixture.AskAsync(tab, busy), "token");
        await repo.HoldAsync(Path.Combine(busy, "src", "code.txt"));

        var results = await fixture.RemoveAsync(repo, tab, (busy, busyToken), (free, freeToken));

        Assert.Equal(["inUse", "removed"], results.Select(result => Text(result, "outcome")));
        Assert.Equal("src/code.txt", results[0].GetProperty("files")[0].GetString());
        Assert.True(repo.Lists(busy));
        Assert.False(repo.Lists(free));
    }

    [Fact]
    public async Task Finished_worktrees_are_marked_and_listed_with_what_each_would_lose()
    {
        using var repo = new RemovalRepo();
        var remote = Path.Combine(repo.Root, "remote.git");
        repo.Git.Run("init", "-q", "--bare", remote);
        repo.Git.Run("remote", "add", "origin", remote);
        repo.Git.Run("push", "-q", "origin", "main");

        var merged = repo.AddWorktree("merged");
        repo.Commit(merged, "merged.txt");
        repo.Git.Merge("merged", "merge merged");
        var dirty = repo.AddWorktree("dirty");
        repo.Commit(dirty, "dirty.txt");
        repo.Git.Merge("dirty", "merge dirty");
        RemovalRepo.Write(dirty, "left over.txt", "x");
        var gone = repo.AddWorktree("gone");
        repo.Commit(gone, "gone.txt");
        repo.Git.RunIn(gone, "push", "-q", "-u", "origin", "gone");
        repo.Git.Run("push", "-q", "origin", "--delete", "gone");
        repo.Git.Run("fetch", "-q", "--prune");
        var missing = repo.AddWorktree("missing");
        Directory.Move(missing, missing + "-elsewhere");
        repo.AddWorktree("fresh");
        repo.Git.Run("worktree", "add", "-q", "--track", "-b", "from-remote", Path.Combine(repo.Root, "wt-from-remote"), "origin/main");
        var pushed = repo.AddWorktree("pushed");
        repo.Git.RunIn(pushed, "push", "-q", "-u", "origin", "pushed");
        // A colleague's branch, checked out under its own name: it was never committed on here.
        repo.Git.Run("push", "-q", "origin", "main:colleague");
        repo.Git.Run("fetch", "-q");
        repo.Git.Run("worktree", "add", "-q", Path.Combine(repo.Root, "wt-colleague"), "colleague");
        // Old finished work: git has dropped what the reflog held.
        var old = repo.AddWorktree("old");
        repo.Git.Run("reflog", "expire", "--expire=now", "refs/heads/old");
        var open = repo.AddWorktree("open");
        repo.Commit(open, "open.txt");

        await using var fixture = await Fixture.StartAsync(repo);
        var tab = await fixture.Api.OpenAsync(repo.Main);
        var (_, sidebar) = await fixture.Api.GetAsync($"/api/repositories/{tab}/references");
        var (status, listed) = await fixture.Api.GetAsync($"/api/repositories/{tab}/worktrees/finished");

        var marks = sidebar.GetProperty("worktrees").EnumerateArray()
            .ToDictionary(worktree => Text(worktree, "name"), worktree => worktree.GetProperty("finished").GetString());
        var expected = new Dictionary<string, string?>
        {
            ["repo"] = null,
            ["wt-merged"] = "merged",
            ["wt-dirty"] = "merged",
            ["wt-gone"] = "upstreamGone",
            ["wt-missing"] = "folderGone",
            ["wt-fresh"] = null,
            ["wt-from-remote"] = null,
            ["wt-pushed"] = null,
            ["wt-colleague"] = "merged",
            ["wt-old"] = "merged",
            ["wt-open"] = null,
        };
        Assert.Equal(expected.OrderBy(pair => pair.Key), marks.OrderBy(pair => pair.Key));
        Assert.Equal(HttpStatusCode.OK, status);
        var finished = listed.GetProperty("worktrees").EnumerateArray()
            .ToDictionary(worktree => Path.GetFileName(Text(worktree, "path")), worktree => worktree.GetProperty("question"));
        Assert.Equal(["wt-colleague", "wt-dirty", "wt-gone", "wt-merged", "wt-missing", "wt-old"], finished.Keys.Order());
        Assert.False(finished["wt-merged"].GetProperty("losesWork").GetBoolean());
        Assert.True(finished["wt-dirty"].GetProperty("losesWork").GetBoolean());
        Assert.Equal("left over.txt", finished["wt-dirty"].GetProperty("changes").GetProperty("names")[0].GetString());
        Assert.True(finished["wt-missing"].GetProperty("folderGone").GetBoolean());
    }

    [Fact]
    public async Task A_removal_ends_the_running_reads_of_its_folder_and_keeps_new_ones_out()
    {
        using var repo = new RemovalRepo();
        var folder = Path.Combine(repo.Root, "read");
        var started = new TaskCompletionSource();
        var release = new TaskCompletionSource();
        var ended = false;
        var read = FolderReads.RunAsync(
            Path.Combine(folder, "src"),
            async token =>
            {
                started.SetResult();
                try
                {
                    await Task.Delay(Timeout.Infinite, token);
                    return 0;
                }
                finally
                {
                    // A read that needs a while to end, as a git process does.
                    await release.Task;
                    ended = true;
                }
            },
            CancellationToken.None);
        await started.Task;

        var blocking = FolderReads.BlockAsync(folder);
        Assert.False(blocking.IsCompleted);
        release.SetResult();
        using (await blocking)
        {
            // The promise is that the read no longer works in the folder. Its task can complete a moment later.
            Assert.True(ended);
            await Assert.ThrowsAsync<FolderBusyException>(() => read);
            Assert.Throws<FolderBusyException>(() => FolderReads.Enter(folder, CancellationToken.None));
            using var beside = FolderReads.Enter(folder + "-beside", CancellationToken.None);
        }

        using var after = FolderReads.Enter(folder, CancellationToken.None);
    }
}
