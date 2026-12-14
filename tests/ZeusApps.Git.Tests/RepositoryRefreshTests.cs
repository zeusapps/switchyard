using System.Text.Json;
using ZeusApps.Git.Repositories;
using ZeusApps.Git.Server.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class RepositoryRefreshTests
{
    /// <summary>A server with fake change sources and a clock the test moves, a repository open in it, and a live connection.</summary>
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

        public static async Task<Fixture> StartAsync(GitTestRepo repo)
        {
            var sources = new FakeChangeSources();
            var app = await TestServer.StartAsync(gitEnvironment: repo.BaseEnvironment(), configure: options => options with { ChangeSources = sources.Factory });
            var api = await RepositoryApi.SignInAsync(app);
            var live = await LiveClient.ConnectAsync(app, api.Cookie);
            await live.NextAsync("RepositoriesChanged");
            return new Fixture(app, api, live, sources);
        }

        /// <summary>Opens a repository and reads its first page, so it has a snapshot to keep up to date.</summary>
        public async Task<string> OpenAndLoadAsync(GitTestRepo repo)
        {
            var id = await Api.OpenAsync(repo.Path);
            await Api.GetAsync($"/api/repositories/{id}/graph");

            // The first read queues one check against its own baseline. It has to end before the test changes the repository.
            await Tab(id).WhenIdleAsync();
            await Live.NextAsync("RepositoriesChanged");
            return id;
        }

        public RepositoryTab Tab(string id) => App.Server.Repositories.Find(id)!;

        /// <summary>The checks that events started. The one that follows the first read is not counted.</summary>
        public int ChecksSinceLoad(string id) => Tab(id).ChecksRun - 1;

        public FakeChangeSource SourceOf(GitTestRepo repo) => Sources.For(repo.Path);

        /// <summary>Lets the quiet time pass and waits until the checks that it started have finished.</summary>
        public async Task SettleAsync(params string[] ids)
        {
            App.Time.Advance(TimeSpan.FromMilliseconds(300));
            foreach (var id in ids)
            {
                await Tab(id).WhenIdleAsync();
            }
        }

        /// <summary>The change notices that were sent so far. A tab-list message sent after them marks the end.</summary>
        public async Task<List<JsonElement>> NoticesAsync(string sentinelTabId)
        {
            await Api.PostAsync($"/api/repositories/{sentinelTabId}/activate");
            var seen = await Live.ReadThroughAsync("RepositoriesChanged");
            return [.. seen.Where(message => message.Target == "RepositoryChanged").Select(message => message.Argument)];
        }

        public async ValueTask DisposeAsync()
        {
            await Live.DisposeAsync();
            await App.DisposeAsync();
        }
    }

    private static string[] Parts(JsonElement notice) => [.. notice.GetProperty("parts").EnumerateArray().Select(e => e.GetString()!)];

    /// <summary>A path in the git folder in the form git reports, which the filter compares with. On macOS the temporary folder is reached through a symbolic link.</summary>
    private static string Git(GitTestRepo repo, params string[] segments) => Path.Combine([GitTestRepo.Real(repo.Path), ".git", .. segments]);

    private static void DeleteFolder(string folder)
    {
        foreach (var file in Directory.EnumerateFiles(folder, "*", SearchOption.AllDirectories))
        {
            File.SetAttributes(file, FileAttributes.Normal);
        }

        Directory.Delete(folder, recursive: true);
    }

    [Fact]
    public async Task A_commit_reads_the_history_again_and_pushes_one_notice_with_the_new_version()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndLoadAsync(repo);

        repo.Commit("two");
        fixture.SourceOf(repo).Raise(Git(repo, "refs", "heads", "main"));
        await fixture.SettleAsync(id);

        var notice = Assert.Single(await fixture.NoticesAsync(id));
        Assert.Equal(id, notice.GetProperty("id").GetString());
        Assert.Equal(2, notice.GetProperty("version").GetInt64());
        Assert.Equal([ChangeParts.Graph, ChangeParts.Sidebar, ChangeParts.Status], Parts(notice));
        var (_, page) = await fixture.Api.GetAsync($"/api/repositories/{id}/graph?version=2");
        Assert.Equal(2, page.GetProperty("rowCount").GetInt32());
    }

    [Fact]
    public async Task A_new_branch_updates_the_graph_labels_and_the_sidebar()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndLoadAsync(repo);

        repo.Run("branch", "topic");
        fixture.SourceOf(repo).Raise(Git(repo, "refs", "heads", "topic"));
        await fixture.SettleAsync(id);

        Assert.Equal([ChangeParts.Graph, ChangeParts.Sidebar], Parts(Assert.Single(await fixture.NoticesAsync(id))));
    }

    [Fact]
    public async Task An_edited_file_changes_only_the_counts_and_leaves_the_snapshot_alone()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndLoadAsync(repo);

        repo.WriteFile("file.txt", "edited\n");
        fixture.SourceOf(repo).Raise(Path.Combine(repo.Path, "file.txt"));
        await fixture.SettleAsync(id);

        var notice = Assert.Single(await fixture.NoticesAsync(id));
        Assert.Equal([ChangeParts.Status], Parts(notice));
        Assert.Equal(1, notice.GetProperty("version").GetInt64());
        var (_, status) = await fixture.Api.GetAsync($"/api/repositories/{id}/status");
        Assert.Equal(1, status.GetProperty("modified").GetInt32());
    }

    [Fact]
    public async Task Staging_an_already_modified_file_notifies_status_even_when_counts_and_attributes_stay_the_same()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "work.txt", content: "committed\n");
        repo.WriteFile("work.txt", "edited\n");
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndLoadAsync(repo);
        var file = new FileInfo(Path.Combine(repo.Path, "work.txt"));
        var attributes = (file.Length, file.LastWriteTimeUtc);
        var before = repo.Run("status", "--porcelain=v2");

        repo.Run("add", "work.txt");
        var after = repo.Run("status", "--porcelain=v2");
        fixture.SourceOf(repo).Raise(Git(repo, "index"));
        await fixture.SettleAsync(id);

        file.Refresh();
        Assert.NotEqual(before, after);
        Assert.Equal(attributes, (file.Length, file.LastWriteTimeUtc));
        Assert.Equal([ChangeParts.Status], Parts(Assert.Single(await fixture.NoticesAsync(id))));
        var (_, status) = await fixture.Api.GetAsync($"/api/repositories/{id}/status");
        Assert.Equal(1, status.GetProperty("modified").GetInt32());
    }

    [Fact]
    public async Task A_file_that_git_ignores_causes_no_notice()
    {
        using var repo = new GitTestRepo();
        repo.WriteFile(".gitignore", "*.log\n");
        repo.Run("add", ".gitignore");
        repo.CommitStaged("one");
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndLoadAsync(repo);

        repo.WriteFile("build.log", "output\n");
        fixture.SourceOf(repo).Raise(Path.Combine(repo.Path, "build.log"));
        await fixture.SettleAsync(id);

        Assert.Empty(await fixture.NoticesAsync(id));
        Assert.Equal(1, fixture.ChecksSinceLoad(id));
    }

    [Fact]
    public async Task Lock_files_and_object_files_do_not_even_start_a_check()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndLoadAsync(repo);

        fixture.SourceOf(repo).Raise(Git(repo, "index.lock"));
        fixture.SourceOf(repo).Raise(Git(repo, "refs", "heads", "main.lock"));
        fixture.SourceOf(repo).Raise(Git(repo, "worktrees", "linked", "index.lock"));
        fixture.SourceOf(repo).Raise(Git(repo, "objects", "ab", "cdef"));
        await fixture.SettleAsync(id);

        Assert.Equal(0, fixture.ChecksSinceLoad(id));
    }

    [Fact]
    public async Task A_lock_file_in_the_working_tree_is_an_ordinary_change()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "Cargo.lock", content: "v1\n");
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndLoadAsync(repo);

        repo.WriteFile("Cargo.lock", "v2\n");
        fixture.SourceOf(repo).Raise(Path.Combine(repo.Path, "Cargo.lock"));
        await fixture.SettleAsync(id);

        Assert.Equal([ChangeParts.Status], Parts(Assert.Single(await fixture.NoticesAsync(id))));
    }

    [Fact]
    public async Task A_burst_of_events_gives_one_check_and_one_notice()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndLoadAsync(repo);

        for (var i = 0; i < 40; i++)
        {
            repo.WriteFile($"burst-{i}.txt", "x\n");
            fixture.SourceOf(repo).Raise(Path.Combine(repo.Path, $"burst-{i}.txt"));
            fixture.App.Time.Advance(TimeSpan.FromMilliseconds(5));
        }

        Assert.Equal(0, fixture.ChecksSinceLoad(id));
        await fixture.SettleAsync(id);

        Assert.Equal(1, fixture.ChecksSinceLoad(id));
        Assert.Equal([ChangeParts.Status], Parts(Assert.Single(await fixture.NoticesAsync(id))));
    }

    [Fact]
    public async Task Events_that_never_stop_are_checked_after_two_seconds()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndLoadAsync(repo);
        var source = fixture.SourceOf(repo);

        source.Raise(Path.Combine(repo.Path, "a.txt"));
        for (var elapsed = 200; elapsed < 2000; elapsed += 200)
        {
            fixture.App.Time.Advance(TimeSpan.FromMilliseconds(200));
            source.Raise(Path.Combine(repo.Path, "a.txt"));
        }

        await fixture.Tab(id).WhenIdleAsync();
        Assert.Equal(0, fixture.ChecksSinceLoad(id));

        fixture.App.Time.Advance(TimeSpan.FromMilliseconds(200));
        await fixture.Tab(id).WhenIdleAsync();

        Assert.Equal(1, fixture.ChecksSinceLoad(id));
    }

    [Fact]
    public async Task A_commit_in_a_second_worktree_notifies_both_tabs()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var linked = repo.Sibling("linked");
        repo.Run("worktree", "add", "-q", linked, "-b", "feature");
        await using var fixture = await Fixture.StartAsync(repo);
        var mainId = await fixture.OpenAndLoadAsync(repo);
        var linkedId = await fixture.Api.OpenAsync(linked);
        await fixture.Api.GetAsync($"/api/repositories/{linkedId}/graph");
        await fixture.Tab(linkedId).WhenIdleAsync();
        await fixture.Live.NextAsync("RepositoriesChanged");

        File.WriteAllText(Path.Combine(linked, "from-linked.txt"), "x\n");
        repo.RunIn(linked, "add", "from-linked.txt");
        repo.RunWith(linked, new Dictionary<string, string> { ["GIT_COMMITTER_DATE"] = GitTestRepo.At(30).ToString("o"), ["GIT_AUTHOR_DATE"] = GitTestRepo.At(30).ToString("o") }, "commit", "-q", "-m", "in linked");
        fixture.SourceOf(repo).Raise(Git(repo, "refs", "heads", "feature"));
        fixture.Sources.For(linked).Raise(Git(repo, "refs", "heads", "feature"));
        await fixture.SettleAsync(mainId, linkedId);

        var notices = await fixture.NoticesAsync(mainId);
        Assert.Equal(new[] { mainId, linkedId }.Order(), notices.Select(n => n.GetProperty("id").GetString()!).Order());
        Assert.Equal([ChangeParts.Graph, ChangeParts.Sidebar], Parts(notices.Single(notice => notice.GetProperty("id").GetString() == mainId)));
        Assert.Equal([ChangeParts.Graph, ChangeParts.Sidebar, ChangeParts.Status], Parts(notices.Single(notice => notice.GetProperty("id").GetString() == linkedId)));
    }

    [Fact]
    public async Task A_failed_refresh_keeps_the_last_snapshot_shows_git_s_message_and_recovers_with_the_next_change()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndLoadAsync(repo);

        // A commit whose object file is then lost: the reference moves, and reading the history fails.
        var broken = repo.Commit("two");
        var objectFile = Git(repo, "objects", broken[..2], broken[2..]);
        File.SetAttributes(objectFile, FileAttributes.Normal);
        File.Delete(objectFile);
        fixture.SourceOf(repo).Raise(Git(repo, "refs", "heads", "main"));
        await fixture.SettleAsync(id);

        var failed = await fixture.Live.NextAsync("RepositoriesChanged");
        Assert.False(string.IsNullOrEmpty(failed.GetProperty("tabs")[0].GetProperty("refreshError").GetString()));
        Assert.Equal("ready", failed.GetProperty("tabs")[0].GetProperty("state").GetString());
        var (status, page) = await fixture.Api.GetAsync($"/api/repositories/{id}/graph");
        Assert.Equal(System.Net.HttpStatusCode.OK, status);
        Assert.Equal((1, 1), (page.GetProperty("rowCount").GetInt32(), (int)page.GetProperty("version").GetInt64()));

        repo.Run("update-ref", "refs/heads/main", first);
        repo.Run("reset", "-q", "--hard", first);
        repo.Commit("three");
        fixture.SourceOf(repo).Raise(Git(repo, "refs", "heads", "main"));
        await fixture.SettleAsync(id);

        var recovered = await fixture.Live.NextAsync("RepositoryChanged");
        Assert.Equal(2, recovered.GetProperty("version").GetInt64());
        Assert.Equal(JsonValueKind.Null, (await fixture.Live.NextAsync("RepositoriesChanged")).GetProperty("tabs")[0].GetProperty("refreshError").ValueKind);
    }

    [Fact]
    public async Task A_deleted_folder_turns_the_tab_into_the_missing_state()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndLoadAsync(repo);

        DeleteFolder(repo.Path);
        fixture.SourceOf(repo).Raise(null);
        await fixture.SettleAsync(id);

        var list = await fixture.Live.NextAsync("RepositoriesChanged");
        Assert.Equal("missing", list.GetProperty("tabs")[0].GetProperty("state").GetString());
        Assert.Equal("The folder no longer exists.", list.GetProperty("tabs")[0].GetProperty("message").GetString());
        Assert.Equal(System.Net.HttpStatusCode.Conflict, (await fixture.Api.GetAsync($"/api/repositories/{id}/graph")).Status);
        Assert.True(fixture.SourceOf(repo).Disposed);
    }

    [Fact]
    public async Task A_lost_event_still_runs_the_checks_and_the_foreground_check_finds_what_was_missed()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndLoadAsync(repo);

        repo.Commit("two");
        fixture.SourceOf(repo).Raise(null);
        await fixture.SettleAsync(id);
        Assert.Equal([ChangeParts.Graph, ChangeParts.Sidebar, ChangeParts.Status], Parts(Assert.Single(await fixture.NoticesAsync(id))));

        repo.Commit("three");
        var (status, check) = await fixture.Api.PostAsync($"/api/repositories/{id}/check");

        Assert.Equal(System.Net.HttpStatusCode.OK, status);
        Assert.Equal([ChangeParts.Graph, ChangeParts.Sidebar, ChangeParts.Status], check.GetProperty("parts").EnumerateArray().Select(e => e.GetString()));
        Assert.Equal(3, (await fixture.Api.GetAsync($"/api/repositories/{id}/graph")).Body.GetProperty("rowCount").GetInt32());
    }

    [Fact]
    public async Task A_missing_tab_opens_again_when_its_folder_is_back_and_the_check_runs()
    {
        using var repo = new GitTestRepo(init: false);
        var later = repo.Sibling("later");
        await using var fixture = await Fixture.StartAsync(repo);
        // The server was started without remembered tabs, so one is opened and then its folder is removed and brought back.
        Directory.CreateDirectory(later);
        repo.RunIn(later, "init", "-q", "-b", "main");
        var id = await fixture.Api.OpenAsync(later);
        await fixture.Live.NextAsync("RepositoriesChanged");
        fixture.Tab(id).MarkMissing("The folder no longer exists.");

        var (status, _) = await fixture.Api.PostAsync($"/api/repositories/{id}/check");

        Assert.Equal(System.Net.HttpStatusCode.OK, status);
        Assert.Equal(TabState.Ready, fixture.Tab(id).State);
    }

    [Fact]
    public async Task Editing_a_file_that_is_already_modified_gives_a_status_notice_even_though_the_status_output_stays_the_same()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "work.txt", content: "committed\n");
        repo.WriteFile("work.txt", "first edit\n");
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndLoadAsync(repo);
        var file = Path.Combine(repo.Path, "work.txt");
        var statusBefore = repo.Run("status", "--porcelain=v2");

        // Same size, later time: the output of git status does not change, only the modification time does.
        repo.WriteFile("work.txt", "other edit\n");
        File.SetLastWriteTimeUtc(file, File.GetLastWriteTimeUtc(file).AddMinutes(5));
        fixture.SourceOf(repo).Raise(file);
        await fixture.SettleAsync(id);

        Assert.Equal(statusBefore, repo.Run("status", "--porcelain=v2"));
        Assert.Equal([ChangeParts.Status], Parts(Assert.Single(await fixture.NoticesAsync(id))));
    }

    [Fact]
    public async Task A_longer_edit_of_a_modified_file_also_gives_a_status_notice()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "work.txt", content: "committed\n");
        repo.WriteFile("work.txt", "first\n");
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndLoadAsync(repo);
        var file = Path.Combine(repo.Path, "work.txt");
        var modified = File.GetLastWriteTimeUtc(file);

        repo.WriteFile("work.txt", "first and much more\n");
        File.SetLastWriteTimeUtc(file, modified);
        fixture.SourceOf(repo).Raise(file);
        await fixture.SettleAsync(id);

        Assert.Equal([ChangeParts.Status], Parts(Assert.Single(await fixture.NoticesAsync(id))));
    }

    [Fact]
    public async Task Touching_an_ignored_file_that_already_exists_gives_no_notice()
    {
        using var repo = new GitTestRepo();
        repo.WriteFile(".gitignore", "*.log\n");
        repo.WriteFile("work.txt", "committed\n");
        repo.Run("add", "-A");
        repo.CommitStaged("one");
        repo.WriteFile("work.txt", "edited\n");
        repo.WriteFile("build.log", "output\n");
        await using var fixture = await Fixture.StartAsync(repo);
        var id = await fixture.OpenAndLoadAsync(repo);
        var log = Path.Combine(repo.Path, "build.log");

        repo.WriteFile("build.log", "more output, much more\n");
        File.SetLastWriteTimeUtc(log, File.GetLastWriteTimeUtc(log).AddMinutes(5));
        fixture.SourceOf(repo).Raise(log);
        await fixture.SettleAsync(id);

        Assert.Empty(await fixture.NoticesAsync(id));
        Assert.Equal(1, fixture.ChecksSinceLoad(id));
    }
}

public sealed class WatchedFoldersTests
{
    [Fact]
    public async Task A_main_worktree_is_watched_as_one_folder_because_its_git_folder_lies_inside()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var location = (await RepositoryOpener.OpenAsync(repo.Client, repo.Path)).Location!;

        var roots = WatchRoots.For(location);

        Assert.Equal([location.TopFolder], roots);
    }

    [Fact]
    public async Task A_linked_worktree_is_watched_with_the_shared_common_folder()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var linked = repo.Sibling("linked");
        repo.Run("worktree", "add", "-q", linked, "-b", "feature");
        var location = (await RepositoryOpener.OpenAsync(repo.Client, linked)).Location!;

        var roots = WatchRoots.For(location);

        Assert.Equal(2, roots.Count);
        Assert.Contains(location.TopFolder, roots);
        Assert.Contains(roots, root => RepositoryPath.AreSame(root, location.CommonFolder));
    }

    [Fact]
    public async Task Events_under_the_object_folders_and_for_lock_files_are_ignored_and_others_are_not()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var location = (await RepositoryOpener.OpenAsync(repo.Client, repo.Path)).Location!;
        string Inside(params string[] parts) => Path.Combine([location.GitFolder, .. parts]);

        Assert.False(ChangeFilter.IsRelevant(location, Inside("objects", "ab", "cdef")));
        Assert.False(ChangeFilter.IsRelevant(location, Inside("objects")));
        Assert.False(ChangeFilter.IsRelevant(location, Inside("index.lock")));
        Assert.True(ChangeFilter.IsRelevant(location, Path.Combine(location.TopFolder, "yarn.lock")));
        Assert.True(ChangeFilter.IsRelevant(location, Inside("refs", "heads", "main")));
        Assert.True(ChangeFilter.IsRelevant(location, Inside("HEAD")));
        Assert.True(ChangeFilter.IsRelevant(location, Path.Combine(location.TopFolder, "objects", "mine.txt")));
    }

    [Fact]
    public async Task The_operating_system_watcher_reports_a_new_file_in_the_working_tree()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var location = (await RepositoryOpener.OpenAsync(repo.Client, repo.Path)).Location!;
        using var source = new FileSystemChangeSource(location);
        var seen = new TaskCompletionSource<string?>(TaskCreationOptions.RunContinuationsAsynchronously);
        source.Changed += path =>
        {
            if (path is not null && path.EndsWith("watched.txt", StringComparison.Ordinal))
            {
                seen.TrySetResult(path);
            }
        };

        repo.WriteFile("watched.txt", "x\n");

        // Only stops a hung test.
        Assert.NotNull(await seen.Task.WaitAsync(TimeSpan.FromSeconds(30)));
    }
}
