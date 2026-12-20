using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>The options read of the drop menu (decision 2 of step 10): what each action needs and whether it is offered. Reads only.</summary>
public sealed class IntegrationOptionsTests
{
    [Fact]
    public async Task A_target_that_can_be_fast_forwarded_offers_all_three_and_says_which_branch_each_checks_out()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base");
        repo.Run("switch", "-q", "-c", "feature");
        repo.Commit("one");
        repo.Commit("two");
        repo.Run("switch", "-q", "main");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var options = await open.ReadIntegrationAsync("feature", "main");

        Assert.True(options.CanFastForward);
        Assert.False(options.Contained);
        Assert.Equal(IntegrationTestSupport.Hash(repo, "feature"), options.SourceHash);
        Assert.Equal(IntegrationTestSupport.Hash(repo, "main"), options.TargetHash);
        Assert.Equal(new IntegrationChoice(true, "main", true, null), options.FastForward);
        Assert.Equal(new IntegrationChoice(true, "main", true, null), options.Merge);
        Assert.Equal(new IntegrationChoice(true, "feature", false, null), options.Rebase);
    }

    [Fact]
    public async Task Diverged_branches_cannot_fast_forward_and_a_checked_out_third_branch_needs_a_check_out_for_each_action()
    {
        using var repo = IntegrationTestSupport.Diverged();
        repo.Run("switch", "-q", "-c", "elsewhere");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var options = await open.ReadIntegrationAsync("feature", "main");

        Assert.False(options.CanFastForward);
        Assert.False(options.FastForward.Available);
        Assert.Equal(new IntegrationChoice(true, "main", false, null), options.Merge);
        Assert.Equal(new IntegrationChoice(true, "feature", false, null), options.Rebase);
    }

    [Fact]
    public async Task A_branch_that_is_already_in_the_target_offers_nothing()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base");
        repo.Run("switch", "-q", "-c", "feature");
        repo.Commit("one");
        repo.Run("switch", "-q", "main");
        repo.Merge("feature", "merged");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var options = await open.ReadIntegrationAsync("feature", "main");
        var same = await open.ReadIntegrationAsync("main", "main");

        Assert.True(options.Contained);
        Assert.False(options.CanFastForward);
        Assert.All([options.FastForward, options.Merge, options.Rebase], choice => Assert.False(choice.Available));
        Assert.True(same.Contained);
        Assert.All([same.FastForward, same.Merge, same.Rebase], choice => Assert.False(choice.Available));
    }

    [Fact]
    public async Task A_target_checked_out_in_another_worktree_names_that_worktree()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base");
        repo.Run("switch", "-q", "-c", "feature");
        repo.Commit("one");
        repo.Run("switch", "-q", "-c", "topic");
        var linked = repo.Sibling("linked");
        repo.Run("worktree", "add", "-q", linked, "main");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var options = await open.ReadIntegrationAsync("feature", "main");

        Assert.True(options.Merge.Available);
        Assert.False(options.Merge.CheckedOutHere);
        Assert.True(RepositoryPath.AreSame(linked, options.Merge.WorktreePath!));
        Assert.True(RepositoryPath.AreSame(linked, options.FastForward.WorktreePath!));
        Assert.Null(options.Rebase.WorktreePath);
    }

    [Fact]
    public async Task A_remote_source_can_be_merged_but_not_rebased_and_a_remote_target_can_only_be_rebased_onto()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base", "a.txt", content: "a\n");
        RemoteTestSupport.AddRemote(repo);
        repo.Run("push", "-q", "-u", "origin", "main");
        repo.Run("switch", "-q", "-c", "feature");
        repo.Commit("one");
        repo.Run("push", "-q", "origin", "feature");
        repo.Run("switch", "-q", "main");
        repo.Run("branch", "-q", "-D", "feature");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var fromRemote = await open.ReadIntegrationAsync("origin/feature", "main");
        repo.Run("branch", "-q", "feature", "origin/feature");
        var ontoRemote = await open.ReadIntegrationAsync("feature", "origin/main");

        Assert.True(fromRemote.SourceIsRemote);
        Assert.True(fromRemote.CanFastForward);
        Assert.True(fromRemote.FastForward.Available);
        Assert.True(fromRemote.Merge.Available);
        Assert.False(fromRemote.Rebase.Available);
        Assert.True(ontoRemote.TargetIsRemote);
        Assert.False(ontoRemote.Merge.Available);
        Assert.False(ontoRemote.FastForward.Available);
        Assert.True(ontoRemote.Rebase.Available);
    }

    [Fact]
    public async Task A_rebase_counts_the_own_commits_that_a_remote_branch_already_holds()
    {
        using var repo = IntegrationTestSupport.Diverged();
        RemoteTestSupport.AddRemote(repo);
        repo.Run("switch", "-q", "feature");
        repo.Commit("feature two", "feature.txt", content: "two\n");
        repo.Run("push", "-q", "-u", "origin", "feature");
        repo.Commit("feature three", "feature.txt", content: "three\n");
        repo.Run("switch", "-q", "main");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var options = await open.ReadIntegrationAsync("feature", "main");

        // Three own commits (work, two, three); two of them are on origin/feature.
        Assert.Equal(2, options.PushedCommits);
        Assert.Equal(0, (await open.ReadIntegrationAsync("main", "feature")).PushedCommits);
    }

    [Fact]
    public async Task A_name_that_does_not_exist_is_refused_and_one_that_looks_like_an_option_is_not_a_name()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base");
        var open = await ChangeTestSupport.OpenAsync(repo);

        await Assert.ThrowsAsync<WriteRefusedException>(() => open.ReadIntegrationAsync("nope", "main"));
        await Assert.ThrowsAsync<ArgumentException>(() => open.ReadIntegrationAsync("--all", "main"));
    }
}
