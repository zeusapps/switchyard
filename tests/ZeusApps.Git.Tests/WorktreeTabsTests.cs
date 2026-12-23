using System.Net;
using System.Text.Json;
using ZeusApps.Git.Repositories;
using ZeusApps.Git.Server.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>Worktree tabs with real git: grouping, order, removed worktrees, marks and the read of the worktrees' changes.</summary>
public sealed class WorktreeTabsTests
{
    private sealed class Fixture : IAsyncDisposable
    {
        private Fixture(TestServer app, RepositoryApi api, LiveClient live, FakeChangeSources sources)
        {
            App = app;
            Api = api;
            Live = live;
            Sources = sources;
        }

        public TestServer App { get; }

        public RepositoryApi Api { get; }

        public LiveClient Live { get; }

        public FakeChangeSources Sources { get; }

        public static async Task<Fixture> StartAsync(GitTestRepo repo, string? preferences = null)
        {
            var sources = new FakeChangeSources();
            var app = await TestServer.StartAsync(
                gitEnvironment: repo.BaseEnvironment(),
                seedPreferences: preferences is null ? null : file => File.WriteAllText(file, preferences),
                configure: options => options with { ChangeSources = sources.Factory });
            var api = await RepositoryApi.SignInAsync(app);
            var live = await LiveClient.ConnectAsync(app, api.Cookie);
            return new Fixture(app, api, live, sources);
        }

        public RepositoryTab Tab(string id) => App.Server.Repositories.Find(id)!;

        /// <summary>Opens a folder and waits for the tab's own first read, so that no git runs in it when the test removes it.</summary>
        public async Task<string> OpenAndReadAsync(string folder)
        {
            var id = await Api.OpenAsync(folder);
            await Tab(id).GetSnapshotAsync(CancellationToken.None);
            await Tab(id).WhenIdleAsync();
            return id;
        }

        public async Task<JsonElement[]> TabsAsync() =>
            [.. (await Api.GetAsync("/api/repositories")).Body.GetProperty("tabs").EnumerateArray()];

        /// <summary>Reads pushed tab lists until one fits.</summary>
        public async Task<JsonElement[]> PushedAsync(Func<JsonElement[], bool> fits)
        {
            while (true)
            {
                JsonElement[] tabs = [.. (await Live.NextAsync("RepositoriesChanged")).GetProperty("tabs").EnumerateArray()];
                if (fits(tabs))
                {
                    return tabs;
                }
            }
        }

        /// <summary>Raises a change in a worktree and waits for the check that it starts.</summary>
        public async Task ChangeAsync(string id, string folder)
        {
            Sources.For(folder).Raise(null);
            App.Time.Advance(TimeSpan.FromMilliseconds(300));
            await Tab(id).WhenIdleAsync();
        }

        public async ValueTask DisposeAsync()
        {
            await Live.DisposeAsync();
            await App.DisposeAsync();
        }
    }

    private static string Text(JsonElement tab, string name) => tab.GetProperty(name).GetString()!;

    private static string[] ShortNames(JsonElement[] tabs) => [.. tabs.Select(tab => Text(tab, "shortName"))];

    private static int? Changed(JsonElement tab) =>
        tab.GetProperty("changedFiles") is { ValueKind: JsonValueKind.Number } number ? number.GetInt32() : null;

    private static GitTestRepo NewRepo()
    {
        var repo = new GitTestRepo();
        repo.Commit("one");
        return repo;
    }

    private static string AddWorktree(GitTestRepo repo, string name, string? folder = null)
    {
        folder ??= repo.Sibling(name);
        repo.Run("worktree", "add", "-q", folder, "-b", name);
        return folder;
    }

    [Fact]
    public async Task Tabs_of_one_repository_stay_together_after_open_reorder_and_close()
    {
        using var repo = NewRepo();
        using var other = NewRepo();
        var first = AddWorktree(repo, "repo-first");
        var second = AddWorktree(repo, "second");
        await using var fixture = await Fixture.StartAsync(repo);
        var firstId = await fixture.Api.OpenAsync(first);
        var otherId = await fixture.Api.OpenAsync(other.Path);
        var secondId = await fixture.Api.OpenAsync(second);
        var mainId = await fixture.Api.OpenAsync(repo.Path);

        var tabs = await fixture.TabsAsync();
        Assert.Equal([mainId, firstId, secondId, otherId], tabs.Select(tab => Text(tab, "id")));
        Assert.Equal(["Main", "first", "second", "repo"], ShortNames(tabs));
        Assert.Equal("repo", Text(tabs[0], "groupName"));
        Assert.Equal(Text(tabs[0], "group"), Text(tabs[2], "group"));
        Assert.Equal(JsonValueKind.Null, tabs[3].GetProperty("group").ValueKind);

        var (status, list) = await fixture.Api.PutAsync("/api/repositories/order", new { ids = new[] { otherId, secondId, mainId, firstId } });
        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal([otherId, mainId, secondId, firstId], list.GetProperty("tabs").EnumerateArray().Select(tab => Text(tab, "id")));

        await fixture.Api.DeleteAsync($"/api/repositories/{secondId}");
        await fixture.Api.DeleteAsync($"/api/repositories/{firstId}");
        Assert.All(await fixture.TabsAsync(), tab => Assert.Equal(JsonValueKind.Null, tab.GetProperty("group").ValueKind));
    }

    [Fact]
    public async Task Remembered_tabs_that_are_apart_are_shown_together_and_only_open_tabs_are_remembered()
    {
        using var repo = NewRepo();
        using var other = NewRepo();
        var linked = AddWorktree(repo, "linked");
        // Preferences of an older version: no repositories of the tabs, and an entry of a tab that is not open any more.
        var older = JsonSerializer.Serialize(new
        {
            openRepositories = new[] { linked, other.Path, repo.Path },
            tabRepositories = new Dictionary<string, object> { [repo.Sibling("closed")] = new { commonFolder = repo.Path, mainWorktree = repo.Path }, ["x"] = new { } },
        });
        await using var fixture = await Fixture.StartAsync(repo, older);

        var tabs = await fixture.TabsAsync();
        var saved = fixture.App.Preferences.Current;

        Assert.Equal(["Main", "linked", "repo"], ShortNames(tabs));
        Assert.Equal(tabs.Select(tab => Text(tab, "path")), saved.OpenRepositories);
        Assert.Equal(saved.OpenRepositories.Order(), saved.TabRepositories!.Keys.Order());
        Assert.True(RepositoryPath.AreSame(saved.OpenRepositories[0], saved.TabRepositories[saved.OpenRepositories[1]].MainWorktree));

        await fixture.Api.DeleteAsync($"/api/repositories/{Text(tabs[1], "id")}");
        Assert.Equal(2, fixture.App.Preferences.Current.TabRepositories!.Count);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task A_worktree_removed_while_its_tab_is_open_is_reported_and_its_leftover_never_opens_the_repository_around_it(bool halfway)
    {
        using var repo = NewRepo();
        // Inside the main worktree, as agents place them, so git run in a leftover folder would find the main repository.
        var linked = AddWorktree(repo, "linked", Path.Combine(repo.Path, "trees", "linked"));
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.Api.OpenAsync(linked);
        await fixture.Api.GetAsync($"/api/repositories/{id}/graph");
        await fixture.Tab(id).WhenIdleAsync();

        if (halfway)
        {
            File.Delete(Path.Combine(linked, ".git"));
        }
        else
        {
            repo.Run("worktree", "remove", linked);
        }

        await fixture.ChangeAsync(id, linked);
        var check = await fixture.Api.PostAsync($"/api/repositories/{id}/check");

        var tab = Assert.Single(await fixture.TabsAsync());
        Assert.Equal(HttpStatusCode.OK, check.Status);
        Assert.Equal(("removed", RepositoryTab.RemovedMessage), (Text(tab, "state"), Text(tab, "message")));
        Assert.Equal((halfway, true), (tab.GetProperty("filesLeft").GetBoolean(), tab.GetProperty("canOpenMain").GetBoolean()));
        Assert.Equal(("linked", "repo"), (Text(tab, "shortName"), Text(tab, "groupName")));
        Assert.Null(Changed(tab));
        Assert.True(RepositoryPath.AreSame(GitTestRepo.Real(repo.Path), fixture.App.Preferences.Current.TabRepositories!.Values.Single().MainWorktree));
    }

    [Fact]
    public async Task A_write_to_a_worktree_that_was_just_removed_is_refused_and_reaches_no_other_repository()
    {
        using var repo = NewRepo();
        var linked = AddWorktree(repo, "linked", Path.Combine(repo.Path, "trees", "linked"));
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndReadAsync(linked);
        File.Delete(Path.Combine(linked, ".git"));
        var before = repo.Run("status", "--porcelain", "--untracked-files=all");

        // No event yet: the request itself has to notice.
        var (status, body) = await fixture.Api.PostAsync($"/api/repositories/{id}/stage", new { paths = new[] { "file.txt" } });

        Assert.Equal(HttpStatusCode.Conflict, status);
        Assert.Equal("removed", Text(body, "state"));
        Assert.Equal(before, repo.Run("status", "--porcelain", "--untracked-files=all"));
    }

    [Fact]
    public async Task A_worktree_removed_while_the_app_was_closed_keeps_its_group_and_becomes_ready_again_when_it_is_back()
    {
        using var repo = NewRepo();
        var linked = AddWorktree(repo, "linked", Path.Combine(repo.Path, "trees", "linked"));
        string preferences;
        await using (var first = await Fixture.StartAsync(repo))
        {
            await first.OpenAndReadAsync(repo.Path);
            await first.OpenAndReadAsync(linked);
            preferences = File.ReadAllText(first.App.PreferencesFile);
        }

        repo.Run("worktree", "remove", linked);
        Directory.CreateDirectory(linked);
        await using var fixture = await Fixture.StartAsync(repo, preferences);

        var tabs = await fixture.TabsAsync();
        Assert.Equal(["ready", "removed"], tabs.Select(tab => Text(tab, "state")));
        Assert.Equal(["Main", "linked"], ShortNames(tabs));
        Assert.False(tabs[1].GetProperty("filesLeft").GetBoolean());

        repo.Run("worktree", "add", "-q", linked, "linked");
        var id = Text(tabs[1], "id");
        await fixture.Api.PostAsync($"/api/repositories/{id}/check");

        Assert.Equal(TabState.Ready, fixture.Tab(id).State);
        Assert.Equal(2, (await fixture.TabsAsync()).Length);
    }

    [Fact]
    public async Task Opening_the_main_worktree_from_a_removed_tab_closes_that_tab()
    {
        using var repo = NewRepo();
        using var other = NewRepo();
        var linked = AddWorktree(repo, "linked");
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndReadAsync(linked);
        await fixture.Api.OpenAsync(other.Path);

        var (early, _) = await fixture.Api.PostAsync($"/api/repositories/{id}/open-main");
        repo.Run("worktree", "remove", linked);
        await fixture.Api.PostAsync($"/api/repositories/{id}/check");
        var (status, outcome) = await fixture.Api.PostAsync($"/api/repositories/{id}/open-main");

        Assert.Equal(HttpStatusCode.Conflict, early);
        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal("opened", Text(outcome, "outcome"));
        var (_, list) = await fixture.Api.GetAsync("/api/repositories");
        var tabs = list.GetProperty("tabs").EnumerateArray().ToArray();
        Assert.Equal(["repo", "repo"], ShortNames(tabs));
        Assert.Equal(Text(outcome, "id"), Text(list, "activeId"));
        Assert.Equal(Text(outcome, "id"), Text(tabs[0], "id"));
    }

    [Fact]
    public async Task A_removed_worktree_of_a_main_worktree_that_is_gone_offers_no_main_worktree()
    {
        using var repo = NewRepo();
        var linked = AddWorktree(repo, "linked");
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndReadAsync(linked);

        // Without the main repository the worktree's .git file leads nowhere.
        Directory.Move(Path.Combine(repo.Path, ".git"), repo.Sibling("moved"));
        await fixture.Api.PostAsync($"/api/repositories/{id}/check");
        var (status, outcome) = await fixture.Api.PostAsync($"/api/repositories/{id}/open-main");

        var tab = Assert.Single(await fixture.TabsAsync());
        Assert.Equal("removed", Text(tab, "state"));
        Assert.False(tab.GetProperty("canOpenMain").GetBoolean());
        Assert.Equal((HttpStatusCode.OK, "refused"), (status, Text(outcome, "outcome")));
        Directory.Move(repo.Sibling("moved"), Path.Combine(repo.Path, ".git"));
    }

    [Fact]
    public async Task After_the_start_each_tab_gets_its_number_unasked_and_the_list_is_pushed_only_when_a_number_changes()
    {
        using var repo = NewRepo();
        var linked = AddWorktree(repo, "linked");
        var clean = AddWorktree(repo, "clean");
        File.WriteAllText(Path.Combine(linked, "file.txt"), "edited\n");
        File.WriteAllText(Path.Combine(linked, "new.txt"), "new\n");
        await using var fixture = await Fixture.StartAsync(repo, JsonSerializer.Serialize(new { openRepositories = new[] { repo.Path, linked, clean } }));
        var tabs = await fixture.PushedAsync(pushed => pushed.All(tab => Changed(tab) is not null));
        var ids = tabs.Select(tab => Text(tab, "id")).ToArray();

        Assert.Equal([0, 2, 0], tabs.Select(tab => Changed(tab)!.Value));
        foreach (var tabId in ids)
        {
            await fixture.Tab(tabId).WhenIdleAsync();
        }

        await fixture.Live.DrainAsync();

        // Another edit of a file that is already counted changes no number.
        File.WriteAllText(Path.Combine(linked, "file.txt"), "edited again, and longer\n");
        await fixture.ChangeAsync(ids[1], linked);
        await fixture.Api.PostAsync($"/api/repositories/{ids[0]}/activate");
        var seen = await fixture.Live.ReadThroughAsync("RepositoriesChanged");
        Assert.Equal(["RepositoryChanged", "RepositoriesChanged"], seen.Select(message => message.Target));

        repo.RunIn(linked, "add", "-A");
        repo.RunIn(linked, "commit", "-q", "-m", "all");
        await fixture.ChangeAsync(ids[1], linked);
        tabs = await fixture.PushedAsync(pushed => Changed(pushed[1]) == 0);
    }

    [Fact]
    public async Task A_tab_that_was_opened_and_not_shown_gets_its_number_unasked()
    {
        using var repo = NewRepo();
        var linked = AddWorktree(repo, "linked");
        File.WriteAllText(Path.Combine(linked, "new.txt"), "new\n");
        await using var fixture = await Fixture.StartAsync(repo);
        var linkedId = await fixture.Api.OpenAsync(linked);
        await fixture.Api.OpenAsync(repo.Path);

        var tabs = await fixture.PushedAsync(pushed => pushed.Length == 2 && pushed.All(tab => Changed(tab) is not null));
        Assert.Equal(1, Changed(tabs.Single(tab => Text(tab, "id") == linkedId)));
    }

    [Fact]
    public async Task The_changes_of_the_worktrees_are_read_without_writing_an_index_and_a_missing_folder_is_skipped()
    {
        using var repo = NewRepo();
        var linked = AddWorktree(repo, "linked", Path.Combine(repo.Path, "trees", "linked"));
        var gone = AddWorktree(repo, "gone");
        var leftover = AddWorktree(repo, "leftover", Path.Combine(repo.Path, "trees", "leftover"));
        File.WriteAllText(Path.Combine(linked, "new.txt"), "new\n");
        // Git would like to refresh the index for a file with a newer time and the same content.
        File.SetLastWriteTimeUtc(Path.Combine(linked, "file.txt"), DateTime.UtcNow.AddMinutes(10));
        foreach (var file in Directory.EnumerateFiles(gone, "*", SearchOption.AllDirectories))
        {
            File.SetAttributes(file, FileAttributes.Normal);
        }

        Directory.Delete(gone, recursive: true);
        File.Delete(Path.Combine(leftover, ".git"));
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.Api.OpenAsync(repo.Path);
        // The tab's own first read is over, so its number is there.
        await fixture.PushedAsync(pushed => pushed.Length == 1 && Changed(pushed[0]) is not null);
        var index = Path.Combine(repo.Path, ".git", "worktrees", "linked", "index");
        var before = File.ReadAllBytes(index);

        var (status, body) = await fixture.Api.GetAsync($"/api/repositories/{id}/worktrees/changes");

        Assert.Equal(HttpStatusCode.OK, status);
        var counts = body.GetProperty("worktrees").EnumerateArray().ToDictionary(entry => Path.GetFileName(Text(entry, "path")), Changed);
        Assert.Equal(1, counts["linked"]);
        Assert.Null(counts["gone"]);
        Assert.Null(counts["leftover"]);
        Assert.Equal(fixture.Tab(id).ChangedFiles, counts["repo"]);
        Assert.Equal(before, File.ReadAllBytes(index));

        // A worktree with a tab answers with the tab's number, also when the tab has none: its changed folder is not read.
        var linkedId = await fixture.Api.OpenAsync(linked);
        await fixture.PushedAsync(pushed => pushed.Length == 2 && pushed.All(tab => Changed(tab) is not null));
        await fixture.Tab(linkedId).WhenIdleAsync();
        fixture.Tab(linkedId).MarkError("unknown");

        (_, body) = await fixture.Api.GetAsync($"/api/repositories/{id}/worktrees/changes");

        Assert.Null(Changed(body.GetProperty("worktrees").EnumerateArray().Single(entry => Path.GetFileName(Text(entry, "path")) == "linked")));
    }

    private static int? Color(JsonElement tab) =>
        tab.GetProperty("groupColor") is { ValueKind: JsonValueKind.Number } number ? number.GetInt32() : null;

    [Fact]
    public async Task Each_project_gets_a_color_of_its_own_and_keeps_the_chosen_one_after_its_tabs_were_closed()
    {
        using var repo = NewRepo();
        using var other = NewRepo();
        var linked = AddWorktree(repo, "linked");
        var second = AddWorktree(other, "second");
        string preferences;
        await using (var first = await Fixture.StartAsync(repo))
        {
            var id = await first.OpenAndReadAsync(linked);
            await first.OpenAndReadAsync(second);
            var tabs = await first.TabsAsync();
            Assert.Equal([0, 1], tabs.Select(tab => Color(tab)!.Value));
            Assert.True(RepositoryPath.AreSame(GitTestRepo.Real(repo.Path), Text(tabs[0], "mainPath")));

            var (refused, _) = await first.Api.PutAsync($"/api/repositories/{id}/group-color", new { color = 8 });
            var (status, list) = await first.Api.PutAsync($"/api/repositories/{id}/group-color", new { color = 5 });
            Assert.Equal((HttpStatusCode.BadRequest, HttpStatusCode.OK), (refused, status));
            Assert.Equal(5, Color(list.GetProperty("tabs")[0]));

            await first.Api.PostAsync("/api/repositories/close", new { ids = tabs.Select(tab => Text(tab, "id")).ToArray() });
            preferences = File.ReadAllText(first.App.PreferencesFile);
        }

        await using var fixture = await Fixture.StartAsync(repo, preferences);
        await fixture.Api.OpenAsync(repo.Path);
        // A single tab has the color that its repository had as a group.
        Assert.Equal(5, Color(Assert.Single(await fixture.TabsAsync())));
        await fixture.OpenAndReadAsync(linked);
        Assert.Equal([5, 5], (await fixture.TabsAsync()).Select(tab => Color(tab)!.Value));
    }

    [Fact]
    public async Task With_all_colors_in_use_a_new_group_takes_a_least_used_one_and_an_invalid_number_in_the_file_is_passed_over()
    {
        using var repo = NewRepo();
        // Remembered worktree tabs of projects that are not there: they keep their groups, and git has nothing to read.
        var projects = Enumerable.Range(0, 10).Select(n => repo.Sibling($"project{n}")).ToArray();
        var colors = new Dictionary<string, object>();
        for (var n = 0; n < 9; n++)
        {
            colors[Path.Combine(projects[n], ".git")] = n % 8;
        }

        colors[Path.Combine(projects[9], ".git")] = "red";
        colors[repo.Sibling("closed")] = 99;
        colors[repo.Sibling("kept")] = 3;
        var preferences = JsonSerializer.Serialize(new
        {
            theme = "dark",
            openRepositories = projects.Select(project => project + "-linked"),
            tabRepositories = projects.ToDictionary(project => project + "-linked", project => new { commonFolder = Path.Combine(project, ".git"), mainWorktree = project }),
            groupColors = colors,
        });
        await using var fixture = await Fixture.StartAsync(repo, preferences);

        var tabs = await fixture.TabsAsync();
        var saved = fixture.App.Preferences.Current;

        // Color 0 has two groups already, so the tenth takes the next one.
        Assert.Equal([0, 1, 2, 3, 4, 5, 6, 7, 0, 1], tabs.Select(tab => Color(tab)!.Value));
        Assert.Equal("dark", saved.Theme);
        Assert.Equal(11, saved.GroupColors!.Count);
        Assert.Equal(3, saved.GroupColors[repo.Sibling("kept")]);
    }

    [Fact]
    public async Task A_single_tab_has_a_color_only_when_the_user_chose_one_and_loses_it_with_no_color()
    {
        using var repo = NewRepo();
        string preferences;
        await using (var first = await Fixture.StartAsync(repo))
        {
            await first.OpenAndReadAsync(repo.Path);
            Assert.Null(Color(Assert.Single(await first.TabsAsync())));
            Assert.Null(first.App.Preferences.Current.GroupColors);
            preferences = File.ReadAllText(first.App.PreferencesFile);
        }

        await using (var second = await Fixture.StartAsync(repo, preferences))
        {
            var tab = Assert.Single(await second.TabsAsync());
            Assert.Null(Color(tab));
            var (status, list) = await second.Api.PutAsync($"/api/repositories/{Text(tab, "id")}/group-color", new { color = 3 });
            Assert.Equal(HttpStatusCode.OK, status);
            Assert.Equal(3, Color(list.GetProperty("tabs")[0]));
            preferences = File.ReadAllText(second.App.PreferencesFile);
        }

        await using (var third = await Fixture.StartAsync(repo, preferences))
        {
            var tab = Assert.Single(await third.TabsAsync());
            Assert.Equal(3, Color(tab));
            var (status, list) = await third.Api.PutAsync($"/api/repositories/{Text(tab, "id")}/group-color", new { color = (int?)null });
            Assert.Equal(HttpStatusCode.OK, status);
            Assert.Null(Color(list.GetProperty("tabs")[0]));
            Assert.Empty(third.App.Preferences.Current.GroupColors!);
            preferences = File.ReadAllText(third.App.PreferencesFile);
        }

        await using var fixture = await Fixture.StartAsync(repo, preferences);
        Assert.Null(Color(Assert.Single(await fixture.TabsAsync())));
    }

    [Fact]
    public async Task One_color_stays_with_a_project_as_its_group_forms_and_shrinks_and_a_group_cannot_lose_it()
    {
        using var repo = NewRepo();
        using var other = NewRepo();
        var linked = AddWorktree(repo, "linked");
        var second = AddWorktree(other, "second");
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndReadAsync(repo.Path);
        await fixture.Api.PutAsync($"/api/repositories/{id}/group-color", new { color = 0 });
        var otherId = await fixture.OpenAndReadAsync(other.Path);

        // A new group leaves the single tab's color alone while another is free.
        var secondId = await fixture.OpenAndReadAsync(second);
        Assert.Equal([0, 1, 1], (await fixture.TabsAsync()).Select(tab => Color(tab)!.Value));

        // A single tab that becomes a group keeps its color.
        var linkedId = await fixture.OpenAndReadAsync(linked);
        Assert.Equal([0, 0, 1, 1], (await fixture.TabsAsync()).Select(tab => Color(tab)!.Value));

        var (status, _) = await fixture.Api.PutAsync($"/api/repositories/{linkedId}/group-color", new { color = (int?)null });
        Assert.Equal(HttpStatusCode.Conflict, status);
        Assert.Equal(0, Color((await fixture.TabsAsync())[0]));

        // A group that shrinks to its main tab leaves the color on it.
        await fixture.Api.PostAsync("/api/repositories/close", new { ids = new[] { linkedId, secondId } });
        var tabs = await fixture.TabsAsync();
        Assert.Equal([id, otherId], tabs.Select(tab => Text(tab, "id")));
        Assert.All(tabs, tab => Assert.Equal(JsonValueKind.Null, tab.GetProperty("group").ValueKind));
        Assert.Equal([0, 1], tabs.Select(tab => Color(tab)!.Value));

        // After No color a new group gets one as any other does.
        await fixture.Api.PutAsync($"/api/repositories/{id}/group-color", new { color = (int?)null });
        await fixture.OpenAndReadAsync(linked);
        Assert.Equal([0, 0, 1], (await fixture.TabsAsync()).Select(tab => Color(tab)!.Value));
    }

    [Fact]
    public async Task A_folder_that_is_gone_and_of_no_known_repository_reports_neither_a_repository_nor_a_color()
    {
        using var repo = NewRepo();
        await using var fixture = await Fixture.StartAsync(repo, JsonSerializer.Serialize(new { openRepositories = new[] { repo.Sibling("nowhere") } }));

        var tab = Assert.Single(await fixture.TabsAsync());

        Assert.Equal("missing", Text(tab, "state"));
        Assert.Null(Color(tab));
        Assert.Equal(JsonValueKind.Null, tab.GetProperty("mainPath").ValueKind);
        var (status, _) = await fixture.Api.PutAsync($"/api/repositories/{Text(tab, "id")}/group-color", new { color = 1 });
        Assert.Equal(HttpStatusCode.NotFound, status);
    }

    [Fact]
    public async Task Several_tabs_close_as_one_change_that_leaves_the_worktrees_and_a_neighbor_or_the_main_tab_active()
    {
        using var repo = NewRepo();
        using var before = NewRepo();
        using var after = NewRepo();
        var first = AddWorktree(repo, "first");
        var second = AddWorktree(repo, "second");
        await using var fixture = await Fixture.StartAsync(repo);
        var beforeId = await fixture.Api.OpenAsync(before.Path);
        var mainId = await fixture.Api.OpenAsync(repo.Path);
        var firstId = await fixture.Api.OpenAsync(first);
        var secondId = await fixture.Api.OpenAsync(second);
        var afterId = await fixture.Api.OpenAsync(after.Path);
        await fixture.Api.PostAsync($"/api/repositories/{secondId}/activate");

        var (status, list) = await fixture.Api.PostAsync("/api/repositories/close", new { ids = new[] { firstId, secondId, "unknown" } });

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal([beforeId, mainId, afterId], list.GetProperty("tabs").EnumerateArray().Select(tab => Text(tab, "id")));
        Assert.Equal(mainId, Text(list, "activeId"));
        Assert.Equal(3, fixture.App.Preferences.Current.OpenRepositories.Count);

        firstId = await fixture.Api.OpenAsync(first);
        (_, list) = await fixture.Api.PostAsync("/api/repositories/close", new { ids = new[] { mainId, firstId } });

        Assert.Equal(afterId, Text(list, "activeId"));
        Assert.True(File.Exists(Path.Combine(first, "file.txt")));
        Assert.Equal(3, repo.Run("worktree", "list").Split('\n', StringSplitOptions.RemoveEmptyEntries).Length);
    }

    [Fact]
    public async Task Open_all_worktrees_opens_those_without_a_tab_at_the_end_of_the_group_and_leaves_out_folders_that_are_no_worktrees()
    {
        using var repo = NewRepo();
        using var other = NewRepo();
        var shown = AddWorktree(repo, "shown");
        var one = AddWorktree(repo, "one");
        var gone = AddWorktree(repo, "gone", Path.Combine(repo.Path, "trees", "gone"));
        // Inside the main worktree, so git run in the leftover folder would find the main repository.
        var leftover = AddWorktree(repo, "leftover", Path.Combine(repo.Path, "trees", "leftover"));
        File.Delete(Path.Combine(leftover, ".git"));
        foreach (var file in Directory.EnumerateFiles(gone, "*", SearchOption.AllDirectories))
        {
            File.SetAttributes(file, FileAttributes.Normal);
        }

        Directory.Delete(gone, recursive: true);
        await using var fixture = await Fixture.StartAsync(repo);
        var shownId = await fixture.Api.OpenAsync(shown);
        var otherId = await fixture.Api.OpenAsync(other.Path);

        var (_, unopened) = await fixture.Api.GetAsync($"/api/repositories/{shownId}/worktrees/unopened");
        var (status, list) = await fixture.Api.PostAsync($"/api/repositories/{shownId}/worktrees/open");

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal(2, unopened.GetProperty("count").GetInt32());
        JsonElement[] tabs = [.. list.GetProperty("tabs").EnumerateArray()];
        Assert.Equal(["Main", "shown", "one", "repo"], ShortNames(tabs));
        Assert.Equal(otherId, Text(list, "activeId"));
        (_, unopened) = await fixture.Api.GetAsync($"/api/repositories/{shownId}/worktrees/unopened");
        Assert.Equal(0, unopened.GetProperty("count").GetInt32());
        Assert.True(Directory.Exists(one));
    }

    [Fact]
    public async Task Open_all_worktrees_adds_no_tab_when_the_group_is_closed_before_the_tabs_are_added()
    {
        using var repo = NewRepo();
        var shown = AddWorktree(repo, "shown");
        AddWorktree(repo, "one");
        await using var fixture = await Fixture.StartAsync(repo);
        var shownId = await fixture.OpenAndReadAsync(shown);
        // The request found its tab, and the user closed the group after that.
        var found = fixture.Tab(shownId);
        await fixture.Api.DeleteAsync($"/api/repositories/{shownId}");

        await fixture.App.Server.Repositories.OpenWorktreesAsync(found, CancellationToken.None);

        Assert.Empty(await fixture.TabsAsync());
    }

    private static Task<(HttpStatusCode Status, JsonElement Body)> RenameAsync(Fixture fixture, string id, string scope, string? name) =>
        fixture.Api.PutAsync($"/api/repositories/{id}/name", new { scope, name });

    private static bool Renamed(JsonElement tab) => tab.GetProperty("renamed").GetBoolean();

    [Fact]
    public async Task A_tab_of_a_group_keeps_its_given_name_by_its_folder_until_an_empty_or_the_ordinary_name()
    {
        using var repo = NewRepo();
        var linked = AddWorktree(repo, "ABC-101");
        string preferences;
        await using (var first = await Fixture.StartAsync(repo))
        {
            await first.OpenAndReadAsync(repo.Path);
            var id = await first.OpenAndReadAsync(linked);

            var (status, list) = await RenameAsync(first, id, "tab", "  Login page  ");

            Assert.Equal(HttpStatusCode.OK, status);
            JsonElement[] tabs = [.. list.GetProperty("tabs").EnumerateArray()];
            Assert.Equal(["Main", "Login page"], ShortNames(tabs));
            Assert.Equal("ABC-101", Text(tabs[1], "name"));
            Assert.True(Renamed(tabs[1]));
            await first.PushedAsync(pushed => ShortNames(pushed) is ["Main", "Login page"]);
            foreach (var refused in new[] { new string('x', 101), "a\tb" })
            {
                Assert.Equal(HttpStatusCode.BadRequest, (await RenameAsync(first, id, "tab", refused)).Status);
            }

            await first.Api.DeleteAsync($"/api/repositories/{id}");
            preferences = File.ReadAllText(first.App.PreferencesFile);
        }

        await using var fixture = await Fixture.StartAsync(repo, preferences);
        var again = await fixture.OpenAndReadAsync(linked);
        Assert.Equal(["Main", "Login page"], ShortNames(await fixture.TabsAsync()));

        foreach (var ordinary in new[] { "", "ABC-101" })
        {
            await RenameAsync(fixture, again, "tab", "Other");
            await RenameAsync(fixture, again, "tab", ordinary);
            Assert.False(Renamed((await fixture.TabsAsync())[1]));
            Assert.Empty(fixture.App.Preferences.Current.TabNames!);
        }
    }

    [Fact]
    public async Task A_project_has_one_name_in_front_of_its_group_and_on_its_single_tab()
    {
        using var repo = NewRepo();
        var linked = AddWorktree(repo, "repo-fix");
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndReadAsync(repo.Path);

        await RenameAsync(fixture, id, "project", "Shop");
        var single = Assert.Single(await fixture.TabsAsync());
        Assert.Equal(("Shop", true), (Text(single, "shortName"), Renamed(single)));

        var linkedId = await fixture.OpenAndReadAsync(linked);
        var tabs = await fixture.TabsAsync();
        Assert.Equal("Shop", Text(tabs[0], "groupName"));
        // The given project name does not change how the folder names are shortened.
        Assert.Equal(["Main", "fix"], ShortNames(tabs));

        await fixture.Api.DeleteAsync($"/api/repositories/{linkedId}");
        Assert.Equal("Shop", Text(Assert.Single(await fixture.TabsAsync()), "shortName"));

        await RenameAsync(fixture, id, "project", null);
        Assert.False(Renamed(Assert.Single(await fixture.TabsAsync())));
        Assert.Empty(fixture.App.Preferences.Current.ProjectNames!);
    }

    [Fact]
    public async Task A_name_is_refused_for_an_unknown_repository_and_a_name_that_cannot_be_saved_leaves_the_old_one()
    {
        using var repo = NewRepo();
        await using var fixture = await Fixture.StartAsync(repo, JsonSerializer.Serialize(new { openRepositories = new[] { repo.Sibling("nowhere") } }));
        var unknown = Text(Assert.Single(await fixture.TabsAsync()), "id");
        Assert.Equal(HttpStatusCode.Conflict, (await RenameAsync(fixture, unknown, "project", "Shop")).Status);

        var id = await fixture.OpenAndReadAsync(repo.Path);
        // A folder where the file should be cannot be written over.
        File.Delete(fixture.App.PreferencesFile);
        Directory.CreateDirectory(fixture.App.PreferencesFile);

        var (status, _) = await RenameAsync(fixture, id, "project", "Shop");

        Assert.Equal(HttpStatusCode.InternalServerError, status);
        Assert.Equal("repo", Text((await fixture.TabsAsync())[1], "shortName"));
    }
}
