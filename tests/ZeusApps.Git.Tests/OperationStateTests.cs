using System.Text.Json;
using ZeusApps.Git.Repositories;
using ZeusApps.Git.Server.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>The state of a merge or rebase, also one started outside the app, and the change notice for it (decision 4 of step 10).</summary>
public sealed class OperationStateTests
{
    private static string GitFolder(GitTestRepo repo, params string[] segments) => Path.Combine([GitTestRepo.Real(repo.Path), ".git", .. segments]);

    private static void StartOutside(GitTestRepo repo, params string[] arguments)
    {
        // A refusal by git is the point: the command stops on its conflict with a failing exit code.
        Assert.Throws<InvalidOperationException>(() => repo.Run(arguments));
    }

    [Fact]
    public async Task A_merge_started_in_a_terminal_names_both_branches_and_the_conflicted_files()
    {
        using var repo = IntegrationTestSupport.Conflicting();
        StartOutside(repo, "merge", "feature");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var state = await open.ReadOperationAsync();

        Assert.NotNull(state);
        Assert.Equal("merge", state.Kind);
        Assert.Equal("feature", state.Source);
        Assert.Equal("main", state.Target);
        Assert.Equal(repo.Run("rev-parse", "feature"), state.Hash);
        Assert.Equal(1, state.Conflicted);
        Assert.Null(state.Step);
    }

    [Fact]
    public async Task A_merge_message_that_is_not_git_s_leaves_the_source_unnamed()
    {
        using var repo = IntegrationTestSupport.Conflicting();
        repo.Run("config", "core.editor", "true");
        StartOutside(repo, "merge", "-m", "My own words", "feature");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var state = await open.ReadOperationAsync();

        Assert.Equal("merge", state!.Kind);
        Assert.Null(state.Source);
        Assert.Equal("main", state.Target);
    }

    [Fact]
    public async Task A_rebase_that_stopped_at_commit_two_of_three_says_where_and_onto_what()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base", "f.txt", content: "base\n");
        repo.Run("switch", "-q", "-c", "feature");
        repo.Commit("first", "one.txt", content: "1\n");
        repo.Commit("second", "f.txt", content: "feature\n");
        repo.Commit("third", "three.txt", content: "3\n");
        repo.Run("switch", "-q", "main");
        repo.Commit("main change", "f.txt", content: "main\n");
        repo.Run("switch", "-q", "feature");
        StartOutside(repo, "rebase", "main");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var state = await open.ReadOperationAsync();

        Assert.Equal("rebase", state!.Kind);
        Assert.Equal("feature", state.Source);
        Assert.Equal("main", state.Target);
        Assert.Equal(repo.Run("rev-parse", "main"), state.Hash);
        Assert.Equal(2, state.Step);
        Assert.Equal(3, state.Total);
        Assert.Equal(1, state.Conflicted);
    }

    [Fact]
    public async Task A_rebase_that_stopped_at_a_merge_is_a_rebase_not_a_merge()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base", "g.txt", content: "base\n");
        repo.Run("switch", "-q", "-c", "feature");
        repo.Commit("feature", "g.txt", content: "feature\n");
        repo.Run("switch", "-q", "-c", "topic", "main");
        repo.Commit("topic", "g.txt", content: "topic\n");
        // topic merges feature and resolves the conflict by hand; rebasing it with --rebase-merges meets that conflict again.
        StartOutside(repo, "merge", "feature");
        repo.WriteFile("g.txt", "both\n");
        repo.Run("add", "--", "g.txt");
        repo.Run("commit", "-q", "--no-edit");
        repo.Run("switch", "-q", "main");
        repo.Commit("main", "other.txt", content: "other\n");
        repo.Run("switch", "-q", "topic");
        StartOutside(repo, "rebase", "--rebase-merges", "main");
        Assert.True(File.Exists(GitFolder(repo, "MERGE_HEAD")));
        Assert.True(Directory.Exists(GitFolder(repo, "rebase-merge")));
        var open = await ChangeTestSupport.OpenAsync(repo);

        var state = await open.ReadOperationAsync();

        Assert.Equal("rebase", state!.Kind);
        Assert.Equal("topic", state.Source);
    }

    [Fact]
    public async Task A_state_file_that_git_holds_open_for_writing_is_still_read_and_one_that_cannot_be_read_keeps_the_last_check()
    {
        using var repo = IntegrationTestSupport.Conflicting(featureCommits: 2);
        repo.Run("switch", "-q", "feature");
        StartOutside(repo, "rebase", "main");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var location = open.Location;
        var step = GitFolder(repo, "rebase-merge", "msgnum");

        var first = await open.CheckAsync();
        using (new FileStream(step, FileMode.Open, FileAccess.ReadWrite, FileShare.ReadWrite))
        {
            Assert.Equal(1, OperationReader.Read(location)!.Step);
        }

        if (OperatingSystem.IsWindows())
        {
            using var exclusive = new FileStream(step, FileMode.Open, FileAccess.ReadWrite, FileShare.None);
            Assert.False(OperationReader.TryRead(location, out _));
            Assert.Equal(first.Operation, (await open.CheckAsync()).Operation);
        }

        Assert.NotEqual(string.Empty, first.Operation);
    }

    [Fact]
    public async Task A_rebase_with_the_apply_backend_reports_its_next_and_last_patch()
    {
        using var repo = IntegrationTestSupport.Conflicting(featureCommits: 2);
        repo.Run("switch", "-q", "feature");
        StartOutside(repo, "rebase", "--apply", "main");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var state = await open.ReadOperationAsync();

        Assert.True(Directory.Exists(GitFolder(repo, "rebase-apply")));
        Assert.Equal("rebase", state!.Kind);
        Assert.Equal("feature", state.Source);
        Assert.Equal(1, state.Step);
        Assert.Equal(2, state.Total);
    }

    [Fact]
    public async Task Nothing_in_progress_is_null_and_a_clean_merge_leaves_no_state()
    {
        using var repo = IntegrationTestSupport.Diverged();
        var open = await ChangeTestSupport.OpenAsync(repo);
        var before = await open.ReadOperationAsync();
        repo.Run("merge", "-q", "--no-edit", "feature");

        Assert.Null(before);
        Assert.Null(await open.ReadOperationAsync());
    }

    [Fact]
    public async Task A_merge_in_a_linked_worktree_is_read_from_that_worktree_s_own_git_folder()
    {
        using var repo = IntegrationTestSupport.Conflicting();
        var linked = repo.Sibling("linked");
        repo.Run("worktree", "add", "-q", "-b", "linked-branch", linked, "main");
        Assert.Throws<InvalidOperationException>(() => repo.RunIn(linked, "merge", "feature"));
        var (inLinked, _) = await OpenRepository.OpenAsync(repo.Client, linked);
        var main = await ChangeTestSupport.OpenAsync(repo);

        var state = await inLinked!.ReadOperationAsync();

        Assert.Equal("merge", state!.Kind);
        Assert.Equal("linked-branch", state.Target);
        Assert.Null(await main.ReadOperationAsync());
    }

    // ---- The watcher ---------------------------------------------------------------------------------------------------------

    private sealed class Fixture : IAsyncDisposable
    {
        private readonly FakeChangeSources sources = new();

        private Fixture(TestServer app, RepositoryApi api, LiveClient live)
        {
            App = app;
            Api = api;
            Live = live;
        }

        public TestServer App { get; }

        public RepositoryApi Api { get; }

        public LiveClient Live { get; }

        public static async Task<(Fixture Fixture, string Id)> StartAsync(GitTestRepo repo)
        {
            var sources = new FakeChangeSources();
            var app = await TestServer.StartAsync(gitEnvironment: repo.BaseEnvironment(), configure: options => options with { ChangeSources = sources.Factory });
            var api = await RepositoryApi.SignInAsync(app);
            var live = await LiveClient.ConnectAsync(app, api.Cookie);
            await live.NextAsync("RepositoriesChanged");
            var fixture = new Fixture(app, api, live);
            var id = await api.OpenAsync(repo.Path);
            await api.GetAsync($"/api/repositories/{id}/graph");
            await fixture.Tab(id).WhenIdleAsync();
            await live.NextAsync("RepositoriesChanged");
            fixture.Sources = sources;
            return (fixture, id);
        }

        private FakeChangeSources Sources { get; set; } = null!;

        public RepositoryTab Tab(string id) => App.Server.Repositories.Find(id)!;

        public async Task<string[]> SettleAsync(GitTestRepo repo, string id, params string[] changedPaths)
        {
            foreach (var path in changedPaths)
            {
                Sources.For(repo.Path).Raise(path);
            }

            App.Time.Advance(TimeSpan.FromMilliseconds(300));
            await Tab(id).WhenIdleAsync();
            await Api.PostAsync($"/api/repositories/{id}/activate");
            var seen = await Live.ReadThroughAsync("RepositoriesChanged");
            var notice = seen.Where(message => message.Target == "RepositoryChanged").Select(message => message.Argument).LastOrDefault();
            return notice.ValueKind == JsonValueKind.Undefined ? [] : [.. notice.GetProperty("parts").EnumerateArray().Select(part => part.GetString()!)];
        }

        public async ValueTask DisposeAsync()
        {
            await Live.DisposeAsync();
            await App.DisposeAsync();
        }
    }

    [Fact]
    public async Task A_merge_a_rebase_and_their_end_from_outside_each_send_an_operation_notice()
    {
        using var repo = IntegrationTestSupport.Conflicting(featureCommits: 2);
        var (fixture, id) = await Fixture.StartAsync(repo);
        await using var _ = fixture;

        StartOutside(repo, "merge", "feature");
        var started = await fixture.SettleAsync(repo, id, GitFolder(repo, "MERGE_HEAD"));
        repo.Run("merge", "--abort");
        var aborted = await fixture.SettleAsync(repo, id, GitFolder(repo, "MERGE_HEAD"));
        repo.Run("switch", "-q", "feature");
        StartOutside(repo, "rebase", "main");
        var rebasing = await fixture.SettleAsync(repo, id, GitFolder(repo, "rebase-merge", "msgnum"));
        File.WriteAllText(Path.Combine(repo.Path, "f.txt"), "resolved\n");
        repo.Run("add", "--", "f.txt");
        StartOutside(repo, "-c", "core.editor=true", "rebase", "--continue");
        var nextStep = await fixture.SettleAsync(repo, id, GitFolder(repo, "rebase-merge", "msgnum"));
        repo.Run("rebase", "--abort");
        var ended = await fixture.SettleAsync(repo, id, GitFolder(repo, "rebase-merge"));

        Assert.Contains(ChangeParts.Operation, started);
        Assert.Contains(ChangeParts.Operation, aborted);
        Assert.Contains(ChangeParts.Operation, rebasing);
        Assert.Contains(ChangeParts.Operation, nextStep);
        Assert.Contains(ChangeParts.Operation, ended);
    }

    [Fact]
    public async Task A_merge_that_stops_before_its_commit_without_conflicts_is_still_an_operation_with_no_conflicted_files()
    {
        using var repo = IntegrationTestSupport.Diverged();
        var (fixture, id) = await Fixture.StartAsync(repo);
        await using var _ = fixture;

        // A merge without conflicts that does not commit: the working tree and the index change too, but the notice must carry the operation part.
        repo.Run("merge", "--no-commit", "--no-ff", "feature");
        var parts = await fixture.SettleAsync(repo, id, GitFolder(repo, "MERGE_HEAD"));
        var (_, body) = await fixture.Api.GetAsync($"/api/repositories/{id}/operation");

        Assert.Contains(ChangeParts.Operation, parts);
        Assert.Equal("merge", body.GetProperty("kind").GetString());
        Assert.Equal(0, body.GetProperty("conflicted").GetInt32());
    }
}
