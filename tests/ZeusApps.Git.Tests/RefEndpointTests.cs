using System.Net;
using System.Text.Json;

namespace ZeusApps.Git.Tests;

/// <summary>The quick-write endpoints of step 8 and that the lists are current when each request returns (task 1.5).</summary>
public sealed class RefEndpointTests
{
    private static async Task<(TestServer App, RepositoryApi Api, string Id, LiveClient Live)> OpenAsync(GitTestRepo repo)
    {
        var fakes = new FakeChangeSources();
        var app = await TestServer.StartAsync(gitEnvironment: repo.BaseEnvironment(), configure: options => options with { ChangeSources = fakes.Factory });
        var api = await RepositoryApi.SignInAsync(app);
        var live = await LiveClient.ConnectAsync(app, api.Cookie);
        var id = await api.OpenAsync(repo.Path);
        // The interface reads the lists first; a write after that is what the tab brings up to date.
        Assert.Equal(HttpStatusCode.OK, (await api.GetAsync($"/api/repositories/{id}/references")).Status);
        return (app, api, id, live);
    }

    private static string Path(string id, string rest) => $"/api/repositories/{id}/{rest}";

    [Fact]
    public async Task The_name_and_lost_commit_reads_answer_with_the_reason_and_the_count()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.Run("switch", "-q", "-c", "topic");
        repo.Commit("two");
        var tip = repo.Commit("three");
        repo.Run("switch", "-q", "main");
        var (app, api, id, live) = await OpenAsync(repo);
        await using var _ = app;
        await using var __ = live;

        var (_, bad) = await api.GetAsync(Path(id, "ref-name?kind=branch&name=bad..name"));
        var (_, taken) = await api.GetAsync(Path(id, "ref-name?kind=branch&name=topic"));
        var (_, fine) = await api.GetAsync(Path(id, "ref-name?kind=tag&name=v1.0"));
        var (kindStatus, _) = await api.GetAsync(Path(id, "ref-name?kind=other&name=x"));
        var (lostStatus, lost) = await api.GetAsync(Path(id, $"branches/lost?name=topic&hash={tip}"));
        var (staleStatus, stale) = await api.GetAsync(Path(id, $"branches/lost?name=topic&hash={new string('1', 40)}"));

        Assert.False(bad.GetProperty("valid").GetBoolean());
        Assert.False(string.IsNullOrEmpty(bad.GetProperty("reason").GetString()));
        Assert.True(taken.GetProperty("exists").GetBoolean());
        Assert.True(fine.GetProperty("valid").GetBoolean());
        Assert.False(fine.GetProperty("exists").GetBoolean());
        Assert.Equal(HttpStatusCode.BadRequest, kindStatus);
        Assert.Equal(HttpStatusCode.OK, lostStatus);
        Assert.Equal(2, lost.GetProperty("count").GetInt32());
        Assert.Equal(["three", "two"], lost.GetProperty("subjects").EnumerateArray().Select(subject => subject.GetString()));
        Assert.Equal(HttpStatusCode.Conflict, staleStatus);
        Assert.Equal("The branches changed; look again.", stale.GetProperty("error").GetString());
    }

    [Fact]
    public async Task A_refused_name_is_a_400_or_409_with_the_message_and_a_write_for_an_unknown_tab_is_a_404()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        var (app, api, id, live) = await OpenAsync(repo);
        await using var _ = app;
        await using var __ = live;

        var (invalid, _) = await api.PostAsync(Path(id, "branches"), new { name = "bad..name", hash = first });
        var (missing, _) = await api.PostAsync(Path(id, "branches"), new { hash = first });
        var (exists, body) = await api.PostAsync(Path(id, "branches"), new { name = "main", hash = first });
        var (unknown, _) = await api.PostAsync("/api/repositories/nope/branches", new { name = "x", hash = first });

        Assert.Equal(HttpStatusCode.BadRequest, invalid);
        Assert.Equal(HttpStatusCode.BadRequest, missing);
        Assert.Equal(HttpStatusCode.Conflict, exists);
        Assert.Contains("already exists", body.GetProperty("error").GetString());
        Assert.Equal(HttpStatusCode.NotFound, unknown);
    }

    [Fact]
    public async Task Every_write_returns_after_the_sidebar_the_graph_and_the_status_are_current_and_is_announced_as_the_app_s_own()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one", "a.txt", content: "a\n");
        var (app, api, id, live) = await OpenAsync(repo);
        await using var _ = app;
        await using var __ = live;

        async Task<JsonElement> SidebarAsync() => (await api.GetAsync(Path(id, "references"))).Body;
        async Task<JsonElement> GraphAsync() => (await api.GetAsync(Path(id, "graph?start=0&count=50"))).Body;
        async Task<JsonElement> StatusAsync() => (await api.GetAsync(Path(id, "status"))).Body;

        // Create and check out a branch.
        Assert.Equal(HttpStatusCode.NoContent, (await api.PostAsync(Path(id, "branches"), new { name = "feature/login", hash = first, checkout = true })).Status);
        var sidebar = await SidebarAsync();
        Assert.Equal("feature/login", sidebar.GetProperty("head").GetProperty("branch").GetString());
        Assert.Contains(sidebar.GetProperty("local").EnumerateArray(), branch => branch.GetProperty("name").GetString() == "feature/login" && branch.GetProperty("isHead").GetBoolean());
        Assert.Contains(
            (await GraphAsync()).GetProperty("rows")[0].GetProperty("labels").EnumerateArray(),
            label => label.GetProperty("name").GetString() == "feature/login" && label.GetProperty("isHead").GetBoolean());
        var notice = await live.NextAsync("RepositoryChanged");
        Assert.True(notice.GetProperty("summary").GetProperty("ownWrite").GetBoolean());
        Assert.Contains("sidebar", notice.GetProperty("parts").EnumerateArray().Select(part => part.GetString()));

        // Stash, then pop it.
        repo.WriteFile("a.txt", "changed\n");
        repo.WriteFile("fresh.txt", "untracked\n");
        Assert.Equal(HttpStatusCode.NoContent, (await api.PostAsync(Path(id, "stashes"), new { message = "half-done login" })).Status);
        Assert.False((await StatusAsync()).GetProperty("hasChanges").GetBoolean());
        sidebar = await SidebarAsync();
        var stash = Assert.Single(sidebar.GetProperty("stashes").EnumerateArray());
        Assert.Contains("half-done login", stash.GetProperty("message").GetString());
        Assert.Contains((await GraphAsync()).GetProperty("rows").EnumerateArray(), row => row.GetProperty("kind").GetString() == "stash");

        var hash = stash.GetProperty("hash").GetString();
        Assert.Equal(HttpStatusCode.NoContent, (await api.PostAsync(Path(id, "stashes/pop"), new { index = 0, hash })).Status);
        Assert.True((await StatusAsync()).GetProperty("hasChanges").GetBoolean());
        Assert.Empty((await SidebarAsync()).GetProperty("stashes").EnumerateArray());

        // Tag, rename, check out, delete.
        Assert.Equal(HttpStatusCode.NoContent, (await api.PostAsync(Path(id, "tags"), new { name = "v1.0", hash = first, message = "First" })).Status);
        Assert.Contains((await SidebarAsync()).GetProperty("tags").EnumerateArray(), tag => tag.GetProperty("name").GetString() == "v1.0");
        Assert.Equal(HttpStatusCode.NoContent, (await api.PostAsync(Path(id, "tags/delete"), new { name = "v1.0", hash = first })).Status);
        Assert.Empty((await SidebarAsync()).GetProperty("tags").EnumerateArray());
        repo.Run("stash", "push", "-q", "-u");
        Assert.Equal(HttpStatusCode.NoContent, (await api.PostAsync(Path(id, "branches/checkout"), new { name = "main", hash = first })).Status);
        Assert.Equal("main", (await SidebarAsync()).GetProperty("head").GetProperty("branch").GetString());
        Assert.Equal(HttpStatusCode.NoContent, (await api.PostAsync(Path(id, "branches/rename"), new { name = "feature/login", hash = first, newName = "feature/signin" })).Status);
        Assert.Contains((await SidebarAsync()).GetProperty("local").EnumerateArray(), branch => branch.GetProperty("name").GetString() == "feature/signin");
        Assert.Equal(HttpStatusCode.NoContent, (await api.PostAsync(Path(id, "branches/delete"), new { name = "feature/signin", hash = first })).Status);
        Assert.DoesNotContain((await SidebarAsync()).GetProperty("local").EnumerateArray(), branch => branch.GetProperty("name").GetString() == "feature/signin");
    }
}
