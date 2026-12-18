using System.Net;

namespace ZeusApps.Git.Tests;

/// <summary>The two read-only endpoints for the files of a version: the target query fields and the error mapping.</summary>
public sealed class VersionFileEndpointTests
{
    private static async Task<(TestServer App, RepositoryApi Api, string Id)> OpenAsync(GitTestRepo repo)
    {
        var app = await TestServer.StartAsync(gitEnvironment: repo.BaseEnvironment());
        var api = await RepositoryApi.SignInAsync(app);
        return (app, api, await api.OpenAsync(repo.Path));
    }

    private static string Files(string id, string query, string? folder = null) =>
        $"/api/repositories/{id}/files?{query}" + (folder is null ? string.Empty : "&folder=" + Uri.EscapeDataString(folder));

    private static string Content(string id, string query, string path, bool force = false) =>
        $"/api/repositories/{id}/files/content?{query}&path={Uri.EscapeDataString(path)}" + (force ? "&force=true" : string.Empty);

    [Fact]
    public async Task A_folder_is_listed_for_each_kind_of_target_and_a_file_is_read_without_changes()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "src/a.txt", content: "alpha\n");
        var commit = repo.Commit("two", "top.txt", content: "top\n");
        repo.WriteFile("work.txt", "w\n");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        var (status, root) = await api.GetAsync(Files(id, $"kind=commit&hash={commit}"));
        var (_, inFolder) = await api.GetAsync(Files(id, $"kind=commit&hash={commit}", "src"));
        var (_, working) = await api.GetAsync(Files(id, "kind=unstaged"));
        var (_, staged) = await api.GetAsync(Files(id, "kind=staged"));
        var (_, compare) = await api.GetAsync(Files(id, $"kind=compare&base={commit}&other={commit}"));
        var (contentStatus, content) = await api.GetAsync(Content(id, $"kind=commit&hash={commit}", "src/a.txt"));

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal(["src:folder", "top.txt:file"], root.EnumerateArray().Select(e => e.GetProperty("name").GetString() + ":" + e.GetProperty("type").GetString()));
        Assert.Equal("src/a.txt", Assert.Single(inFolder.EnumerateArray()).GetProperty("path").GetString());
        Assert.Equal(["src", "top.txt", "work.txt"], working.EnumerateArray().Select(e => e.GetProperty("name").GetString()));
        Assert.Equal(["src", "top.txt"], staged.EnumerateArray().Select(e => e.GetProperty("name").GetString()));
        Assert.Equal(2, compare.GetArrayLength());
        Assert.Equal(HttpStatusCode.OK, contentStatus);
        Assert.Equal(("text", "unchanged", " "), (content.GetProperty("kind").GetString(), content.GetProperty("status").GetString(), content.GetProperty("kinds").GetString()));
        Assert.Equal(["alpha"], content.GetProperty("lines").EnumerateArray().Select(l => l.GetString()));
    }

    [Fact]
    public async Task A_refused_folder_path_or_target_is_a_400_a_missing_file_a_404_and_a_missing_commit_a_500_with_gits_message()
    {
        using var repo = new GitTestRepo();
        var commit = repo.Commit("one", "a.txt");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;
        var missing = new string('a', 40);

        var (dots, _) = await api.GetAsync(Files(id, $"kind=commit&hash={commit}", "../x"));
        var (rooted, _) = await api.GetAsync(Files(id, $"kind=commit&hash={commit}", "/x"));
        var (shortHash, _) = await api.GetAsync(Files(id, "kind=commit&hash=abc"));
        var (unknownKind, _) = await api.GetAsync(Files(id, "kind=branch"));
        var (pathDots, _) = await api.GetAsync(Content(id, $"kind=commit&hash={commit}", "../a.txt"));
        var (noPath, _) = await api.GetAsync($"/api/repositories/{id}/files/content?kind=commit&hash={commit}");
        var (notFound, notFoundBody) = await api.GetAsync(Content(id, $"kind=commit&hash={commit}", "b.txt"));
        var (gitFailed, gitFailedBody) = await api.GetAsync(Files(id, $"kind=commit&hash={missing}"));
        var (unknownRepository, _) = await api.GetAsync(Files("nope", "kind=staged"));

        Assert.All(new[] { dots, rooted, shortHash, unknownKind, pathDots, noPath }, status => Assert.Equal(HttpStatusCode.BadRequest, status));
        Assert.Equal(HttpStatusCode.NotFound, notFound);
        Assert.Contains("not in this version", notFoundBody.GetProperty("error").GetString());
        Assert.Equal(HttpStatusCode.InternalServerError, gitFailed);
        Assert.False(string.IsNullOrWhiteSpace(gitFailedBody.GetProperty("error").GetString()));
        Assert.Equal(HttpStatusCode.NotFound, unknownRepository);
    }
}
