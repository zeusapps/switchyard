using System.Net;
using System.Text.Json;

namespace ZeusApps.Git.Tests;

/// <summary>Network work through the server (task 2.2 and the server's side of 2.5): 202, one at a time, the queue, cancel, progress and outcomes.</summary>
public sealed class SyncEndpointTests
{
    private sealed record Fixture(TestServer App, RepositoryApi Api, string Id, LiveClient Live) : IAsyncDisposable
    {
        public async ValueTask DisposeAsync()
        {
            await Live.DisposeAsync();
            await App.DisposeAsync();
        }
    }

    private static async Task<Fixture> OpenAsync(GitTestRepo repo, bool logToFile = false)
    {
        var fakes = new FakeChangeSources();
        var app = await TestServer.StartAsync(logToFile: logToFile, gitEnvironment: repo.BaseEnvironment(), configure: options => options with { ChangeSources = fakes.Factory });
        var api = await RepositoryApi.SignInAsync(app);
        var live = await LiveClient.ConnectAsync(app, api.Cookie);
        var id = await api.OpenAsync(repo.Path);
        Assert.Equal(HttpStatusCode.OK, (await api.GetAsync($"/api/repositories/{id}/references")).Status);
        return new Fixture(app, api, id, live);
    }

    private static GitTestRepo WithOrigin(out string remote)
    {
        var repo = new GitTestRepo();
        repo.Commit("one", "a.txt", content: "a\n");
        remote = RemoteTestSupport.AddRemote(repo);
        repo.Run("push", "-q", "-u", "origin", "main");
        return repo;
    }

    /// <summary>Makes git's fetch wait: the remote's upload-pack writes a marker file and sleeps.</summary>
    private static string SlowFetch(GitTestRepo repo)
    {
        var marker = repo.Sibling("upload-pack-started");
        repo.Run("config", "remote.origin.uploadpack", $"touch '{RemoteTestSupport.ForShell(marker)}'; sleep 60; git-upload-pack");
        return marker;
    }

    private static async Task WaitForFileAsync(string path)
    {
        var guard = new CancellationTokenSource(TimeSpan.FromSeconds(60)).Token;
        while (!File.Exists(path))
        {
            await Task.Delay(20, guard);
        }
    }

    private static async Task<string> WaitForLogAsync(string path, string text)
    {
        var guard = new CancellationTokenSource(TimeSpan.FromSeconds(60)).Token;
        while (true)
        {
            var log = await File.ReadAllTextAsync(path, guard);
            if (log.Contains(text, StringComparison.Ordinal))
            {
                return log;
            }

            await Task.Delay(20, guard);
        }
    }

    private static string Sync(string id) => $"/api/repositories/{id}/sync";

    private static string Outcome(JsonElement finished) => finished.GetProperty("outcome").GetString()!;

    [Fact]
    public async Task Start_answers_202_with_an_ID_a_second_operation_is_a_409_and_a_quick_write_waits_until_cancel_ends_the_operation()
    {
        using var repo = WithOrigin(out _);
        var head = repo.Run("rev-parse", "HEAD");
        var marker = SlowFetch(repo);
        await using var fixture = await OpenAsync(repo);
        var (api, id, live) = (fixture.Api, fixture.Id, fixture.Live);

        var (started, body) = await api.PostAsync(Sync(id), new { kind = "fetch" });
        var operation = body.GetProperty("operationId").GetString()!;
        await WaitForFileAsync(marker);
        var (_, state) = await api.GetAsync(Sync(id));
        var (second, refusal) = await api.PostAsync(Sync(id), new { kind = "fetch" });
        var waiting = api.PostAsync($"/api/repositories/{id}/tags", new { name = "waiting", hash = head });
        // Only a pause that gives a write that is not held back the chance to run: nothing here depends on how long it is.
        await Task.Delay(300);
        var heldBack = waiting.IsCompleted;
        var tagWhileWaiting = repo.Run("tag", "--list");
        var (cancelled, _) = await api.DeleteAsync($"{Sync(id)}/{operation}");
        var finished = await live.NextAsync("SyncFinished");
        var (writeStatus, _) = await waiting;

        Assert.Equal(HttpStatusCode.Accepted, started);
        Assert.True(state.GetProperty("running").GetBoolean());
        Assert.Equal(operation, state.GetProperty("operationId").GetString());
        Assert.Equal(HttpStatusCode.Conflict, second);
        Assert.Contains("already running", refusal.GetProperty("error").GetString());
        Assert.False(heldBack);
        Assert.Equal(string.Empty, tagWhileWaiting);
        Assert.Equal(HttpStatusCode.NoContent, cancelled);
        Assert.Equal("cancelled", Outcome(finished));
        Assert.Equal(operation, finished.GetProperty("operationId").GetString());
        Assert.Equal(fixture.Id, finished.GetProperty("id").GetString());
        Assert.Equal("fetch", finished.GetProperty("kind").GetString());
        Assert.Equal(HttpStatusCode.NoContent, writeStatus);
        Assert.Equal("waiting", repo.Run("tag", "--list"));
        Assert.False((await api.GetAsync(Sync(id))).Body.GetProperty("running").GetBoolean());
        Assert.Equal(HttpStatusCode.NotFound, (await api.DeleteAsync($"{Sync(id)}/{operation}")).Status);

        repo.Run("config", "--unset", "remote.origin.uploadpack");
        var (again, _) = await api.PostAsync(Sync(id), new { kind = "fetch" });
        var next = await live.NextAsync("SyncFinished");
        Assert.Equal(HttpStatusCode.Accepted, again);
        Assert.True(Outcome(next) is "done" or "upToDate", next.ToString());
    }

    [Fact]
    public async Task Closing_the_tab_cancels_its_network_work()
    {
        using var repo = WithOrigin(out _);
        var marker = SlowFetch(repo);
        await using var fixture = await OpenAsync(repo);

        await fixture.Api.PostAsync(Sync(fixture.Id), new { kind = "fetch" });
        await WaitForFileAsync(marker);
        var (closed, _) = await fixture.Api.DeleteAsync($"/api/repositories/{fixture.Id}");
        var finished = await fixture.Live.NextAsync("SyncFinished");

        Assert.Equal(HttpStatusCode.OK, closed);
        Assert.Equal("cancelled", Outcome(finished));
        Assert.Equal(fixture.Id, finished.GetProperty("id").GetString());
    }

    [Fact]
    public async Task The_outcome_arrives_after_the_tab_s_own_check_and_progress_comes_before_it()
    {
        using var repo = WithOrigin(out var origin);
        var clone = RemoteTestSupport.Clone(repo, origin, "elsewhere");
        var theirs = RemoteTestSupport.CommitIn(repo, clone, "from somebody else");
        repo.RunIn(clone, "push", "-q", "origin", "main");
        await using var fixture = await OpenAsync(repo);

        var (status, _) = await fixture.Api.PostAsync(Sync(fixture.Id), new { kind = "fetch" });
        var messages = await fixture.Live.ReadThroughAsync("SyncFinished");
        var (_, sidebar) = await fixture.Api.GetAsync($"/api/repositories/{fixture.Id}/references");

        Assert.Equal(HttpStatusCode.Accepted, status);
        var progress = messages.Where(message => message.Target == "SyncProgress").Select(message => message.Argument).ToList();
        Assert.NotEmpty(progress);
        Assert.All(progress, item => Assert.Equal("fetch", item.GetProperty("kind").GetString()));
        Assert.Contains(progress, item => !string.IsNullOrEmpty(item.GetProperty("phase").GetString()));
        Assert.Equal("done", Outcome(messages[^1].Argument));
        var remote = Assert.Single(sidebar.GetProperty("remotes").EnumerateArray());
        Assert.Contains(remote.GetProperty("branches").EnumerateArray(), branch => branch.GetProperty("targetHash").GetString() == theirs);
        Assert.Equal(1, sidebar.GetProperty("local").EnumerateArray().First().GetProperty("behind").GetInt32());
    }

    [Fact]
    public async Task A_rejected_push_reports_the_remote_branch_and_its_last_fetched_hash_and_a_force_push_with_that_lease_succeeds()
    {
        using var repo = WithOrigin(out var origin);
        var clone = RemoteTestSupport.Clone(repo, origin, "elsewhere");
        var theirs = RemoteTestSupport.CommitIn(repo, clone, "remote only");
        repo.RunIn(clone, "push", "-q", "origin", "main");
        repo.Run("fetch", "-q", "origin");
        var own = repo.Commit("local only", "local.txt");
        await using var fixture = await OpenAsync(repo);

        await fixture.Api.PostAsync(Sync(fixture.Id), new { kind = "push" });
        var rejected = await fixture.Live.NextAsync("SyncFinished");
        var (forced, _) = await fixture.Api.PostAsync(Sync(fixture.Id), new { kind = "forcePush", lease = rejected.GetProperty("remoteHash").GetString() });
        var done = await fixture.Live.NextAsync("SyncFinished");

        Assert.Equal("rejected", Outcome(rejected));
        Assert.Equal("origin/main", rejected.GetProperty("remoteBranch").GetString());
        Assert.Equal(theirs, rejected.GetProperty("remoteHash").GetString());
        Assert.Equal(HttpStatusCode.Accepted, forced);
        Assert.Equal("done", Outcome(done));
        Assert.Equal(own, repo.RunIn(origin, "rev-parse", "refs/heads/main"));
    }

    [Fact]
    public async Task A_named_pull_and_update_all_report_the_branch_and_each_branch_s_result()
    {
        using var repo = WithOrigin(out _);
        repo.Run("branch", "feature");
        repo.Run("branch", "topic");
        repo.Run("push", "-q", "-u", "origin", "feature", "topic");
        var old = repo.Run("rev-parse", "feature");
        var latest = repo.Commit("two", "b.txt");
        repo.Run("push", "-q", "origin", "main:feature", "main:topic");
        var diverged = repo.Run("commit-tree", "-p", "topic", "-m", "own", "topic^{tree}");
        repo.Run("update-ref", "refs/heads/topic", diverged);
        await using var fixture = await OpenAsync(repo);
        var (api, id, live) = (fixture.Api, fixture.Id, fixture.Live);

        var (stale, staleBody) = await api.PostAsync(Sync(id), new { kind = "pull", branch = "feature", hash = latest, upstream = "origin/feature" });
        var (incomplete, _) = await api.PostAsync(Sync(id), new { kind = "pull", branch = "feature", hash = old });
        var (merge, _) = await api.PostAsync(Sync(id), new { kind = "pullMerge", branch = "feature", hash = old, upstream = "origin/feature" });
        await api.PostAsync(Sync(id), new { kind = "pull", branch = "feature", hash = old, upstream = "origin/feature" });
        var pulled = await live.NextAsync("SyncFinished");
        await api.PostAsync(Sync(id), new { kind = "updateAll" });
        var all = await live.NextAsync("SyncFinished");

        Assert.Equal(HttpStatusCode.Conflict, stale);
        Assert.Contains("look again", staleBody.GetProperty("error").GetString());
        Assert.Equal(HttpStatusCode.BadRequest, incomplete);
        Assert.Equal(HttpStatusCode.BadRequest, merge);
        Assert.Equal("done", Outcome(pulled));
        Assert.Equal("feature", pulled.GetProperty("branch").GetString());
        Assert.Equal("updateAll", all.GetProperty("kind").GetString());
        Assert.Equal("done", Outcome(all));
        Assert.Equal(JsonValueKind.Null, all.GetProperty("branch").ValueKind);
        Assert.Empty(all.GetProperty("updated").EnumerateArray());
        var left = Assert.Single(all.GetProperty("leftOut").EnumerateArray());
        Assert.Equal("topic", left.GetProperty("branch").GetString());
        Assert.Equal("diverged", left.GetProperty("reason").GetString());
        Assert.False(string.IsNullOrEmpty(left.GetProperty("message").GetString()));
        Assert.Equal(JsonValueKind.Null, left.GetProperty("worktree").ValueKind);
    }

    [Fact]
    public async Task A_request_that_cannot_run_is_refused_before_anything_starts()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        await using var fixture = await OpenAsync(repo);
        var (api, id) = (fixture.Api, fixture.Id);

        var (noRemote, noRemoteBody) = await api.PostAsync(Sync(id), new { kind = "fetch" });
        var (unknown, _) = await api.PostAsync(Sync(id), new { kind = "rebase" });
        var (noTag, _) = await api.PostAsync(Sync(id), new { kind = "pushTag" });
        var (noLease, _) = await api.PostAsync(Sync(id), new { kind = "forcePush" });
        var (noTab, _) = await api.PostAsync("/api/repositories/nope/sync", new { kind = "fetch" });

        Assert.Equal(HttpStatusCode.Conflict, noRemote);
        Assert.Contains("no remote", noRemoteBody.GetProperty("error").GetString());
        Assert.Equal(HttpStatusCode.BadRequest, unknown);
        Assert.Equal(HttpStatusCode.BadRequest, noTag);
        Assert.Equal(HttpStatusCode.BadRequest, noLease);
        Assert.Equal(HttpStatusCode.NotFound, noTab);
        Assert.False((await api.GetAsync(Sync(id))).Body.GetProperty("running").GetBoolean());
    }

    [Fact]
    public async Task A_URL_with_user_info_in_a_failure_is_shown_and_logged_without_it()
    {
        using var repo = WithOrigin(out _);
        repo.Commit("two", "a.txt");
        RemoteTestSupport.WriteHook(
            Path.Combine(repo.Path, ".git"),
            "pre-push",
            "echo \"fatal: unable to access 'https://user:supersecrettoken@example.com/team/repo.git/': refused\" >&2\nexit 1");
        await using var fixture = await OpenAsync(repo, logToFile: true);

        await fixture.Api.PostAsync(Sync(fixture.Id), new { kind = "push" });
        var finished = await fixture.Live.NextAsync("SyncFinished");
        await fixture.App.Server.StopAsync();
        var log = await File.ReadAllTextAsync(fixture.App.LogFile);

        Assert.Equal("failed", Outcome(finished));
        var message = finished.GetProperty("message").GetString()!;
        Assert.Contains("https://example.com/team/repo.git", message);
        Assert.DoesNotContain("supersecrettoken", message);
        Assert.DoesNotContain("user:", message);
        Assert.Contains("failed", log);
        Assert.DoesNotContain("supersecrettoken", log);
        Assert.DoesNotContain("user:", log);
    }

    /// <summary>Makes a push wait in its pre-push hook, so the repository's write is held for as long as the test wants.</summary>
    private static string SlowPush(GitTestRepo repo)
    {
        var marker = repo.Sibling("hook-started");
        repo.Commit("two", "a.txt");
        RemoteTestSupport.WriteHook(Path.Combine(repo.Path, ".git"), "pre-push", $"touch '{RemoteTestSupport.ForShell(marker)}'\nsleep 60");
        return marker;
    }

    [Fact]
    public async Task A_check_during_a_slow_push_answers_at_once_with_nothing_and_the_watcher_s_checks_share_one_waiting_check()
    {
        using var repo = WithOrigin(out _);
        var marker = SlowPush(repo);
        await using var fixture = await OpenAsync(repo);
        var tab = fixture.App.Server.Repositories.Find(fixture.Id)!;
        var checksBefore = tab.ChecksRun;

        var (_, started) = await fixture.Api.PostAsync(Sync(fixture.Id), new { kind = "push" });
        await WaitForFileAsync(marker);
        var check = await fixture.Api.PostAsync($"/api/repositories/{fixture.Id}/check").WaitAsync(TimeSpan.FromSeconds(20));
        var waiting = Enumerable.Range(0, 5).Select(_ => tab.EnqueueAsync()).ToList();
        var checksWhileWriting = tab.ChecksRun;
        await fixture.Api.DeleteAsync($"{Sync(fixture.Id)}/{started.GetProperty("operationId").GetString()}");
        var finished = await fixture.Live.NextAsync("SyncFinished");
        await Task.WhenAll(waiting);
        await tab.WhenIdleAsync();

        Assert.Equal(HttpStatusCode.OK, check.Status);
        Assert.Empty(check.Body.GetProperty("parts").EnumerateArray());
        Assert.Equal(checksBefore, checksWhileWriting);
        Assert.Equal("cancelled", Outcome(finished));
        Assert.Same(waiting[0], waiting[4]);
        Assert.True(tab.ChecksRun - checksBefore <= 2, $"{tab.ChecksRun - checksBefore} checks ran");
    }

    [Fact]
    public async Task Stopping_the_app_cancels_a_slow_fetch_and_ends_it_promptly_with_cancelled()
    {
        using var repo = WithOrigin(out _);
        var marker = SlowFetch(repo);
        await using var fixture = await OpenAsync(repo, logToFile: true);

        await fixture.Api.PostAsync(Sync(fixture.Id), new { kind = "fetch" });
        await WaitForFileAsync(marker);
        // The fetch sleeps for 60 seconds and would end with another outcome, so the "cancelled" line proves the stop cancelled it.
        // The operation logs its end before it leaves the running list, so StopAsync normally returns after the line. Under load
        // the kill can take longer than the host's shutdown wait, so the line is awaited with a hang limit, not read at once.
        await fixture.App.Server.StopAsync().WaitAsync(TimeSpan.FromSeconds(30));

        Assert.Contains("ended: cancelled", await WaitForLogAsync(fixture.App.LogFile, "ended: cancelled"));
    }

    [Fact]
    public async Task Prepare_force_push_ends_with_done_and_reports_the_remote_branch_its_hash_and_the_commits_a_force_push_would_remove()
    {
        using var repo = WithOrigin(out var origin);
        var clone = RemoteTestSupport.Clone(repo, origin, "elsewhere");
        var theirs = RemoteTestSupport.CommitIn(repo, clone, "remote only");
        repo.RunIn(clone, "push", "-q", "origin", "main");
        var own = repo.Commit("local only", "local.txt");
        await using var fixture = await OpenAsync(repo);

        await fixture.Api.PostAsync(Sync(fixture.Id), new { kind = "push" });
        var rejected = await fixture.Live.NextAsync("SyncFinished");
        var (status, _) = await fixture.Api.PostAsync(Sync(fixture.Id), new { kind = "prepareForcePush" });
        var prepared = await fixture.Live.NextAsync("SyncFinished");
        await fixture.Api.PostAsync(Sync(fixture.Id), new { kind = "forcePush", lease = prepared.GetProperty("remoteHash").GetString() });
        var forced = await fixture.Live.NextAsync("SyncFinished");

        Assert.Equal("rejected", Outcome(rejected));
        Assert.Equal(HttpStatusCode.Accepted, status);
        Assert.Equal("done", Outcome(prepared));
        Assert.Equal("prepareForcePush", prepared.GetProperty("kind").GetString());
        Assert.Equal("origin/main", prepared.GetProperty("remoteBranch").GetString());
        Assert.Equal(theirs, prepared.GetProperty("remoteHash").GetString());
        Assert.Equal(1, prepared.GetProperty("lostCount").GetInt32());
        Assert.Equal(["remote only"], prepared.GetProperty("lostSubjects").EnumerateArray().Select(item => item.GetString()!).ToArray());
        Assert.Equal("done", Outcome(forced));
        Assert.Equal(own, repo.RunIn(origin, "rev-parse", "refs/heads/main"));
    }
}
