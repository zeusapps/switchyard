using System.Net;
using System.Net.Http.Json;
using System.Text;

namespace ZeusApps.Git.Tests;

public sealed class WriteEndpointTests
{
    private static async Task<(TestServer App, RepositoryApi Api, string Id)> OpenAsync(GitTestRepo repo)
    {
        var app = await TestServer.StartAsync(gitEnvironment: repo.BaseEnvironment());
        var api = await RepositoryApi.SignInAsync(app);
        return (app, api, await api.OpenAsync(repo.Path));
    }

    [Fact]
    public async Task Stage_unstage_and_discard_take_paths_in_a_JSON_body()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "a.txt", content: "a\n");
        repo.WriteFile("a.txt", "changed\n");
        repo.WriteFile("fresh.txt", "x\n");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        Assert.Equal(HttpStatusCode.NoContent, (await api.PostAsync($"/api/repositories/{id}/stage", new { paths = new[] { "a.txt", "fresh.txt" } })).Status);
        Assert.Equal("a.txt\nfresh.txt", repo.Run("diff", "--cached", "--name-only").ReplaceLineEndings("\n"));
        Assert.Equal(HttpStatusCode.NoContent, (await api.PostAsync($"/api/repositories/{id}/unstage", new { paths = new[] { "a.txt" } })).Status);
        Assert.Equal("fresh.txt", repo.Run("diff", "--cached", "--name-only"));
        Assert.Equal(HttpStatusCode.NoContent, (await api.PostAsync($"/api/repositories/{id}/discard", new { paths = new[] { "a.txt" } })).Status);
        Assert.Equal("a\n", File.ReadAllText(Path.Combine(repo.Path, "a.txt")));
    }

    [Fact]
    public async Task A_refused_path_is_a_400_and_git_s_failure_is_a_409_with_its_message()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.WriteFile("fresh.txt", "x\n");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        Assert.Equal(HttpStatusCode.BadRequest, (await api.PostAsync($"/api/repositories/{id}/stage", new { paths = new[] { "../outside.txt" } })).Status);
        Assert.Equal(HttpStatusCode.BadRequest, (await api.PostAsync($"/api/repositories/{id}/stage", new { paths = Array.Empty<string>() })).Status);
        Assert.Equal(HttpStatusCode.BadRequest, (await api.PostAsync($"/api/repositories/{id}/stage", new { })).Status);
        Assert.Equal(HttpStatusCode.BadRequest, (await api.PostAsync($"/api/repositories/{id}/stage", new { path = "fresh.txt", lines = new[] { 0 } })).Status);

        var lockFile = Path.Combine(repo.Path, ".git", "index.lock");
        File.WriteAllText(lockFile, string.Empty);
        var (status, body) = await api.PostAsync($"/api/repositories/{id}/stage", new { paths = new[] { "fresh.txt" } });
        File.Delete(lockFile);

        Assert.Equal(HttpStatusCode.Conflict, status);
        Assert.Contains("index.lock", body.GetProperty("error").GetString());
    }

    [Fact]
    public async Task A_write_needs_the_credential_and_a_JSON_content_type()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.WriteFile("fresh.txt", "x\n");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        using var anonymous = new HttpRequestMessage(HttpMethod.Post, $"/api/repositories/{id}/stage") { Content = JsonContent.Create(new { paths = new[] { "fresh.txt" } }) };
        using var form = new HttpRequestMessage(HttpMethod.Post, $"/api/repositories/{id}/stage")
        {
            Content = new StringContent("paths=fresh.txt", Encoding.UTF8, "application/x-www-form-urlencoded"),
        };
        using var anonymousResponse = await app.SendAsync(anonymous);
        using var formResponse = await app.SendAsync(form, api.Cookie);
        using var foreign = new HttpRequestMessage(HttpMethod.Post, $"/api/repositories/{id}/stage") { Content = JsonContent.Create(new { paths = new[] { "fresh.txt" } }) };
        using var foreignResponse = await app.SendAsync(foreign, api.Cookie, request => request.Headers.Add("Sec-Fetch-Site", "cross-site"));

        Assert.Equal(HttpStatusCode.Unauthorized, anonymousResponse.StatusCode);
        Assert.True(formResponse.StatusCode >= HttpStatusCode.BadRequest, "A form is not a JSON body: " + formResponse.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, foreignResponse.StatusCode);
        Assert.Equal(string.Empty, repo.Run("diff", "--cached", "--name-only"));
    }

    [Fact]
    public async Task Lines_are_staged_with_the_hash_that_the_diff_came_with_and_a_changed_file_is_a_409()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "f.txt", content: "a\nb\n");
        repo.WriteFile("f.txt", "A\nB\n");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;
        var (_, diff) = await api.GetAsync($"/api/repositories/{id}/changes/diff?kind=unstaged&path=f.txt");
        var hash = diff.GetProperty("hash").GetString();
        Assert.Matches("^[0-9a-f]{64}$", hash);

        var (staged, _) = await api.PostAsync($"/api/repositories/{id}/stage", new { path = "f.txt", hash, lines = new[] { 1, 3 } });
        Assert.Equal(HttpStatusCode.NoContent, staged);
        Assert.Equal("a\nB\n", repo.Run("show", ":f.txt").ReplaceLineEndings("\n") + "\n");

        var (stale, body) = await api.PostAsync($"/api/repositories/{id}/stage", new { path = "f.txt", hash, lines = new[] { 0 } });
        Assert.Equal(HttpStatusCode.Conflict, stale);
        Assert.Equal("The file changed; look again.", body.GetProperty("error").GetString());
    }

    [Fact]
    public async Task Commit_returns_the_new_hash_and_the_state_and_pushed_endpoints_answer()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.WriteFile("a.txt", "a\n");
        repo.Run("add", "--", "a.txt");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        var (status, body) = await api.PostAsync($"/api/repositories/{id}/commit", new { message = "Add a", amend = false });
        var (_, state) = await api.GetAsync($"/api/repositories/{id}/commit/state");
        var (_, pushed) = await api.GetAsync($"/api/repositories/{id}/commit/pushed");
        var (refusedStatus, refused) = await api.PostAsync($"/api/repositories/{id}/commit", new { message = "Nothing", amend = false });

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal(repo.Run("rev-parse", "HEAD"), body.GetProperty("hash").GetString());
        Assert.Equal("Add a", state.GetProperty("lastMessage").GetString());
        Assert.True(state.GetProperty("hasCommit").GetBoolean());
        Assert.Empty(pushed.GetProperty("branches").EnumerateArray());
        Assert.Equal(HttpStatusCode.Conflict, refusedStatus);
        Assert.Equal("Nothing is staged.", refused.GetProperty("error").GetString());
    }

    [Fact]
    public async Task A_write_for_an_unknown_tab_is_a_404()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var (app, api, _) = await OpenAsync(repo);
        await using var _ = app;

        Assert.Equal(HttpStatusCode.NotFound, (await api.PostAsync("/api/repositories/nope/stage", new { paths = new[] { "a.txt" } })).Status);
    }
}
