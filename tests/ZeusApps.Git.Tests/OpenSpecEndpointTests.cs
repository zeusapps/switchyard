using System.Net;
using System.Text.Json;

namespace ZeusApps.Git.Tests;

/// <summary>The endpoints of the OpenSpec folder: a tab with and without it, the refusals, and the setting of its place.</summary>
public sealed class OpenSpecEndpointTests
{
    private static async Task<(TestServer App, RepositoryApi Api, string Id)> OpenAsync(GitTestRepo repo)
    {
        var app = await TestServer.StartAsync(gitEnvironment: repo.BaseEnvironment());
        var api = await RepositoryApi.SignInAsync(app);
        return (app, api, await api.OpenAsync(repo.Path));
    }

    [Fact]
    public async Task A_tab_gives_its_folder_or_says_that_it_has_none_and_a_path_that_leaves_it_is_refused()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "a.txt");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;
        var url = $"/api/repositories/{id}/openspec";

        var (noneStatus, none) = await api.GetAsync(url);
        var (noFolder, _) = await api.GetAsync(url + "/files");
        repo.WriteFile("openspec/changes/dep-123/proposal.md", "why\n");
        repo.WriteFile("openspec/changes/dep-123/tasks.md", "## 1. Start\n- [ ] a\n");
        var (status, body) = await api.GetAsync(url);
        var (_, listed) = await api.GetAsync(url + "/files?folder=changes%2Fdep-123");
        var (_, content) = await api.GetAsync(url + "/files/content?path=changes%2Fdep-123%2Fproposal.md");

        Assert.Equal((HttpStatusCode.OK, JsonValueKind.Null, JsonValueKind.Null), (noneStatus, none.GetProperty("folder").ValueKind, none.GetProperty("setting").ValueKind));
        Assert.Equal(HttpStatusCode.NotFound, noFolder);
        Assert.Equal(HttpStatusCode.OK, status);
        var folder = body.GetProperty("folder");
        var change = Assert.Single(folder.GetProperty("changes").EnumerateArray());
        Assert.Equal(("openspec", false, 0, 0), (folder.GetProperty("path").GetString(), folder.GetProperty("linked").GetBoolean(), folder.GetProperty("specs").GetInt32(), folder.GetProperty("archived").GetInt32()));
        Assert.Equal(("dep-123", "changes/dep-123", 0, 1, "1. Start"), (change.GetProperty("name").GetString(), change.GetProperty("path").GetString(), change.GetProperty("done").GetInt32(), change.GetProperty("total").GetInt32(), change.GetProperty("nextHeading").GetString()));
        Assert.Equal(["changes/dep-123/proposal.md:file", "changes/dep-123/tasks.md:file"], listed.EnumerateArray().Select(e => e.GetProperty("path").GetString() + ":" + e.GetProperty("type").GetString()));
        Assert.Equal(("unchanged", "openspec/changes/dep-123/proposal.md", JsonValueKind.Null), (content.GetProperty("status").GetString(), content.GetProperty("path").GetString(), content.GetProperty("hash").ValueKind));
        foreach (var path in new[] { "../a.txt", "changes/../../a.txt", ".git/config", "/a.txt" })
        {
            var escaped = Uri.EscapeDataString(path);
            Assert.Equal((path, HttpStatusCode.BadRequest), (path, (await api.GetAsync($"{url}/files?folder={escaped}")).Status));
            Assert.Equal((path, HttpStatusCode.BadRequest), (path, (await api.GetAsync($"{url}/files/content?path={escaped}")).Status));
        }

        Assert.Equal(HttpStatusCode.BadRequest, (await api.GetAsync(url + "/files/content")).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await api.GetAsync(url + "/files/content?path=changes%2Fnone.md")).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await api.GetAsync("/api/repositories/nope/openspec")).Status);
    }

    [Fact]
    public async Task The_place_is_set_and_cleared_and_one_that_leaves_the_checkout_is_refused_with_nothing_written()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "docs/openspec/specs/x/spec.md");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;
        var url = $"/api/repositories/{id}/openspec";
        var config = File.ReadAllText(Path.Combine(repo.Path, ".git", "config"));
        var status = repo.Run("status", "--porcelain", "--ignored");

        var (set, stored) = await api.PutAsync(url + "/place", new { place = "docs/openspec" });
        var (refused, why) = await api.PutAsync(url + "/place", new { place = "../plans" });
        var (_, after) = await api.GetAsync(url);
        var (nothing, _) = await api.PutAsync(url + "/place", new { place = "none/there" });
        var (_, empty) = await api.GetAsync(url);
        var (cleared, _) = await api.PutAsync(url + "/place", new { place = (string?)null });
        var (_, back) = await api.GetAsync(url);

        Assert.Equal((HttpStatusCode.OK, "docs/openspec"), (set, stored.GetProperty("place").GetString()));
        Assert.Equal(HttpStatusCode.BadRequest, refused);
        Assert.Contains("inside the checkout", why.GetProperty("error").GetString());
        Assert.Equal(("docs/openspec", "docs/openspec"), (after.GetProperty("setting").GetString(), after.GetProperty("folder").GetProperty("path").GetString()));
        Assert.Equal((HttpStatusCode.OK, "none/there", JsonValueKind.Null), (nothing, empty.GetProperty("setting").GetString(), empty.GetProperty("folder").ValueKind));
        Assert.Equal((HttpStatusCode.OK, JsonValueKind.Null, JsonValueKind.Null), (cleared, back.GetProperty("setting").ValueKind, back.GetProperty("folder").ValueKind));
        Assert.Equal((config, status), (File.ReadAllText(Path.Combine(repo.Path, ".git", "config")), repo.Run("status", "--porcelain", "--ignored")));
    }
}
