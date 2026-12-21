using System.Net;
using System.Text.Json;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class RepositoryGraphEndpointTests
{
    private static async Task<(TestServer App, RepositoryApi Api, string Id)> OpenAsync(GitTestRepo repo)
    {
        // These endpoint tests drive refreshes through /check. Keep the operating-system watcher out of
        // the fixture so a real filesystem event cannot refresh the graph between assertions.
        var sources = new FakeChangeSources();
        var app = await TestServer.StartAsync(
            gitEnvironment: repo.BaseEnvironment(),
            configure: options => options with { ChangeSources = sources.Factory });
        var api = await RepositoryApi.SignInAsync(app);
        return (app, api, await api.OpenAsync(repo.Path));
    }

    private static string[] Strings(JsonElement array) => [.. array.EnumerateArray().Select(e => e.GetString()!)];

    [Fact]
    public async Task A_graph_page_has_rows_layout_labels_head_and_the_snapshot_version()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("first");
        repo.Run("tag", "v1");
        repo.Run("checkout", "-q", "-b", "feature");
        var side = repo.Commit("side", "side.txt");
        repo.Run("checkout", "-q", "main");
        repo.Commit("main work", "main.txt");
        var merge = repo.Merge("feature", "merge feature");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        var (status, page) = await api.GetAsync($"/api/repositories/{id}/graph?start=0&count=200");

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal(1, page.GetProperty("version").GetInt64());
        Assert.Equal(4, page.GetProperty("rowCount").GetInt32());
        Assert.Equal(0, page.GetProperty("headRow").GetInt32());
        Assert.Equal("main", page.GetProperty("head").GetProperty("branch").GetString());
        Assert.Equal(JsonValueKind.Null, page.GetProperty("linesAbove").ValueKind);
        var rows = page.GetProperty("rows").EnumerateArray().ToList();
        Assert.Equal(merge, rows[0].GetProperty("hash").GetString());
        Assert.Equal("author@example.com", rows[0].GetProperty("authorEmail").GetString());
        Assert.False(rows[0].TryGetProperty("parents", out var parents)); // the graph view does not read them; the summary has them
        Assert.Equal(["main"], rows[0].GetProperty("labels").EnumerateArray().Select(l => l.GetProperty("name").GetString()));
        Assert.True(rows[0].GetProperty("labels")[0].GetProperty("isHead").GetBoolean());
        Assert.Contains("feature", rows.Single(r => r.GetProperty("hash").GetString() == side).GetProperty("labels").EnumerateArray().Select(l => l.GetProperty("name").GetString()));
        Assert.Contains("v1", rows.Single(r => r.GetProperty("hash").GetString() == first).GetProperty("labels").EnumerateArray().Select(l => l.GetProperty("name").GetString()));
        var layout = page.GetProperty("layout").EnumerateArray().ToList();
        Assert.Equal(4, layout.Count);
        Assert.Equal([new LayoutLine(0, 0, 0, false).Packed, new LayoutLine(0, 1, 1, false).Packed], layout[0].GetProperty("lines").EnumerateArray().Select(line => line.GetInt32()));
        Assert.True(page.GetProperty("columnCount").GetInt32() >= 2);
    }

    [Fact]
    public async Task A_local_label_carries_its_upstream_only_when_both_are_at_the_same_commit()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var origin = repo.Sibling("origin.git");
        repo.RunIn(repo.Path, "init", "-q", "--bare", "-b", "main", origin);
        repo.Run("remote", "add", "origin", origin);
        repo.Run("push", "-q", "-u", "origin", "main");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        var (_, same) = await api.GetAsync($"/api/repositories/{id}/graph");
        var sameLabels = same.GetProperty("rows")[0].GetProperty("labels").EnumerateArray().ToList();
        repo.Commit("two");
        await api.PostAsync($"/api/repositories/{id}/check");
        var (_, apart) = await api.GetAsync($"/api/repositories/{id}/graph");
        var top = apart.GetProperty("rows")[0].GetProperty("labels").EnumerateArray().ToList();
        var below = apart.GetProperty("rows")[1].GetProperty("labels").EnumerateArray().ToList();

        var joined = Assert.Single(sameLabels);
        Assert.Equal(("main", "local", "origin/main"), (joined.GetProperty("name").GetString(), joined.GetProperty("kind").GetString(), joined.GetProperty("upstream").GetString()));
        Assert.Equal(JsonValueKind.Null, Assert.Single(top).GetProperty("upstream").ValueKind);
        Assert.Equal(("origin/main", "remote"), (Assert.Single(below).GetProperty("name").GetString(), below[0].GetProperty("kind").GetString()));
    }

    [Fact]
    public async Task A_page_that_does_not_start_at_the_top_carries_the_lines_of_the_row_above()
    {
        using var repo = new GitTestRepo();
        for (var i = 0; i < 5; i++)
        {
            repo.Commit($"commit {i}");
        }

        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        var (_, page) = await api.GetAsync($"/api/repositories/{id}/graph?start=2&count=2");

        Assert.Equal(2, page.GetProperty("start").GetInt32());
        Assert.Equal(2, page.GetProperty("rows").GetArrayLength());
        Assert.Equal(1, page.GetProperty("linesAbove").GetArrayLength());
        Assert.Equal(5, page.GetProperty("rowCount").GetInt32());
        var (_, past) = await api.GetAsync($"/api/repositories/{id}/graph?start=50&count=10");
        Assert.Equal(0, past.GetProperty("rows").GetArrayLength());
        Assert.Equal(HttpStatusCode.BadRequest, (await api.GetAsync($"/api/repositories/{id}/graph?start=-1")).Status);
    }

    [Fact]
    public async Task A_request_with_an_old_snapshot_version_gets_409_with_the_current_version()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;
        await api.GetAsync($"/api/repositories/{id}/graph");
        // The first read queues a baseline check. Let it finish before changing Git state so that
        // the initial read and its check cannot observe different points in the commit update.
        await app.Server.Repositories.Find(id)!.WhenIdleAsync();
        repo.Commit("two");
        await api.PostAsync($"/api/repositories/{id}/check");

        var (status, body) = await api.GetAsync($"/api/repositories/{id}/graph?version=1");
        var (okStatus, current) = await api.GetAsync($"/api/repositories/{id}/graph?version=2");

        Assert.Equal(HttpStatusCode.Conflict, status);
        Assert.Equal("staleSnapshot", body.GetProperty("code").GetString());
        Assert.Equal(2, body.GetProperty("currentVersion").GetInt64());
        Assert.Equal(2, body.GetProperty("rowCount").GetInt32());
        Assert.Equal(HttpStatusCode.OK, okStatus);
        Assert.Equal(2, current.GetProperty("rowCount").GetInt32());
    }

    [Fact]
    public async Task A_hash_is_looked_up_to_its_row_and_an_unknown_hash_gives_none()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        repo.Commit("two");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        var (_, found) = await api.GetAsync($"/api/repositories/{id}/graph/lookup?hash={first}");
        var (_, unknown) = await api.GetAsync($"/api/repositories/{id}/graph/lookup?hash={new string('a', 40)}");

        Assert.Equal(1, found.GetProperty("row").GetInt32());
        Assert.Equal(JsonValueKind.Null, unknown.GetProperty("row").ValueKind);
    }

    [Fact]
    public async Task Search_returns_sorted_row_indices_and_a_count()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.Commit("two\n\nthe needle is here");
        repo.Commit("three\n\nanother NEEDLE");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        var (_, hit) = await api.GetAsync($"/api/repositories/{id}/search?q=needle");
        var (_, miss) = await api.GetAsync($"/api/repositories/{id}/search?q=zzz");

        Assert.Equal(2, hit.GetProperty("count").GetInt32());
        Assert.Equal([0, 1], hit.GetProperty("rows").EnumerateArray().Select(e => e.GetInt32()));
        Assert.Equal(1, hit.GetProperty("version").GetInt64());
        Assert.Equal(0, miss.GetProperty("count").GetInt32());
    }

    [Fact]
    public async Task A_commit_summary_has_the_full_message_and_a_stash_summary_names_only_its_base_commit()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one\n\nbody of one");
        repo.WriteFile("file.txt", "changed\n");
        repo.WriteFile("new.txt", "untracked\n");
        var stash = repo.Stash("wip", GitTestRepo.At(10), untracked: true);
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        var (_, commit) = await api.GetAsync($"/api/repositories/{id}/commits/{first}");
        var (_, stashSummary) = await api.GetAsync($"/api/repositories/{id}/commits/{stash}");
        var (badStatus, _) = await api.GetAsync($"/api/repositories/{id}/commits/--output=x");

        Assert.Equal("one\n\nbody of one", commit.GetProperty("message").GetString());
        Assert.Equal("commit", commit.GetProperty("kind").GetString());
        Assert.Equal("author@example.com", commit.GetProperty("author").GetProperty("email").GetString());
        Assert.Equal("stash", stashSummary.GetProperty("kind").GetString());
        Assert.Equal("stash@{0}", stashSummary.GetProperty("stashName").GetString());
        Assert.Equal([first], Strings(stashSummary.GetProperty("parents")));
        Assert.Equal(HttpStatusCode.BadRequest, badStatus);
    }

    [Fact]
    public async Task The_sidebar_data_lists_branches_remotes_tags_stashes_and_worktrees()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        repo.Run("tag", "-a", "v1", "-m", "release");
        repo.Run("branch", "feature/a");
        var origin = repo.Sibling("origin.git");
        repo.RunIn(repo.Path, "init", "-q", "--bare", "-b", "main", origin);
        repo.Run("remote", "add", "origin", origin);
        repo.Run("push", "-q", "-u", "origin", "main");
        repo.Run("branch", "-q", "--set-upstream-to=origin/main", "feature/a");
        repo.Commit("two");
        repo.WriteFile("file.txt", "changed\n");
        repo.Stash("wip", GitTestRepo.At(10));
        var linked = repo.Sibling("linked");
        repo.Run("worktree", "add", "-q", linked, "-b", "linked-branch");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;
        var linkedId = await api.OpenAsync(linked);

        var (_, sidebar) = await api.GetAsync($"/api/repositories/{id}/references");

        var local = sidebar.GetProperty("local").EnumerateArray().ToList();
        var main = local.Single(b => b.GetProperty("name").GetString() == "main");
        Assert.Equal((true, 1, "origin/main"), (main.GetProperty("isHead").GetBoolean(), main.GetProperty("ahead").GetInt32(), main.GetProperty("upstream").GetString()));
        Assert.Contains("feature/a", local.Select(b => b.GetProperty("name").GetString()));
        Assert.Equal(JsonValueKind.Null, main.GetProperty("otherUpstream").ValueKind);
        Assert.Equal("origin/main", local.Single(b => b.GetProperty("name").GetString() == "feature/a").GetProperty("otherUpstream").GetString());
        var remote = sidebar.GetProperty("remotes").EnumerateArray().Single();
        Assert.Equal("origin", remote.GetProperty("name").GetString());
        Assert.Equal(["main"], remote.GetProperty("branches").EnumerateArray().Select(b => b.GetProperty("name").GetString()));
        Assert.Equal(first, sidebar.GetProperty("tags")[0].GetProperty("targetHash").GetString());
        Assert.Equal("stash@{0}", sidebar.GetProperty("stashes")[0].GetProperty("name").GetString());
        var worktrees = sidebar.GetProperty("worktrees").EnumerateArray().ToList();
        Assert.Equal(2, worktrees.Count);
        Assert.Equal(linkedId, worktrees.Single(w => w.GetProperty("branch").GetString() == "linked-branch").GetProperty("tabId").GetString());
        Assert.True(worktrees.Single(w => w.GetProperty("branch").GetString() == "main").GetProperty("isCurrent").GetBoolean());
    }

    [Fact]
    public async Task The_status_endpoint_gives_the_counts()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.WriteFile("untracked.txt", "x\n");
        repo.WriteFile("file.txt", "edited\n");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        var (_, status) = await api.GetAsync($"/api/repositories/{id}/status");

        Assert.Equal((1, 1, 0, true), (status.GetProperty("modified").GetInt32(), status.GetProperty("added").GetInt32(), status.GetProperty("deleted").GetInt32(), status.GetProperty("hasChanges").GetBoolean()));
    }

    [Fact]
    public async Task A_stash_row_sends_a_dashed_packed_line_and_the_line_above_a_later_page_is_packed_too()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.Commit("two");
        repo.WriteFile("file.txt", "stashed\n");
        repo.Stash("wip", GitTestRepo.At(60));
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        var (_, first) = await api.GetAsync($"/api/repositories/{id}/graph?start=0&count=1");
        var (_, second) = await api.GetAsync($"/api/repositories/{id}/graph?start=1&count=1");

        Assert.Equal("stash", first.GetProperty("rows")[0].GetProperty("kind").GetString());
        var stashLine = new LayoutLine(first.GetProperty("layout")[0].GetProperty("lines")[0].GetInt32());
        Assert.True(stashLine.Dashed);
        Assert.Equal(stashLine.Packed, second.GetProperty("linesAbove")[0].GetInt32());
    }

    [Fact]
    public async Task An_unknown_tab_is_not_found()
    {
        await using var app = await TestServer.StartAsync();
        var api = await RepositoryApi.SignInAsync(app);

        Assert.Equal(HttpStatusCode.NotFound, (await api.GetAsync("/api/repositories/nothing/graph")).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await api.PostAsync("/api/repositories/nothing/check")).Status);
    }
}
