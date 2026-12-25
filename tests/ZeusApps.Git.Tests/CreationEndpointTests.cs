using System.Net;
using System.Text.Json;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>New worktree and the links of the working folder through the server.</summary>
public sealed class CreationEndpointTests
{
    private static string? Text(JsonElement element, string name) => element.GetProperty(name).GetString();

    private static async Task<JsonElement> CreateAsync(RepositoryApi api, string tab, string name, params string[] links)
    {
        var (status, check) = await api.GetAsync($"/api/repositories/{tab}/worktrees/new/name?name={Uri.EscapeDataString(name)}");
        Assert.Equal(HttpStatusCode.OK, status);
        (status, var created) = await api.PostAsync(
            $"/api/repositories/{tab}/worktrees",
            new { name, action = Text(check, "action"), commit = Text(check, "commit"), links });
        Assert.Equal(HttpStatusCode.OK, status);
        return created;
    }

    private static async Task<JsonElement[]> LinksAsync(RepositoryApi api, string tab)
    {
        var (status, read) = await api.GetAsync($"/api/repositories/{tab}/worktrees/new/links");
        Assert.Equal(HttpStatusCode.OK, status);
        return [.. read.EnumerateArray()];
    }

    [Fact]
    public async Task A_new_worktree_is_the_active_tab_and_its_links_are_chosen_again_after_a_restart()
    {
        using var repo = new RemovalRepo();
        var source = repo.AddWorktree("source");
        repo.Junction(Path.Combine(source, "openspec"), repo.Shared);
        var saved = Path.Combine(repo.Root, "saved-preferences.json");
        await using (var app = await TestServer.StartAsync(gitEnvironment: repo.Git.BaseEnvironment()))
        {
            var api = await RepositoryApi.SignInAsync(app);
            var tab = await api.OpenAsync(repo.Main);
            var offered = Assert.Single(await LinksAsync(api, tab));
            Assert.False(offered.GetProperty("selected").GetBoolean());

            var created = await CreateAsync(api, tab, "ABC-123", Text(offered, "id")!);

            Assert.Equal("created", Text(created, "outcome"));
            var (_, list) = await api.GetAsync("/api/repositories");
            Assert.Equal(Text(created, "tabId"), Text(list, "activeId"));
            Assert.True(RepositoryPath.AreSame(repo.NewFolder("ABC-123"), Text(created, "path")));
            Assert.True(Directory.Exists(Path.Combine(repo.NewFolder("ABC-123"), "openspec")));
            File.Copy(app.PreferencesFile, saved);
        }

        await using var again = await TestServer.StartAsync(gitEnvironment: repo.Git.BaseEnvironment(), seedPreferences: file => File.Copy(saved, file));
        var second = await RepositoryApi.SignInAsync(again);
        var reopened = await second.OpenAsync(repo.Main);
        Assert.True(Assert.Single(await LinksAsync(second, reopened)).GetProperty("selected").GetBoolean());
        // Unchosen once, it stays unchosen.
        await CreateAsync(second, reopened, "next");
        Assert.False(Assert.Single(await LinksAsync(second, reopened)).GetProperty("selected").GetBoolean());
    }

    [Fact]
    public async Task A_folder_below_a_link_gets_the_worktree_its_tab_and_its_links_and_can_be_removed()
    {
        using var repo = new RemovalRepo();
        var source = repo.AddWorktree("source");
        repo.Junction(Path.Combine(source, "openspec"), repo.Shared);
        var disk = Path.Combine(repo.Root, "other-disk");
        Directory.CreateDirectory(disk);
        repo.Junction(Path.Combine(repo.Root, "repo-worktrees"), disk);
        var real = Path.Combine(disk, "far");
        await using var app = await TestServer.StartAsync(gitEnvironment: repo.Git.BaseEnvironment());
        var api = await RepositoryApi.SignInAsync(app);
        var main = await api.OpenAsync(repo.Main);
        var offered = Assert.Single(await LinksAsync(api, main));

        var created = await CreateAsync(api, main, "far", Text(offered, "id")!);

        Assert.Equal("created", Text(created, "outcome"));
        Assert.Empty(created.GetProperty("linksNotMade").EnumerateArray());
        Assert.True(Directory.Exists(Path.Combine(real, "openspec")));
        // The answer, the tab and git's list name one folder, the real one.
        var path = Text(created, "path")!;
        Assert.True(RepositoryPath.AreSame(real, path));
        var (_, list) = await api.GetAsync("/api/repositories");
        var tabs = list.GetProperty("tabs").EnumerateArray().ToDictionary(tab => Text(tab, "id")!);
        var tab = Text(created, "tabId")!;
        Assert.Equal(tab, Text(list, "activeId"));
        Assert.True(RepositoryPath.AreSame(real, Text(tabs[tab], "path")));
        Assert.Equal(Text(tabs[main], "group"), Text(tabs[tab], "group"));

        var (_, question) = await api.GetAsync($"/api/repositories/{main}/worktrees/removal?path={Uri.EscapeDataString(path)}");
        var (_, answer) = await api.PostAsync($"/api/repositories/{main}/worktrees/remove", new { items = new[] { new { path = repo.Inside(path), token = Text(question, "token") } } });

        Assert.Equal("removed", Text(Assert.Single(answer.GetProperty("results").EnumerateArray()), "outcome"));
        Assert.False(Directory.Exists(real));
        Assert.False(repo.Lists(real));
        Assert.True(File.Exists(Path.Combine(repo.Shared, "plan.md")));
    }

    [Fact]
    public async Task The_target_of_a_link_of_the_working_folder_is_opened_and_no_other_path()
    {
        using var repo = new RemovalRepo();
        repo.Junction(Path.Combine(repo.Main, "docs"), repo.Shared);
        var opened = new List<string>();
        await using var app = await TestServer.StartAsync(
            gitEnvironment: repo.Git.BaseEnvironment(),
            configure: options => options with { OpenInEditor = (path, _) => { opened.Add(path); return Task.CompletedTask; } });
        var api = await RepositoryApi.SignInAsync(app);
        var tab = await api.OpenAsync(repo.Main);
        var (_, links) = await api.GetAsync($"/api/repositories/{tab}/links");

        var (good, _) = await api.PostAsync($"/api/repositories/{tab}/links/open", new { path = "docs" });
        var statuses = new List<HttpStatusCode>();
        foreach (var path in new[] { "src", "docs/plan.md", "docs/deep", "../shared", repo.Shared })
        {
            statuses.Add((await api.PostAsync($"/api/repositories/{tab}/links/open", new { path })).Status);
        }

        var link = Assert.Single(links.EnumerateArray());
        Assert.Equal(("docs", false, true), (Text(link, "path"), link.GetProperty("missing").GetBoolean(), link.GetProperty("folder").GetBoolean()));
        Assert.Equal(HttpStatusCode.NoContent, good);
        Assert.All(statuses, status => Assert.Equal(HttpStatusCode.Conflict, status));
        Assert.Equal(repo.Shared + Path.DirectorySeparatorChar, Assert.Single(opened), RepositoryPath.Comparer);
    }

    [Fact]
    public async Task A_fetch_of_one_remote_does_not_fail_on_another_one()
    {
        using var repo = new RemovalRepo();
        RemoteTestSupport.AddRemote(repo.Git);
        repo.Git.Run("push", "-q", "origin", "main");
        repo.Git.Run("remote", "add", "broken", Path.Combine(repo.Root, "nowhere"));
        var (open, _) = await OpenRepository.OpenAsync(repo.Git.Client, repo.Main);

        var one = await open!.SyncAsync(new SyncRequest(SyncKind.Fetch) { Remote = "origin" }, null, CancellationToken.None);
        var all = await open.SyncAsync(new SyncRequest(SyncKind.Fetch), null, CancellationToken.None);

        Assert.NotEqual(SyncOutcomeKind.Failed, one.Kind);
        Assert.Equal(SyncOutcomeKind.Failed, all.Kind);
    }
}
