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

    [Theory]
    [InlineData(false, false, 0, false)] // The branch already contains main and is one straight line: a rebase leaves it alone.
    [InlineData(true, false, 1, true)] // It took main in by a merge: a rebase rewrites it, though it contains main.
    [InlineData(true, true, 1, true)] // As before, and main has moved on since.
    public async Task The_merge_commits_of_the_source_tell_what_a_real_rebase_leaves(bool mergedMain, bool mainMovedOn, int merges, bool rewritten)
    {
        using var repo = new GitTestRepo();
        repo.Commit("base");
        repo.Run("switch", "-q", "-c", "feature");
        repo.Commit("one", "one.txt", content: "one\n");
        if (mergedMain)
        {
            repo.Run("switch", "-q", "main");
            repo.Commit("main work", "main.txt", content: "main\n");
            repo.Run("switch", "-q", "feature");
            repo.Run("merge", "-q", "--no-ff", "--no-edit", "main");
        }

        repo.Commit("two", "two.txt", content: "two\n");
        repo.Run("switch", "-q", "main");
        if (mainMovedOn)
        {
            repo.Commit("later", "later.txt", content: "later\n");
        }

        var open = await ChangeTestSupport.OpenAsync(repo);
        var before = IntegrationTestSupport.Hash(repo, "feature");

        var options = await open.ReadIntegrationAsync("feature", "main");
        await open.IntegrateAsync(new IntegrationRequest(IntegrationKind.Rebase, "feature", options.SourceHash, "main", options.TargetHash));

        Assert.Equal(merges, options.SourceMerges);
        Assert.Equal(mainMovedOn ? 1 : 0, options.TargetCommits);
        Assert.Equal(rewritten, IntegrationTestSupport.Hash(repo, "feature") != before);
        Assert.Equal((options.SourceCommits - options.SourceMerges).ToString(System.Globalization.CultureInfo.InvariantCulture), repo.Run("rev-list", "--count", "main..feature").Trim());
        Assert.Equal("0", repo.Run("rev-list", "--count", "--merges", "main..feature").Trim());
    }

    [Fact]
    public async Task Each_side_counts_the_commits_that_only_it_has()
    {
        using var repo = IntegrationTestSupport.Diverged();
        repo.Run("switch", "-q", "feature");
        repo.Commit("more");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var feature = int.Parse(repo.Run("rev-list", "--count", "main..feature").Trim(), System.Globalization.CultureInfo.InvariantCulture);
        var main = int.Parse(repo.Run("rev-list", "--count", "feature..main").Trim(), System.Globalization.CultureInfo.InvariantCulture);

        var options = await open.ReadIntegrationAsync("feature", "main");
        var reversed = await open.ReadIntegrationAsync("main", "feature");
        var same = await open.ReadIntegrationAsync("main", "main");

        Assert.NotEqual(feature, main);
        Assert.Equal((feature, main), (options.SourceCommits, options.TargetCommits));
        Assert.Equal((main, feature), (reversed.SourceCommits, reversed.TargetCommits));
        Assert.Equal((0, 0), (same.SourceCommits, same.TargetCommits));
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
        // Git reports the folder with its links resolved, which differs from the spelling given to it where the temporary folder is a link (macOS).
        var real = GitTestRepo.Real(linked);
        Assert.True(RepositoryPath.AreSame(real, options.Merge.WorktreePath!), $"expected {real} but was {options.Merge.WorktreePath}");
        Assert.True(RepositoryPath.AreSame(real, options.FastForward.WorktreePath!), $"expected {real} but was {options.FastForward.WorktreePath}");
        Assert.Null(options.Rebase.WorktreePath);
    }

    [Fact]
    public async Task A_worktree_added_through_a_link_is_named_by_git_s_own_spelling_of_it()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base");
        repo.Run("switch", "-q", "-c", "feature");
        repo.Commit("one");
        repo.Run("switch", "-q", "-c", "topic");
        var real = repo.Sibling("real-folder");
        Directory.CreateDirectory(real);
        var link = repo.Sibling("via");
        if (OperatingSystem.IsWindows())
        {
            repo.RunProgram("cmd", "/c", "mklink", "/J", link, real);
        }
        else
        {
            Directory.CreateSymbolicLink(link, real);
        }

        try
        {
            var linked = Path.Combine(link, "linked");
            repo.Run("worktree", "add", "-q", linked, "main");
            var open = await ChangeTestSupport.OpenAsync(repo);

            var options = await open.ReadIntegrationAsync("feature", "main");

            var expected = GitTestRepo.Real(Path.Combine(real, "linked"));
            Assert.True(RepositoryPath.AreSame(expected, options.Merge.WorktreePath!), $"was {options.Merge.WorktreePath}");
            Assert.Equal(expected, GitTestRepo.Real(linked), RepositoryPath.Comparer);
        }
        finally
        {
            // Removes only the link, never what it points to, so the folder can be cleaned up afterwards.
            Directory.Delete(link, recursive: false);
        }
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

    /// <summary>The read says whether a normal push works after the rebase; the rebase and the push to a bare repository are real.</summary>
    [Theory]
    [InlineData("-u origin feature", "feature", 2, true)]
    [InlineData("-u origin feature:elsewhere", "feature:elsewhere", 2, true)]
    [InlineData("origin feature", "feature", 2, true)] // No upstream: a push goes to the branch of the same name.
    [InlineData("origin feature:other", "feature", 2, false)] // Never pushed itself; only another branch has the commits.
    [InlineData("", "feature", 0, false)]
    public async Task A_force_push_is_announced_only_when_a_normal_push_would_fail(string published, string pushAfter, int pushed, bool force)
    {
        using var repo = IntegrationTestSupport.Diverged();
        RemoteTestSupport.AddRemote(repo);
        repo.Run("switch", "-q", "feature");
        repo.Commit("feature two", "feature.txt", content: "two\n");
        if (published.Length > 0)
        {
            repo.Run(["push", "-q", .. published.Split(' ')]);
        }

        var (options, rejected) = await RebaseAndPushAsync(repo, "main", pushAfter);

        Assert.Equal((pushed, force), (options.PushedCommits, options.ForcePush));
        Assert.Equal(force, rejected);
    }

    /// <summary>A branch made from <c>origin/main</c> tracks it; the Push question then offers the branch of the local name first.</summary>
    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task A_branch_that_tracks_another_name_is_judged_by_the_branch_of_its_own_name(bool published)
    {
        using var repo = IntegrationTestSupport.Diverged();
        RemoteTestSupport.AddRemote(repo);
        repo.Run("push", "-q", "-u", "origin", "main");
        repo.Run("switch", "-q", "feature");
        repo.Run("branch", "-q", "--set-upstream-to=origin/main");
        repo.Commit("feature two", "feature.txt", content: "two\n");
        if (published)
        {
            repo.Run("push", "-q", "origin", "feature");
        }

        var (options, rejected) = await RebaseAndPushAsync(repo, "main", "feature");

        Assert.Equal((published ? 2 : 0, published), (options.PushedCommits, options.ForcePush));
        Assert.Equal(published, rejected);
    }

    [Fact]
    public async Task A_branch_on_top_of_a_pushed_branch_needs_no_force_push()
    {
        using var repo = IntegrationTestSupport.Diverged();
        RemoteTestSupport.AddRemote(repo);
        repo.Run("push", "-q", "-u", "origin", "feature");
        repo.Run("switch", "-q", "-c", "child", "feature");
        repo.Commit("child work", "child.txt", content: "child\n");

        var (options, rejected) = await RebaseAndPushAsync(repo, "main", "child", "child");

        Assert.Equal((1, false), (options.PushedCommits, options.ForcePush));
        Assert.False(rejected);
    }

    [Fact]
    public async Task A_rebase_onto_the_own_upstream_needs_no_force_push()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base");
        RemoteTestSupport.AddRemote(repo);
        repo.Run("switch", "-q", "-c", "feature");
        repo.Run("push", "-q", "-u", "origin", "feature");
        repo.Commit("theirs", "theirs.txt", content: "theirs\n");
        repo.Run("push", "-q");
        repo.Run("reset", "-q", "--hard", "HEAD~1");
        repo.Commit("mine", "mine.txt", content: "mine\n");
        repo.Run("push", "-q", "origin", "feature:mine");

        var (options, rejected) = await RebaseAndPushAsync(repo, "origin/feature", "feature");

        Assert.Equal((1, false), (options.PushedCommits, options.ForcePush));
        Assert.False(rejected);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task A_rebase_that_changes_nothing_or_keeps_the_pushed_commits_reports_none_of_them(bool merged)
    {
        using var repo = new GitTestRepo();
        repo.Commit("base");
        RemoteTestSupport.AddRemote(repo);
        repo.Run("switch", "-q", "-c", "feature");
        var first = repo.Commit("one", "one.txt", content: "one\n").Trim();
        repo.Commit("two", "two.txt", content: "two\n");
        repo.Run("push", "-q", "-u", "origin", "feature");
        if (merged)
        {
            repo.Run("switch", "-q", "-c", "side", "main");
            repo.Commit("side work", "side.txt", content: "side\n");
            repo.Run("switch", "-q", "feature");
            repo.Run("merge", "-q", "--no-ff", "--no-edit", "side");
        }

        var before = IntegrationTestSupport.Hash(repo, "feature");

        var (options, rejected) = await RebaseAndPushAsync(repo, "main", "feature");

        Assert.Equal((0, false, merged ? 1 : 0, 2), (options.PushedCommits, options.ForcePush, options.SourceMerges, options.KeptCommits));
        Assert.False(rejected);
        Assert.Equal(merged, IntegrationTestSupport.Hash(repo, "feature") != before);
        Assert.Contains(first, repo.Run("rev-list", "main..feature"), StringComparison.Ordinal);
    }

    /// <summary>Reads the rebase of <paramref name="source"/>, runs it, and tries the push that the interface would send.</summary>
    private static async Task<(IntegrationOptions Options, bool Rejected)> RebaseAndPushAsync(GitTestRepo repo, string target, string push, string source = "feature")
    {
        repo.Run("switch", "-q", source);
        var open = await ChangeTestSupport.OpenAsync(repo);
        var options = await open.ReadIntegrationAsync(source, target);
        await open.IntegrateAsync(new IntegrationRequest(IntegrationKind.Rebase, source, options.SourceHash, target, options.TargetHash));
        return (options, Record.Exception(() => repo.Run("push", "-q", "origin", push)) is not null);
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
