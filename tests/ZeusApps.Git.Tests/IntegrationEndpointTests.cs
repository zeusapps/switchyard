using System.Net;
using System.Text.Json;

namespace ZeusApps.Git.Tests;

/// <summary>The shapes of step 10's endpoints: the options read, the integration, the operation and its continue, abort and resolve, and the pull outcome.</summary>
public sealed class IntegrationEndpointTests
{
    private static async Task<(TestServer App, RepositoryApi Api, string Id)> OpenAsync(GitTestRepo repo)
    {
        var app = await TestServer.StartAsync(gitEnvironment: repo.BaseEnvironment(), configure: options => options with { ChangeSources = new FakeChangeSources().Factory });
        var api = await RepositoryApi.SignInAsync(app);
        var id = await api.OpenAsync(repo.Path);
        Assert.Equal(HttpStatusCode.OK, (await api.GetAsync($"/api/repositories/{id}/references")).Status);
        return (app, api, id);
    }

    private static string Path(string id, string rest) => $"/api/repositories/{id}/{rest}";

    [Fact]
    public async Task The_options_read_answers_each_action_with_its_branch_and_the_worktree_that_holds_it()
    {
        using var repo = IntegrationTestSupport.Diverged();
        repo.Run("switch", "-q", "-c", "topic");
        var linked = repo.Sibling("linked");
        repo.Run("worktree", "add", "-q", linked, "main");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;
        var linkedId = await api.OpenAsync(linked);

        var (status, body) = await api.GetAsync(Path(id, "integration?source=feature&target=main"));
        var (noTarget, _) = await api.GetAsync(Path(id, "integration?source=feature"));
        var (missing, refusal) = await api.GetAsync(Path(id, "integration?source=nope&target=main"));

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal("feature", body.GetProperty("source").GetString());
        Assert.Equal(IntegrationTestSupport.Hash(repo, "feature"), body.GetProperty("sourceHash").GetString());
        Assert.False(body.GetProperty("sourceIsRemote").GetBoolean());
        Assert.False(body.GetProperty("contained").GetBoolean());
        Assert.False(body.GetProperty("canFastForward").GetBoolean());
        Assert.False(body.GetProperty("fastForward").GetProperty("available").GetBoolean());
        var merge = body.GetProperty("merge");
        Assert.True(merge.GetProperty("available").GetBoolean());
        Assert.Equal("main", merge.GetProperty("branch").GetString());
        Assert.False(merge.GetProperty("checkedOutHere").GetBoolean());
        Assert.Equal("linked", merge.GetProperty("worktree").GetProperty("name").GetString());
        Assert.Equal(linkedId, merge.GetProperty("worktree").GetProperty("tabId").GetString());
        Assert.Equal(JsonValueKind.Null, body.GetProperty("rebase").GetProperty("worktree").ValueKind);
        Assert.Equal(0, body.GetProperty("pushedCommits").GetInt32());
        Assert.Equal(HttpStatusCode.BadRequest, noTarget);
        Assert.Equal(HttpStatusCode.Conflict, missing);
        Assert.Contains("no longer exists", refusal.GetProperty("error").GetString());
    }

    [Fact]
    public async Task A_merge_with_conflicts_is_a_200_and_the_operation_is_read_resolved_and_continued_through_the_endpoints()
    {
        using var repo = IntegrationTestSupport.Conflicting();
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;
        var request = new
        {
            action = "merge",
            source = "feature",
            sourceHash = IntegrationTestSupport.Hash(repo, "feature"),
            target = "main",
            targetHash = IntegrationTestSupport.Hash(repo, "main"),
        };

        var (status, body) = await api.PostAsync(Path(id, "integrate"), request);
        var (_, operation) = await api.GetAsync(Path(id, "operation"));
        var (_, counts) = await api.GetAsync(Path(id, "status"));
        var (early, earlyBody) = await api.PostAsync(Path(id, "operation/continue"));
        var (marked, markedBody) = await api.PostAsync(Path(id, "operation/resolve"), new { path = "f.txt" });
        var (forced, _) = await api.PostAsync(Path(id, "operation/resolve"), new { path = "f.txt", force = true });
        var (finished, finishedBody) = await api.PostAsync(Path(id, "operation/continue"));
        var (_, after) = await api.GetAsync(Path(id, "operation"));

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal("conflicts", body.GetProperty("state").GetString());
        Assert.Equal(1, body.GetProperty("conflicted").GetInt32());
        Assert.Equal("merge", operation.GetProperty("kind").GetString());
        Assert.Equal("feature", operation.GetProperty("source").GetString());
        Assert.Equal("main", operation.GetProperty("target").GetString());
        Assert.Equal(1, operation.GetProperty("conflicted").GetInt32());
        Assert.Equal(1, counts.GetProperty("conflicted").GetInt32());
        Assert.Equal(HttpStatusCode.Conflict, early);
        Assert.Equal("One file is still conflicted.", earlyBody.GetProperty("error").GetString());
        Assert.Equal(HttpStatusCode.Conflict, marked);
        Assert.True(markedBody.GetProperty("markers").GetBoolean());
        Assert.True(markedBody.GetProperty("mayForce").GetBoolean());
        Assert.Equal(HttpStatusCode.NoContent, forced);
        Assert.Equal(HttpStatusCode.OK, finished);
        Assert.Equal("done", finishedBody.GetProperty("state").GetString());
        Assert.Equal(JsonValueKind.Null, after.GetProperty("kind").ValueKind);
    }

    [Fact]
    public async Task A_conflicted_file_that_cannot_be_read_is_a_409_that_may_be_forced_without_markers()
    {
        using var repo = IntegrationTestSupport.Conflicting();
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;
        var request = new
        {
            action = "merge",
            source = "feature",
            sourceHash = IntegrationTestSupport.Hash(repo, "feature"),
            target = "main",
            targetHash = IntegrationTestSupport.Hash(repo, "main"),
        };
        await api.PostAsync(Path(id, "integrate"), request);

        // Holding the file without sharing makes the read fail on Windows; elsewhere the file is made unreadable.
        using var held = OperatingSystem.IsWindows() ? new FileStream(System.IO.Path.Combine(repo.Path, "f.txt"), FileMode.Open, FileAccess.ReadWrite, FileShare.None) : null;
        if (!OperatingSystem.IsWindows())
        {
            File.SetUnixFileMode(System.IO.Path.Combine(repo.Path, "f.txt"), UnixFileMode.None);
        }

        var (status, body) = await api.PostAsync(Path(id, "operation/resolve"), new { path = "f.txt" });

        Assert.Equal(HttpStatusCode.Conflict, status);
        Assert.Contains("could not be read", body.GetProperty("error").GetString());
        Assert.False(body.GetProperty("markers").GetBoolean());
        Assert.True(body.GetProperty("mayForce").GetBoolean());
    }

    [Fact]
    public async Task A_refusal_before_any_change_is_a_409_with_git_s_message_and_abort_answers_204()
    {
        using var repo = IntegrationTestSupport.Conflicting();
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;
        var stale = new
        {
            action = "rebase",
            source = "feature",
            sourceHash = new string('1', 40),
            target = "main",
            targetHash = IntegrationTestSupport.Hash(repo, "main"),
        };
        var good = new { stale.action, stale.source, sourceHash = IntegrationTestSupport.Hash(repo, "feature"), stale.target, stale.targetHash };

        var (moved, movedBody) = await api.PostAsync(Path(id, "integrate"), stale);
        var (unknownAction, _) = await api.PostAsync(Path(id, "integrate"), new { action = "squash", source = "feature", target = "main" });
        var (nothing, nothingBody) = await api.PostAsync(Path(id, "operation/abort"));
        await api.PostAsync(Path(id, "integrate"), good);
        var (aborted, _) = await api.PostAsync(Path(id, "operation/abort"));
        var (again, _) = await api.PostAsync(Path(id, "integrate"), good);
        var (unknownTab, _) = await api.PostAsync("/api/repositories/nope/integrate", good);

        Assert.Equal(HttpStatusCode.Conflict, moved);
        Assert.Equal("The branches changed; look again.", movedBody.GetProperty("error").GetString());
        Assert.Equal(HttpStatusCode.BadRequest, unknownAction);
        Assert.Equal(HttpStatusCode.Conflict, nothing);
        Assert.Equal("No merge or rebase is in progress.", nothingBody.GetProperty("error").GetString());
        Assert.Equal(HttpStatusCode.NoContent, aborted);
        Assert.Equal(HttpStatusCode.OK, again);
        Assert.Equal(HttpStatusCode.NotFound, unknownTab);
    }

    [Fact]
    public async Task A_pull_and_merge_that_stops_on_conflicts_finishes_with_the_conflicts_outcome_and_the_count()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "a.txt", content: "a\n");
        var origin = RemoteTestSupport.AddRemote(repo);
        repo.Run("push", "-q", "-u", "origin", "main");
        repo.Commit("local", "a.txt", content: "local\n");
        var clone = RemoteTestSupport.Clone(repo, origin, "elsewhere");
        RemoteTestSupport.CommitIn(repo, clone, "remote", "a.txt");
        repo.RunIn(clone, "push", "-q", "origin", "main");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;
        await using var live = await LiveClient.ConnectAsync(app, api.Cookie);

        var (status, _) = await api.PostAsync(Path(id, "sync"), new { kind = "pullMerge" });
        var finished = await live.NextAsync("SyncFinished");
        var (_, operation) = await api.GetAsync(Path(id, "operation"));

        Assert.Equal(HttpStatusCode.Accepted, status);
        Assert.Equal("pullMerge", finished.GetProperty("kind").GetString());
        Assert.Equal("conflicts", finished.GetProperty("outcome").GetString());
        Assert.Equal(1, finished.GetProperty("conflicted").GetInt32());
        Assert.Equal("merge", operation.GetProperty("kind").GetString());
    }
}
