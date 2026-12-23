using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>Fast-forward, merge and rebase with the hash guard (decision 3 of step 10), with real git and real conflicts.</summary>
public sealed class IntegrationWriteTests
{
    private static Task<IntegrationResult> RunAsync(OpenRepository open, GitTestRepo repo, IntegrationKind kind, string source, string target) =>
        open.IntegrateAsync(IntegrationTestSupport.Request(repo, kind, source, target));

    private static GitTestRepo Ahead()
    {
        var repo = new GitTestRepo();
        repo.Commit("base");
        repo.Run("switch", "-q", "-c", "feature");
        repo.Commit("one", "one.txt");
        repo.Commit("two", "two.txt");
        repo.Run("switch", "-q", "main");
        return repo;
    }

    [Fact]
    public async Task Fast_forward_of_a_branch_that_is_not_checked_out_moves_it_without_a_checkout()
    {
        using var repo = Ahead();
        repo.Run("switch", "-q", "-c", "elsewhere");
        repo.WriteFile("file.txt", "my edit\n");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var result = await RunAsync(open, repo, IntegrationKind.FastForward, "feature", "main");

        Assert.False(result.Conflicts);
        Assert.Equal("elsewhere", repo.Run("branch", "--show-current"));
        Assert.Equal("my edit\n", File.ReadAllText(Path.Combine(repo.Path, "file.txt")));
        Assert.False(File.Exists(Path.Combine(repo.Path, "one.txt")));
        Assert.Equal(repo.Run("rev-parse", "feature"), repo.Run("rev-parse", "main"));
        Assert.Equal(1, IntegrationTestSupport.Parents(repo, "main"));
    }

    [Fact]
    public async Task Fast_forward_from_a_remote_branch_moves_a_branch_that_is_not_checked_out()
    {
        using var repo = Ahead();
        RemoteTestSupport.AddRemote(repo);
        repo.Run("push", "-q", "origin", "feature");
        repo.Run("branch", "behind", "main");
        var open = await ChangeTestSupport.OpenAsync(repo);

        await RunAsync(open, repo, IntegrationKind.FastForward, "origin/feature", "behind");

        Assert.Equal("main", repo.Run("branch", "--show-current"));
        Assert.Equal(repo.Run("rev-parse", "origin/feature"), repo.Run("rev-parse", "behind"));
    }

    [Fact]
    public async Task Merge_makes_a_merge_commit_with_git_s_message_also_when_a_fast_forward_was_possible()
    {
        using var repo = Ahead();
        var before = repo.Run("rev-parse", "main");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var result = await RunAsync(open, repo, IntegrationKind.Merge, "feature", "main");

        Assert.False(result.Conflicts);
        Assert.Equal(2, IntegrationTestSupport.Parents(repo, "main"));
        Assert.Equal("Merge branch 'feature'", repo.Run("log", "-1", "--format=%B", "main").Trim());
        Assert.Equal(before, repo.Run("rev-parse", "main^1"));
        Assert.Equal(repo.Run("rev-parse", "feature"), repo.Run("rev-parse", "main^2"));
    }

    [Fact]
    public async Task Merge_checks_out_the_target_first_and_a_remote_source_merges_as_a_remote_tracking_branch()
    {
        using var repo = IntegrationTestSupport.Diverged();
        RemoteTestSupport.AddRemote(repo);
        repo.Run("push", "-q", "origin", "feature");
        repo.Run("fetch", "-q", "origin");
        repo.Run("switch", "-q", "feature");
        var open = await ChangeTestSupport.OpenAsync(repo);

        await RunAsync(open, repo, IntegrationKind.Merge, "origin/feature", "main");

        Assert.Equal("main", repo.Run("branch", "--show-current"));
        Assert.Equal("Merge remote-tracking branch 'origin/feature'", repo.Run("log", "-1", "--format=%B", "main").Trim());
    }

    [Fact]
    public async Task Rebase_checks_out_the_source_and_replays_its_own_commits_onto_the_target()
    {
        using var repo = IntegrationTestSupport.Diverged();
        var open = await ChangeTestSupport.OpenAsync(repo);

        var result = await RunAsync(open, repo, IntegrationKind.Rebase, "feature", "main");

        Assert.False(result.Conflicts);
        Assert.Equal("feature", repo.Run("branch", "--show-current"));
        Assert.Equal(repo.Run("rev-parse", "main"), repo.Run("rev-parse", "feature^"));
        Assert.Equal("feature work", IntegrationTestSupport.Subject(repo, "feature"));
        Assert.True(File.Exists(Path.Combine(repo.Path, "main.txt")));
    }

    [Fact]
    public async Task Changes_in_the_way_refuse_with_git_s_message_and_change_nothing()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base", "a.txt", content: "a\n");
        repo.Run("switch", "-q", "-c", "feature");
        repo.Commit("feature edit", "a.txt", content: "feature\n");
        repo.Run("switch", "-q", "main");
        repo.Commit("main work", "b.txt", content: "b\n");
        repo.WriteFile("a.txt", "my edit\n");
        var head = repo.Run("rev-parse", "HEAD");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var refused = await Assert.ThrowsAsync<GitException>(() => RunAsync(open, repo, IntegrationKind.Merge, "feature", "main"));

        Assert.Contains("a.txt", refused.Message);
        Assert.DoesNotContain("is now checked out", refused.Message);
        Assert.Equal(head, repo.Run("rev-parse", "HEAD"));
        Assert.Equal("my edit\n", File.ReadAllText(Path.Combine(repo.Path, "a.txt")));
        Assert.Null(OperationReader.Read(open.Location));
    }

    [Fact]
    public async Task A_check_out_followed_by_a_refused_merge_leaves_the_target_checked_out_and_says_so()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base", "a.txt", content: "a\n");
        repo.Run("switch", "-q", "-c", "feature");
        repo.Commit("feature edit", "a.txt", content: "feature\n");
        repo.Run("switch", "-q", "-c", "topic", "main");
        repo.WriteFile("a.txt", "my edit\n");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var refused = await Assert.ThrowsAsync<GitException>(() => RunAsync(open, repo, IntegrationKind.Merge, "feature", "main"));

        Assert.Contains("'main' is now checked out.", refused.Message);
        Assert.Equal("main", repo.Run("branch", "--show-current"));
        Assert.Equal("my edit\n", File.ReadAllText(Path.Combine(repo.Path, "a.txt")));
    }

    [Fact]
    public async Task A_moved_hash_refuses_and_nothing_runs()
    {
        using var repo = Ahead();
        var stale = IntegrationTestSupport.Request(repo, IntegrationKind.Merge, "feature", "main");
        repo.Commit("main moved", "later.txt");
        var head = repo.Run("rev-parse", "HEAD");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => open.IntegrateAsync(stale));
        var noHash = await Assert.ThrowsAsync<ArgumentException>(() => open.IntegrateAsync(stale with { SourceHash = null }));

        Assert.Equal("The branches changed; look again.", refused.Message);
        Assert.Contains("hash", noHash.Message);
        Assert.Equal(head, repo.Run("rev-parse", "HEAD"));
    }

    [Theory]
    [InlineData(IntegrationKind.Merge)]
    [InlineData(IntegrationKind.Rebase)]
    public async Task A_conflict_answers_conflicts_with_the_count_and_leaves_the_operation_in_progress(IntegrationKind kind)
    {
        using var repo = IntegrationTestSupport.Conflicting();
        var open = await ChangeTestSupport.OpenAsync(repo);

        var result = await RunAsync(open, repo, kind, "feature", "main");

        Assert.True(result.Conflicts);
        Assert.Equal(1, result.Conflicted);
        var state = await open.ReadOperationAsync();
        Assert.Equal(kind == IntegrationKind.Merge ? "merge" : "rebase", state!.Kind);
        Assert.Contains("<<<<<<<", File.ReadAllText(Path.Combine(repo.Path, "f.txt")));
    }

    [Fact]
    public async Task A_second_integration_while_one_is_in_progress_is_refused()
    {
        using var repo = IntegrationTestSupport.Conflicting();
        var open = await ChangeTestSupport.OpenAsync(repo);
        await RunAsync(open, repo, IntegrationKind.Merge, "feature", "main");

        var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => RunAsync(open, repo, IntegrationKind.Merge, "feature", "main"));

        Assert.Equal("A merge is in progress. Continue or abort it first.", refused.Message);
    }

    [Fact]
    public async Task Actions_that_would_change_nothing_or_run_in_another_worktree_are_refused_with_a_sentence()
    {
        using var repo = IntegrationTestSupport.Diverged();
        repo.Run("switch", "-q", "-c", "topic");
        var linked = repo.Sibling("linked");
        repo.Run("worktree", "add", "-q", linked, "main");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var elsewhere = await Assert.ThrowsAsync<WriteRefusedException>(() => RunAsync(open, repo, IntegrationKind.Merge, "feature", "main"));
        var diverged = await Assert.ThrowsAsync<WriteRefusedException>(() => RunAsync(open, repo, IntegrationKind.FastForward, "feature", "main"));
        var same = await Assert.ThrowsAsync<WriteRefusedException>(() => RunAsync(open, repo, IntegrationKind.Merge, "main", "main"));

        Assert.Contains("checked out in another worktree", elsewhere.Message);
        Assert.Contains("linked", elsewhere.Message);
        Assert.Contains("cannot be fast-forwarded", diverged.Message);
        Assert.Contains("already in", same.Message);
        Assert.Equal("topic", repo.Run("branch", "--show-current"));
    }

    [Fact]
    public async Task Auto_stash_settings_of_the_repository_never_stash_a_merge_or_a_rebase()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base", "a.txt", content: "a\n");
        repo.Run("switch", "-q", "-c", "feature");
        repo.Commit("feature edit", "a.txt", content: "feature\n");
        repo.Run("switch", "-q", "main");
        repo.Commit("main work", "b.txt", content: "b\n");
        repo.Run("config", "merge.autoStash", "true");
        repo.Run("config", "rebase.autoStash", "true");
        repo.WriteFile("a.txt", "my edit\n");
        repo.WriteFile("b.txt", "my other edit\n");
        var open = await ChangeTestSupport.OpenAsync(repo);

        // With git's own auto stash both would stash, run and pop; here each is refused with the changes still in place.
        await Assert.ThrowsAsync<GitException>(() => RunAsync(open, repo, IntegrationKind.Merge, "feature", "main"));
        await Assert.ThrowsAsync<GitException>(() => RunAsync(open, repo, IntegrationKind.Rebase, "feature", "main"));

        Assert.Equal(string.Empty, repo.Run("stash", "list"));
        Assert.Equal("my edit\n", File.ReadAllText(Path.Combine(repo.Path, "a.txt")));
        Assert.Equal("my other edit\n", File.ReadAllText(Path.Combine(repo.Path, "b.txt")));
        Assert.Equal("main", repo.Run("branch", "--show-current"));
    }

    [Fact]
    public async Task A_failing_pre_merge_commit_hook_refuses_with_its_output_and_says_the_merge_is_still_in_progress()
    {
        using var repo = IntegrationTestSupport.Diverged();
        RemoteTestSupport.WriteHook(Path.Combine(repo.Path, ".git"), "pre-merge-commit", "echo 'hook says no' >&2\nexit 1");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var refused = await Assert.ThrowsAsync<GitException>(() => RunAsync(open, repo, IntegrationKind.Merge, "feature", "main"));

        Assert.Contains("hook says no", refused.Message);
        Assert.Contains("still in progress", refused.Message);
        Assert.Equal(0, (await open.ReadOperationAsync())!.Conflicted);
    }

    [Theory]
    [InlineData(IntegrationKind.Merge)]
    [InlineData(IntegrationKind.Rebase)]
    public async Task No_command_opens_an_editor_even_when_one_is_configured(IntegrationKind kind)
    {
        using var repo = IntegrationTestSupport.Diverged();
        var marker = repo.Sibling("editor-ran");
        repo.Run("config", "core.editor", $"touch '{RemoteTestSupport.ForShell(marker)}'");
        repo.Run("config", "sequence.editor", $"touch '{RemoteTestSupport.ForShell(marker)}'");
        var open = await ChangeTestSupport.OpenAsync(repo);

        await RunAsync(open, repo, kind, "feature", "main");

        Assert.False(File.Exists(marker));
    }

    [Fact]
    public async Task A_tag_with_the_name_of_the_branch_is_refused_instead_of_merging_the_tag()
    {
        using var repo = IntegrationTestSupport.Diverged();
        repo.Run("tag", "feature", "main");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => RunAsync(open, repo, IntegrationKind.Merge, "feature", "main"));

        Assert.Contains("also names something else", refused.Message);
    }
}
