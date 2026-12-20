using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class BranchWriteTests
{
    private static string Current(GitTestRepo repo) => repo.Run("branch", "--show-current");

    [Fact]
    public async Task A_branch_is_created_at_the_checked_out_commit_and_at_an_older_one_with_and_without_check_out()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        var second = repo.Commit("two");
        var open = await ChangeTestSupport.OpenAsync(repo);

        await open.CreateBranchAsync("feature/login", second, checkout: true);
        Assert.Equal("feature/login", Current(repo));
        Assert.Equal(second, repo.Run("rev-parse", "feature/login"));

        await open.CreateBranchAsync("old", first, checkout: false);
        Assert.Equal("feature/login", Current(repo));
        Assert.Equal(first, repo.Run("rev-parse", "old"));

        await open.CreateBranchAsync("older-and-here", first, checkout: true);
        Assert.Equal("older-and-here", Current(repo));
        Assert.Equal(first, repo.Run("rev-parse", "HEAD"));
    }

    [Fact]
    public async Task A_repository_without_commits_cannot_create_a_branch()
    {
        using var repo = new GitTestRepo();
        var open = await ChangeTestSupport.OpenAsync(repo);

        await Assert.ThrowsAsync<WriteRefusedException>(() => open.CreateBranchAsync("feature", new string('a', 40), false));
        Assert.Equal(string.Empty, repo.Run("branch", "--list"));
    }

    [Fact]
    public async Task Check_out_carries_changes_that_do_not_collide()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one", "a.txt", content: "a\n");
        var open = await ChangeTestSupport.OpenAsync(repo);
        await open.CreateBranchAsync("topic", first, checkout: false);
        repo.WriteFile("a.txt", "carried\n");

        await open.CheckoutBranchAsync("topic", first);

        Assert.Equal("topic", Current(repo));
        Assert.Equal("carried\n", File.ReadAllText(Path.Combine(repo.Path, "a.txt")));
    }

    [Fact]
    public async Task Check_out_with_changes_in_the_way_changes_nothing_and_shows_git_s_message()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one", "a.txt", content: "1\n");
        repo.Run("switch", "-q", "-c", "topic");
        var topic = repo.Commit("two", "a.txt", content: "2\n");
        repo.Run("switch", "-q", "main");
        repo.WriteFile("a.txt", "3 uncommitted\n");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var failure = await Assert.ThrowsAsync<GitException>(() => open.CheckoutBranchAsync("topic", topic));

        Assert.Contains("a.txt", failure.Message);
        Assert.Equal("main", Current(repo));
        Assert.Equal(first, repo.Run("rev-parse", "HEAD"));
        Assert.Equal("3 uncommitted\n", File.ReadAllText(Path.Combine(repo.Path, "a.txt")));
    }

    [Fact]
    public async Task A_branch_that_another_worktree_has_checked_out_is_refused_with_git_s_message()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        var other = repo.Sibling("other-tree");
        repo.Run("worktree", "add", "-q", "-b", "elsewhere", other);
        var open = await ChangeTestSupport.OpenAsync(repo);

        var failure = await Assert.ThrowsAsync<GitException>(() => open.CheckoutBranchAsync("elsewhere", first));

        Assert.Contains("other-tree", failure.Message);
        Assert.Equal("main", Current(repo));
    }

    private static (string Remote, string FeatureHash) RemoteWithFeature(GitTestRepo repo)
    {
        repo.Commit("one");
        var remote = RemoteTestSupport.AddRemote(repo);
        repo.Run("push", "-q", "origin", "main");
        repo.Run("switch", "-q", "-c", "feature");
        var hash = repo.Commit("two");
        repo.Run("push", "-q", "origin", "feature");
        repo.Run("switch", "-q", "main");
        repo.Run("branch", "-q", "-D", "feature");
        return (remote, hash);
    }

    [Fact]
    public async Task A_remote_branch_without_a_local_one_becomes_a_local_branch_that_tracks_it_and_a_second_check_out_reuses_it()
    {
        using var repo = new GitTestRepo();
        var (_, hash) = RemoteWithFeature(repo);
        var open = await ChangeTestSupport.OpenAsync(repo);

        await open.CheckoutRemoteBranchAsync("origin/feature", hash);
        Assert.Equal("feature", Current(repo));
        Assert.Equal("origin/feature", repo.Run("rev-parse", "--abbrev-ref", "feature@{upstream}"));

        repo.Run("switch", "-q", "main");
        await open.CheckoutRemoteBranchAsync("origin/feature", hash);
        Assert.Equal("feature", Current(repo));
        Assert.Equal("feature\n  main".Replace("\n  ", "\n"), string.Join("\n", repo.Run("branch", "--format=%(refname:short)").ReplaceLineEndings("\n").Split('\n').Order()));
    }

    [Fact]
    public async Task A_local_branch_of_that_name_that_tracks_something_else_is_refused_and_nothing_changes()
    {
        using var repo = new GitTestRepo();
        var (_, hash) = RemoteWithFeature(repo);
        repo.Run("branch", "feature", "main");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => open.CheckoutRemoteBranchAsync("origin/feature", hash));

        Assert.Contains("already exists", refused.Message);
        Assert.Equal("main", Current(repo));
    }

    [Fact]
    public async Task Rename_keeps_the_upstream()
    {
        using var repo = new GitTestRepo();
        var (_, hash) = RemoteWithFeature(repo);
        var open = await ChangeTestSupport.OpenAsync(repo);
        await open.CheckoutRemoteBranchAsync("origin/feature", hash);
        repo.Run("switch", "-q", "main");

        await open.RenameBranchAsync("feature", hash, "feature-2");

        Assert.Equal("origin/feature", repo.Run("rev-parse", "--abbrev-ref", "feature-2@{upstream}"));
        Assert.Equal(hash, repo.Run("rev-parse", "feature-2"));
        Assert.Equal(string.Empty, repo.Run("branch", "--list", "feature"));
        await Assert.ThrowsAsync<WriteRefusedException>(() => open.RenameBranchAsync("feature-2", hash, "main"));
    }

    [Fact]
    public async Task A_rename_that_only_changes_the_letter_case_works_and_every_other_rename_never_overwrites_a_branch()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        repo.Run("branch", "feature");
        repo.Run("branch", "other");
        var open = await ChangeTestSupport.OpenAsync(repo);

        await open.RenameBranchAsync("feature", first, "Feature");
        var onlyCase = repo.Run("branch", "--format=%(refname:short)").Split('\n').Where(name => name.Equals("feature", StringComparison.OrdinalIgnoreCase)).ToList();
        await Assert.ThrowsAsync<WriteRefusedException>(() => open.RenameBranchAsync("Feature", first, "other"));
        await Assert.ThrowsAsync<WriteRefusedException>(() => open.RenameBranchAsync("Feature", first, "Feature"));

        Assert.Equal(["Feature"], onlyCase);
        Assert.Equal(first, repo.Run("rev-parse", "other"));
        Assert.Equal(first, repo.Run("rev-parse", "Feature"));
    }

    [Fact]
    public async Task A_merged_branch_is_deleted_without_a_question()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        repo.Run("branch", "merged");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var lost = await open.ReadLostCommitsAsync("merged", first);
        await open.DeleteBranchAsync("merged", first, force: false);

        Assert.Equal(0, lost.Count);
        Assert.Equal(string.Empty, repo.Run("branch", "--list", "merged"));
    }

    [Fact]
    public async Task An_unmerged_branch_reports_its_commits_and_is_deleted_only_with_the_matching_hash_and_a_confirmation()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.Run("switch", "-q", "-c", "topic");
        repo.Commit("two");
        var tip = repo.Commit("three");
        repo.Run("switch", "-q", "main");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var lost = await open.ReadLostCommitsAsync("topic", tip);
        var unconfirmed = await Assert.ThrowsAsync<WriteRefusedException>(() => open.DeleteBranchAsync("topic", tip, force: false));
        var moved = repo.Commit("on main", "m.txt");
        repo.Run("branch", "-f", "topic", moved);
        var stale = await Assert.ThrowsAsync<WriteRefusedException>(() => open.DeleteBranchAsync("topic", tip, force: true));
        repo.Run("branch", "-f", "topic", tip);
        await open.DeleteBranchAsync("topic", tip, force: true);

        Assert.Equal(2, lost.Count);
        Assert.Equal(["three", "two"], lost.Subjects);
        Assert.Contains("2 commits", unconfirmed.Message);
        Assert.Equal("The branches changed; look again.", stale.Message);
        Assert.Equal(string.Empty, repo.Run("branch", "--list", "topic"));
    }

    [Fact]
    public async Task The_checked_out_branch_cannot_be_deleted()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => open.DeleteBranchAsync("main", first, force: true));

        Assert.Contains("checked-out", refused.Message);
        Assert.Equal("main", Current(repo));
    }

    [Fact]
    public async Task A_failing_post_checkout_hook_shows_its_output()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        repo.Run("branch", "topic");
        RemoteTestSupport.WriteHook(Path.Combine(repo.Path, ".git"), "post-checkout", "echo hook-said-no >&2\nexit 1");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var failure = await Assert.ThrowsAsync<GitException>(() => open.CheckoutBranchAsync("topic", first));

        Assert.Contains("hook-said-no", failure.Message);
    }

    [Fact]
    public async Task A_lock_file_gives_git_s_message_and_the_write_is_not_retried()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        repo.Run("branch", "topic");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var lockFile = Path.Combine(repo.Path, ".git", "index.lock");
        File.WriteAllText(lockFile, string.Empty);

        try
        {
            var failure = await Assert.ThrowsAsync<GitException>(() => open.CheckoutBranchAsync("topic", first));
            Assert.Contains("index.lock", failure.Message);
        }
        finally
        {
            File.Delete(lockFile);
        }

        Assert.Equal("main", Current(repo));
    }
}
