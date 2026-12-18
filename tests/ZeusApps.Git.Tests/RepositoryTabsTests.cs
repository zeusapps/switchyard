using System.Net;
using System.Text.Json;
using ZeusApps.Git.Repositories;
using ZeusApps.Git.Server.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class RepositoryTabsTests
{
    private static Task<TestServer> StartAsync(GitTestRepo repo, Func<ZeusApps.Git.Server.LocalServerOptions, ZeusApps.Git.Server.LocalServerOptions>? configure = null, Action<string>? seed = null) =>
        TestServer.StartAsync(gitEnvironment: repo.BaseEnvironment(), seedPreferences: seed, configure: configure);

    private static string[] Names(JsonElement list) => [.. list.GetProperty("tabs").EnumerateArray().Select(tab => tab.GetProperty("name").GetString()!)];

    private static GitTestRepo NewRepo(string name)
    {
        var repo = new GitTestRepo();
        repo.Commit(name);
        return repo;
    }

    [Fact]
    public async Task Choosing_a_folder_by_path_opens_a_tab_that_becomes_active_and_shows_its_graph()
    {
        using var repo = NewRepo("one");
        await using var app = await StartAsync(repo);
        var api = await RepositoryApi.SignInAsync(app);

        var id = await api.OpenAsync(repo.Path);
        var (_, list) = await api.GetAsync("/api/repositories");
        var (status, page) = await api.GetAsync($"/api/repositories/{id}/graph");

        Assert.Equal(id, list.GetProperty("activeId").GetString());
        Assert.Equal(["repo"], Names(list));
        Assert.Equal("ready", list.GetProperty("tabs")[0].GetProperty("state").GetString());
        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal(1, page.GetProperty("rowCount").GetInt32());
    }

    [Fact]
    public async Task A_subfolder_opens_the_top_folder_of_its_working_tree()
    {
        using var repo = NewRepo("one");
        Directory.CreateDirectory(Path.Combine(repo.Path, "src", "deep"));
        await using var app = await StartAsync(repo);
        var api = await RepositoryApi.SignInAsync(app);

        await api.OpenAsync(Path.Combine(repo.Path, "src", "deep"));

        var (_, list) = await api.GetAsync("/api/repositories");
        Assert.True(RepositoryPath.AreSame(GitTestRepo.Real(repo.Path), list.GetProperty("tabs")[0].GetProperty("path").GetString()));
    }

    [Fact]
    public async Task Opening_a_working_tree_that_has_a_tab_activates_it_and_adds_no_second_tab()
    {
        using var first = NewRepo("one");
        using var second = NewRepo("two");
        await using var app = await StartAsync(first);
        var api = await RepositoryApi.SignInAsync(app);
        var firstId = await api.OpenAsync(first.Path);
        await api.OpenAsync(second.Path);

        var (_, again) = await api.PostAsync("/api/repositories", new { path = first.Path });

        Assert.Equal("alreadyOpen", again.GetProperty("outcome").GetString());
        Assert.Equal(firstId, again.GetProperty("id").GetString());
        var (_, list) = await api.GetAsync("/api/repositories");
        Assert.Equal(2, list.GetProperty("tabs").GetArrayLength());
        Assert.Equal(firstId, list.GetProperty("activeId").GetString());
    }

    [Fact]
    public async Task A_folder_that_cannot_be_opened_adds_no_tab_and_says_why()
    {
        using var repo = new GitTestRepo();
        var bare = repo.Sibling("bare.git");
        repo.RunIn(repo.Path, "init", "-q", "--bare", bare);
        var plain = repo.Sibling("plain");
        Directory.CreateDirectory(plain);
        await using var app = await StartAsync(repo);
        var api = await RepositoryApi.SignInAsync(app);

        var (_, notRepo) = await api.PostAsync("/api/repositories", new { path = plain });
        var (_, bareResult) = await api.PostAsync("/api/repositories", new { path = bare });
        var (_, missing) = await api.PostAsync("/api/repositories", new { path = repo.Sibling("nowhere") });

        Assert.Equal(("refused", "notARepository"), (notRepo.GetProperty("outcome").GetString(), notRepo.GetProperty("refusal").GetString()));
        Assert.Equal(RepositoryOpener.NotARepositoryMessage, notRepo.GetProperty("message").GetString());
        Assert.Equal("bareOrGitFolder", bareResult.GetProperty("refusal").GetString());
        Assert.Equal("folderMissing", missing.GetProperty("refusal").GetString());
        Assert.Equal(0, (await api.GetAsync("/api/repositories")).Body.GetProperty("tabs").GetArrayLength());
    }

    [Fact]
    public async Task Git_s_own_message_is_shown_when_git_refuses_the_repository()
    {
        using var repo = new GitTestRepo();
        var broken = repo.Sibling("broken");
        Directory.CreateDirectory(broken);
        File.WriteAllText(Path.Combine(broken, ".git"), "gitdir: ../does-not-exist\n");
        await using var app = await StartAsync(repo);
        var api = await RepositoryApi.SignInAsync(app);

        var (_, result) = await api.PostAsync("/api/repositories", new { path = broken });

        Assert.Equal("gitFailed", result.GetProperty("refusal").GetString());
        Assert.StartsWith("fatal:", result.GetProperty("message").GetString());
    }

    [Fact]
    public async Task A_relative_path_is_refused_by_the_endpoint()
    {
        using var repo = NewRepo("one");
        await using var app = await StartAsync(repo);
        var api = await RepositoryApi.SignInAsync(app);

        var (status, _) = await api.PostAsync("/api/repositories", new { path = "relative/folder" });

        Assert.Equal(HttpStatusCode.BadRequest, status);
    }

    [Fact]
    public async Task The_folder_dialog_opens_the_chosen_folder_and_cancel_opens_nothing()
    {
        using var repo = NewRepo("one");
        string? choice = repo.Path;
        await using var app = await StartAsync(repo, options => options with { PickFolder = _ => Task.FromResult<string?>(choice) });
        var api = await RepositoryApi.SignInAsync(app);

        var (_, chosen) = await api.PostAsync("/api/repositories/dialog");
        choice = null;
        var (_, cancelled) = await api.PostAsync("/api/repositories/dialog");

        Assert.Equal("opened", chosen.GetProperty("outcome").GetString());
        Assert.Equal("cancelled", cancelled.GetProperty("outcome").GetString());
        var (_, list) = await api.GetAsync("/api/repositories");
        Assert.Equal(1, list.GetProperty("tabs").GetArrayLength());
        Assert.Equal(chosen.GetProperty("id").GetString(), list.GetProperty("activeId").GetString());
    }

    [Fact]
    public async Task Without_a_dialog_callback_the_endpoint_says_the_dialog_is_not_available()
    {
        await using var app = await TestServer.StartAsync();
        var api = await RepositoryApi.SignInAsync(app);

        var (status, body) = await api.PostAsync("/api/repositories/dialog");

        Assert.Equal(HttpStatusCode.NotImplemented, status);
        Assert.Equal("The folder dialog is not available.", body.GetProperty("error").GetString());
    }

    [Fact]
    public async Task Tabs_switch_close_and_reorder_and_the_neighbour_takes_over_a_closed_active_tab()
    {
        using var repo = NewRepo("one");
        using var b = NewRepo("two");
        using var c = NewRepo("three");
        await using var app = await StartAsync(repo);
        var api = await RepositoryApi.SignInAsync(app);
        var idA = await api.OpenAsync(repo.Path);
        var idB = await api.OpenAsync(b.Path);
        var idC = await api.OpenAsync(c.Path);

        await api.PostAsync($"/api/repositories/{idA}/activate");
        var (_, reordered) = await api.PutAsync("/api/repositories/order", new { ids = new[] { idC, idA, idB } });
        var (badStatus, _) = await api.PutAsync("/api/repositories/order", new { ids = new[] { idC, idA } });
        var (_, afterClose) = await api.DeleteAsync($"/api/repositories/{idA}");

        Assert.Equal([idC, idA, idB], reordered.GetProperty("tabs").EnumerateArray().Select(tab => tab.GetProperty("id").GetString()));
        Assert.Equal(HttpStatusCode.BadRequest, badStatus);
        Assert.Equal(idB, afterClose.GetProperty("activeId").GetString());
        Assert.Equal([idC, idB], afterClose.GetProperty("tabs").EnumerateArray().Select(tab => tab.GetProperty("id").GetString()));
        Assert.Equal(HttpStatusCode.NotFound, (await api.DeleteAsync($"/api/repositories/{idA}")).Status);
    }

    [Fact]
    public async Task Two_tabs_with_the_same_folder_name_are_told_apart_by_their_parent_folder()
    {
        using var first = new GitTestRepo();
        first.Commit("one");
        using var second = new GitTestRepo();
        second.Commit("two");
        await using var app = await StartAsync(first);
        var api = await RepositoryApi.SignInAsync(app);
        await api.OpenAsync(first.Path);
        await api.OpenAsync(second.Path);

        var (_, list) = await api.GetAsync("/api/repositories");

        var tabs = list.GetProperty("tabs").EnumerateArray().ToList();
        Assert.Equal(tabs[0].GetProperty("name").GetString(), tabs[1].GetProperty("name").GetString());
        Assert.NotEqual(tabs[0].GetProperty("parentName").GetString(), tabs[1].GetProperty("parentName").GetString());
    }

    [Fact]
    public async Task The_tabs_are_saved_in_preferences_and_unknown_fields_survive()
    {
        using var repo = NewRepo("one");
        await using var app = await StartAsync(repo, seed: file => File.WriteAllText(file, """{"theme":"dark","futureSetting":{"a":1}}"""));
        var api = await RepositoryApi.SignInAsync(app);

        await api.OpenAsync(repo.Path);

        var saved = JsonDocument.Parse(File.ReadAllText(app.PreferencesFile)).RootElement;
        Assert.True(RepositoryPath.AreSame(GitTestRepo.Real(repo.Path), saved.GetProperty("openRepositories")[0].GetString()));
        Assert.Equal(saved.GetProperty("openRepositories")[0].GetString(), saved.GetProperty("activeRepository").GetString());
        Assert.Equal(1, saved.GetProperty("futureSetting").GetProperty("a").GetInt32());
        Assert.Equal("dark", saved.GetProperty("theme").GetString());
    }

    [Fact]
    public async Task Remembered_tabs_open_again_at_start_with_a_missing_folder_and_a_git_error_as_states_of_their_own()
    {
        using var repo = NewRepo("one");
        var gone = repo.Sibling("gone");
        var plain = repo.Sibling("plain");
        Directory.CreateDirectory(plain);
        var paths = new[] { gone, repo.Path, plain };
        await using var app = await StartAsync(repo, seed: file => File.WriteAllText(file, JsonSerializer.Serialize(new
        {
            openRepositories = paths,
            activeRepository = repo.Path,
        })));
        var api = await RepositoryApi.SignInAsync(app);

        var (_, list) = await api.GetAsync("/api/repositories");

        var tabs = list.GetProperty("tabs").EnumerateArray().ToList();
        Assert.Equal(["missing", "ready", "error"], tabs.Select(tab => tab.GetProperty("state").GetString()));
        Assert.Equal("The folder no longer exists.", tabs[0].GetProperty("message").GetString());
        Assert.Equal(RepositoryOpener.NotARepositoryMessage, tabs[2].GetProperty("message").GetString());
        Assert.Equal(tabs[1].GetProperty("id").GetString(), list.GetProperty("activeId").GetString());
        var (status, body) = await api.GetAsync($"/api/repositories/{tabs[0].GetProperty("id").GetString()}/graph");
        Assert.Equal(HttpStatusCode.Conflict, status);
        Assert.Equal("missing", body.GetProperty("state").GetString());
    }

    [Fact]
    public async Task The_remembered_active_tab_is_found_by_the_path_that_was_saved_not_the_one_git_reports()
    {
        // A folder inside the working tree opens as the top folder, as a symbolic link to the folder does on macOS: the saved spelling and the opened one differ.
        using var repo = NewRepo("one");
        var inside = Path.Combine(repo.Path, "src");
        Directory.CreateDirectory(inside);
        var plain = repo.Sibling("plain");
        Directory.CreateDirectory(plain);
        await using var app = await StartAsync(repo, seed: file => File.WriteAllText(file, JsonSerializer.Serialize(new
        {
            openRepositories = new[] { plain, inside },
            activeRepository = inside,
        })));
        var api = await RepositoryApi.SignInAsync(app);

        var (_, list) = await api.GetAsync("/api/repositories");

        var tabs = list.GetProperty("tabs").EnumerateArray().ToList();
        Assert.Equal(["error", "ready"], tabs.Select(tab => tab.GetProperty("state").GetString()));
        Assert.Equal(tabs[1].GetProperty("id").GetString(), list.GetProperty("activeId").GetString());
    }

    [Fact]
    public async Task The_tab_list_is_pushed_over_the_live_connection_after_every_change_and_to_a_new_connection()
    {
        using var repo = NewRepo("one");
        await using var app = await StartAsync(repo);
        var api = await RepositoryApi.SignInAsync(app);
        await using var live = await LiveClient.ConnectAsync(app, api.Cookie);
        Assert.Equal(0, (await live.NextAsync("RepositoriesChanged")).GetProperty("tabs").GetArrayLength());

        var id = await api.OpenAsync(repo.Path);
        var opened = await live.NextAsync("RepositoriesChanged");
        await api.DeleteAsync($"/api/repositories/{id}");
        var closed = await live.NextAsync("RepositoriesChanged");

        Assert.Equal(id, opened.GetProperty("activeId").GetString());
        Assert.Equal(0, closed.GetProperty("tabs").GetArrayLength());
    }

    [Fact]
    public async Task Sidebar_state_and_the_labels_width_are_saved_per_repository_and_validated()
    {
        using var repo = NewRepo("one");
        await using var app = await StartAsync(repo);
        var api = await RepositoryApi.SignInAsync(app);
        var id = await api.OpenAsync(repo.Path);

        var (putStatus, _) = await api.PutAsync($"/api/repositories/{id}/sidebar-state", new { collapsedSections = new[] { "tags" }, collapsedFolders = new[] { "feature" } });
        var (_, state) = await api.GetAsync($"/api/repositories/{id}/sidebar-state");
        var (badStatus, _) = await api.PutAsync($"/api/repositories/{id}/sidebar-state", new { collapsedSections = new[] { "tags" } });
        var (widthStatus, _) = await api.PutAsync("/api/preferences", new { labelsWidth = 310 });
        var (_, preferences) = await api.GetAsync("/api/preferences");
        var (tooSmall, _) = await api.PutAsync("/api/preferences", new { labelsWidth = 5 });

        Assert.Equal(HttpStatusCode.OK, putStatus);
        Assert.Equal(["tags"], state.GetProperty("collapsedSections").EnumerateArray().Select(e => e.GetString()));
        Assert.Equal(HttpStatusCode.BadRequest, badStatus);
        Assert.Equal(HttpStatusCode.OK, widthStatus);
        Assert.Equal(310, preferences.GetProperty("labelsWidth").GetInt32());
        Assert.Equal(HttpStatusCode.BadRequest, tooSmall);
    }

    [Fact]
    public async Task The_file_list_mode_the_diff_layout_and_whitespace_setting_are_saved_and_validated()
    {
        using var repo = NewRepo("one");
        await using var app = await StartAsync(repo);
        var api = await RepositoryApi.SignInAsync(app);

        var (saved, _) = await api.PutAsync("/api/preferences", new { fileListMode = "tree", diffLayout = "sideBySide", ignoreWhitespace = true, markdownView = "source" });
        var (_, preferences) = await api.GetAsync("/api/preferences");
        var (allSaved, _) = await api.PutAsync("/api/preferences", new { fileListMode = "all" });
        var (_, withAll) = await api.GetAsync("/api/preferences");
        var (badMode, _) = await api.PutAsync("/api/preferences", new { fileListMode = "grid" });
        var (badLayout, _) = await api.PutAsync("/api/preferences", new { diffLayout = "split" });
        var (badMarkdownView, _) = await api.PutAsync("/api/preferences", new { markdownView = "html" });

        Assert.Equal(HttpStatusCode.OK, saved);
        Assert.Equal("tree", preferences.GetProperty("fileListMode").GetString());
        Assert.Equal("sideBySide", preferences.GetProperty("diffLayout").GetString());
        Assert.True(preferences.GetProperty("ignoreWhitespace").GetBoolean());
        Assert.Equal("source", preferences.GetProperty("markdownView").GetString());
        Assert.Equal(HttpStatusCode.OK, allSaved);
        Assert.Equal("all", withAll.GetProperty("fileListMode").GetString());
        Assert.Equal(HttpStatusCode.BadRequest, badMode);
        Assert.Equal(HttpStatusCode.BadRequest, badLayout);
        Assert.Equal(HttpStatusCode.BadRequest, badMarkdownView);
    }

    [Fact]
    public async Task Repository_endpoints_refuse_a_request_without_the_credential()
    {
        using var repo = NewRepo("one");
        await using var app = await StartAsync(repo);
        var api = await RepositoryApi.SignInAsync(app);
        var id = await api.OpenAsync(repo.Path);

        foreach (var path in new[] { "/api/repositories", $"/api/repositories/{id}/graph", $"/api/repositories/{id}/references", $"/api/repositories/{id}/status", $"/api/repositories/{id}/search?q=a" })
        {
            Assert.Equal(HttpStatusCode.Unauthorized, (await app.GetAsync(path)).StatusCode);
        }

        using var open = new HttpRequestMessage(HttpMethod.Post, "/api/repositories") { Content = System.Net.Http.Json.JsonContent.Create(new { path = repo.Path }) };
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.SendAsync(open)).StatusCode);
        Assert.Single(app.Server.Repositories.Tabs);
    }

    private static async Task<(TestServer App, RepositoryApi Api, string Plain)> StartWithRefusedFolderAsync(GitTestRepo repo)
    {
        var plain = repo.Sibling("plain");
        Directory.CreateDirectory(plain);
        var app = await TestServer.StartAsync(gitEnvironment: repo.BaseEnvironment());
        var outcome = await app.Server.OpenFolderAsync(plain);
        Assert.Equal(OpenOutcomeKind.Refused, outcome.Kind);
        return (app, await RepositoryApi.SignInAsync(app), plain);
    }

    [Fact]
    public async Task A_folder_from_outside_that_cannot_be_opened_reaches_the_interface_on_connect_and_again_until_confirmed()
    {
        using var repo = new GitTestRepo(init: false);
        var (app, api, plain) = await StartWithRefusedFolderAsync(repo);
        await using var _ = app;

        await using (var first = await LiveClient.ConnectAsync(app, api.Cookie))
        {
            var failure = await first.NextAsync("RepositoryOpenFailed");
            Assert.Equal(plain, failure.GetProperty("path").GetString());
            Assert.Equal(RepositoryOpener.NotARepositoryMessage, failure.GetProperty("message").GetString());
        }

        await using (var second = await LiveClient.ConnectAsync(app, api.Cookie))
        {
            Assert.Equal(plain, (await second.NextAsync("RepositoryOpenFailed")).GetProperty("path").GetString());
            await second.InvokeAsync("ConfirmOpenFailed", plain);
        }

        using var good = new GitTestRepo();
        good.Commit("one");
        await using var third = await LiveClient.ConnectAsync(app, api.Cookie);
        await third.NextAsync("RepositoriesChanged");
        await app.Server.OpenFolderAsync(good.Path);
        var seen = await third.ReadThroughAsync("RepositoriesChanged");
        Assert.DoesNotContain(seen, message => message.Target == "RepositoryOpenFailed");
    }

    [Fact]
    public async Task A_later_successful_open_does_not_clear_an_unconfirmed_refusal()
    {
        using var repo = new GitTestRepo(init: false);
        var (app, api, plain) = await StartWithRefusedFolderAsync(repo);
        await using var _ = app;
        using var good = new GitTestRepo();
        good.Commit("one");
        await app.Server.OpenFolderAsync(good.Path);

        await using var live = await LiveClient.ConnectAsync(app, api.Cookie);

        Assert.Equal(plain, (await live.NextAsync("RepositoryOpenFailed")).GetProperty("path").GetString());
    }

    [Fact]
    public async Task A_refusal_from_the_endpoint_keeps_its_http_answer_and_sends_no_open_failed_message()
    {
        using var repo = new GitTestRepo(init: false);
        var plain = repo.Sibling("plain");
        Directory.CreateDirectory(plain);
        await using var app = await TestServer.StartAsync(gitEnvironment: repo.BaseEnvironment());
        var api = await RepositoryApi.SignInAsync(app);

        var (_, result) = await api.PostAsync("/api/repositories", new { path = plain });
        await using var live = await LiveClient.ConnectAsync(app, api.Cookie);
        await live.NextAsync("RepositoriesChanged");
        using var good = new GitTestRepo();
        good.Commit("one");
        await app.Server.OpenFolderAsync(good.Path);

        Assert.Equal("refused", result.GetProperty("outcome").GetString());
        Assert.DoesNotContain(await live.ReadThroughAsync("RepositoriesChanged"), message => message.Target == "RepositoryOpenFailed");
    }
}
