using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>Pull and merge, Pull and rebase (decision 3 of step 10), against local bare repositories.</summary>
public sealed class PullIntegrationTests
{
    private static Task<SyncOutcome> RunAsync(OpenRepository open, SyncKind kind) => open.SyncAsync(new SyncRequest(kind), null, CancellationToken.None);

    /// <summary>main with a commit of its own, and an upstream with one that the local branch lacks, in <c>other.txt</c> (no conflict) or <c>a.txt</c> (conflict).</summary>
    private static GitTestRepo Diverged(bool conflict, string? pullRebase = null)
    {
        var repo = new GitTestRepo();
        repo.Commit("one", "a.txt", content: "a\n");
        var origin = RemoteTestSupport.AddRemote(repo);
        repo.Run("push", "-q", "-u", "origin", "main");
        if (pullRebase is not null)
        {
            repo.Run("config", "pull.rebase", pullRebase);
        }

        repo.Commit("local", conflict ? "a.txt" : "local.txt", content: "local\n");
        var clone = RemoteTestSupport.Clone(repo, origin, "elsewhere");
        RemoteTestSupport.CommitIn(repo, clone, "remote", conflict ? "a.txt" : "other.txt");
        repo.RunIn(clone, "push", "-q", "origin", "main");
        return repo;
    }

    [Fact]
    public async Task Pull_and_merge_joins_both_with_a_merge_commit_and_the_branch_is_no_longer_behind()
    {
        using var repo = Diverged(conflict: false);
        var local = repo.Run("rev-parse", "HEAD");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var outcome = await RunAsync(open, SyncKind.PullMerge);

        Assert.Equal(SyncOutcomeKind.Done, outcome.Kind);
        Assert.Equal(2, IntegrationTestSupport.Parents(repo, "HEAD"));
        Assert.Equal(local, repo.Run("rev-parse", "HEAD^1"));
        Assert.Equal(repo.Run("rev-parse", "origin/main"), repo.Run("rev-parse", "HEAD^2"));
        Assert.Equal("0\t2", repo.Run("rev-list", "--left-right", "--count", "origin/main...HEAD"));
    }

    [Fact]
    public async Task Pull_and_rebase_replays_the_own_commit_on_top_of_the_upstream()
    {
        using var repo = Diverged(conflict: false);
        var open = await ChangeTestSupport.OpenAsync(repo);

        var outcome = await RunAsync(open, SyncKind.PullRebase);

        Assert.Equal(SyncOutcomeKind.Done, outcome.Kind);
        Assert.Equal(1, IntegrationTestSupport.Parents(repo, "HEAD"));
        Assert.Equal("local", IntegrationTestSupport.Subject(repo, "HEAD"));
        Assert.Equal(repo.Run("rev-parse", "origin/main"), repo.Run("rev-parse", "HEAD^"));
    }

    [Theory]
    [InlineData(SyncKind.PullMerge, "merge")]
    [InlineData(SyncKind.PullRebase, "rebase")]
    public async Task A_pull_that_stops_on_a_conflict_finishes_with_the_conflicts_outcome_and_the_operation_in_progress(SyncKind kind, string operation)
    {
        using var repo = Diverged(conflict: true);
        var open = await ChangeTestSupport.OpenAsync(repo);

        var outcome = await RunAsync(open, kind);

        Assert.Equal(SyncOutcomeKind.Conflicts, outcome.Kind);
        Assert.Equal(1, outcome.Conflicted);
        var state = await open.ReadOperationAsync();
        Assert.Equal(operation, state!.Kind);
        Assert.Equal(1, state.Conflicted);
    }

    [Theory]
    [InlineData(SyncKind.PullMerge, "true", 2)]
    [InlineData(SyncKind.PullRebase, "false", 1)]
    public async Task The_user_s_choice_decides_whatever_pull_rebase_says(SyncKind kind, string pullRebase, int parents)
    {
        using var repo = Diverged(conflict: false, pullRebase);
        var open = await ChangeTestSupport.OpenAsync(repo);

        var outcome = await RunAsync(open, kind);

        Assert.Equal(SyncOutcomeKind.Done, outcome.Kind);
        Assert.Equal(parents, IntegrationTestSupport.Parents(repo, "HEAD"));
    }

    [Fact]
    public async Task Nothing_to_integrate_is_up_to_date_and_a_stuck_operation_is_refused_in_planning_with_the_sentence()
    {
        using var repo = Diverged(conflict: true);
        var open = await ChangeTestSupport.OpenAsync(repo);
        await RunAsync(open, SyncKind.PullMerge);

        var again = await Assert.ThrowsAsync<WriteRefusedException>(() => open.CheckSyncAsync(new SyncRequest(SyncKind.PullRebase)));
        repo.Run("merge", "--abort");
        repo.Run("reset", "-q", "--hard", "origin/main");
        var nothing = await RunAsync(open, SyncKind.PullMerge);

        Assert.Equal("A merge is in progress. Continue or abort it first.", again.Message);
        Assert.Equal(SyncOutcomeKind.UpToDate, nothing.Kind);
    }

    [Fact]
    public async Task Pull_and_merge_fast_forwards_when_the_branch_has_no_commits_of_its_own()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "a.txt", content: "a\n");
        var origin = RemoteTestSupport.AddRemote(repo);
        repo.Run("push", "-q", "-u", "origin", "main");
        var clone = RemoteTestSupport.Clone(repo, origin, "elsewhere");
        RemoteTestSupport.CommitIn(repo, clone, "remote", "other.txt");
        repo.RunIn(clone, "push", "-q", "origin", "main");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var outcome = await RunAsync(open, SyncKind.PullMerge);

        Assert.Equal(SyncOutcomeKind.Done, outcome.Kind);
        Assert.Equal(1, IntegrationTestSupport.Parents(repo, "HEAD"));
        Assert.Equal(repo.Run("rev-parse", "origin/main"), repo.Run("rev-parse", "HEAD"));
    }

    [Fact]
    public async Task After_a_conflicting_Pull_and_rebase_the_target_is_the_upstream_not_its_symbolic_HEAD()
    {
        using var repo = Diverged(conflict: true);
        // Newer git creates this symbolic ref on fetch; make sure it exists whatever the version.
        repo.Run("remote", "set-head", "origin", "main");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var outcome = await RunAsync(open, SyncKind.PullRebase);
        var state = await open.ReadOperationAsync();

        Assert.Equal(SyncOutcomeKind.Conflicts, outcome.Kind);
        Assert.Equal("origin/main", state!.Target);
        Assert.Equal("main", state.Source);
    }
}
