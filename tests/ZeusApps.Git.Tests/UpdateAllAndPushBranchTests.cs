using ZeusApps.Git.Repositories;
using static ZeusApps.Git.Tests.SyncBranchTests;

namespace ZeusApps.Git.Tests;

/// <summary>
/// Update all branches and the push of any branch. Apart from <see cref="SyncBranchTests"/> only so that the two can run side
/// by side.
/// </summary>
public sealed class UpdateAllAndPushBranchTests
{
    // ---- Update all branches -----------------------------------------------------------------------------------------------

    [Fact]
    public async Task Update_all_moves_every_branch_that_is_only_behind_and_then_all_are_up_to_date()
    {
        using var world = new World("feature/a", "feature/b");
        var main = world.Advance("main");
        var a = world.Advance("feature/a");
        var b = world.Advance("feature/b");

        List<SyncProgressInfo> steps = [];

        var outcome = await (await world.OpenAsync()).SyncAsync(new SyncRequest(SyncKind.UpdateAll), steps.Add, CancellationToken.None);
        var again = await UpdateAllAsync(world);

        Assert.Equal(SyncOutcomeKind.Done, outcome.Kind);
        Assert.Equal(["feature/a", "feature/b", "main"], outcome.Updated);
        Assert.Empty(outcome.LeftOut!);
        Assert.Equal("Updated 3 branches.", outcome.Message);
        Assert.Equal([0, 33, 66], steps.Where(step => step.Phase == "Updating branches").Select(step => step.Percent!.Value));
        Assert.Equal((main, a, b), (world.Tip("main"), world.Tip("feature/a"), world.Tip("feature/b")));
        Assert.Equal(string.Empty, world.Repo.Run("status", "--porcelain"));
        Assert.Equal(SyncOutcomeKind.UpToDate, again.Kind);
        Assert.Equal("All branches are up to date.", again.Message);
        Assert.Empty(again.Updated!);
    }

    [Fact]
    public async Task Update_all_names_each_branch_that_is_behind_and_left_out_with_the_reason()
    {
        using var world = new World("feature/a", "feature/b", "ABC-101", "other", "gone");
        var a = world.Advance("feature/a");
        world.Advance("feature/b");
        world.Advance("ABC-101");
        world.Advance("main");
        var own = world.CommitTo("feature/b");
        var worktree = world.AddWorktree("ABC-101");
        world.Repo.Run("branch", "--set-upstream-to=origin/main", "other");
        world.Repo.RunIn(world.Clone, "push", "-q", "origin", "--delete", "gone");
        var held = world.Tip("ABC-101");
        var other = world.Tip("other");

        var outcome = await UpdateAllAsync(world);

        Assert.Equal(["feature/a", "main"], outcome.Updated);
        Assert.Equal(
            [("ABC-101", "otherWorktree"), ("feature/b", "diverged"), ("other", "otherUpstream")],
            outcome.LeftOut!.Select(left => (left.Branch, left.Reason)));
        // Git reports the worktree's real path (on macOS the temporary folder is reached through a link).
        Assert.True(RepositoryPath.AreSame(GitTestRepo.Real(worktree), outcome.LeftOut![0].Worktree!));
        Assert.Equal((a, own, held, other), (world.Tip("feature/a"), world.Tip("feature/b"), world.Tip("ABC-101"), world.Tip("other")));
    }

    [Fact]
    public async Task Update_all_goes_on_when_changes_are_in_the_way_of_the_checked_out_branch()
    {
        using var world = new World("feature");
        world.Advance("main", file: "a.txt");
        var feature = world.Advance("feature");
        world.Repo.WriteFile("a.txt", "my edit\n");
        var before = world.Tip("main");

        var outcome = await UpdateAllAsync(world);

        Assert.Equal(["feature"], outcome.Updated);
        var left = Assert.Single(outcome.LeftOut!);
        Assert.Equal(("main", "failed"), (left.Branch, left.Reason));
        Assert.Contains("a.txt", left.Message);
        Assert.Equal((before, feature), (world.Tip("main"), world.Tip("feature")));
        Assert.Equal("my edit\n", Read(world.Repo.Path, "a.txt"));
    }

    [Fact]
    public async Task Update_all_leaves_out_the_checked_out_branch_while_a_merge_is_in_progress_here()
    {
        using var world = new World("feature");
        world.Advance("main");
        var feature = world.Advance("feature");
        Unfinished(world, world.Repo.Path, "merge");
        var before = world.Tip("main");

        var outcome = await UpdateAllAsync(world);

        Assert.Equal(["feature"], outcome.Updated);
        var left = Assert.Single(outcome.LeftOut!);
        Assert.Equal(("main", "inProgress"), (left.Branch, left.Reason));
        Assert.Equal((before, feature), (world.Tip("main"), world.Tip("feature")));
    }

    [Fact]
    public async Task A_cancel_during_the_fetch_of_update_all_moves_no_branch()
    {
        using var world = new World("feature");
        world.Advance("main");
        world.Advance("feature");
        world.Repo.Run("fetch", "-q", "origin");
        var before = (world.Tip("main"), world.Tip("feature"));
        var marker = world.Repo.Sibling("upload-pack-started");
        world.Repo.Run("config", "remote.origin.uploadpack", $"touch '{RemoteTestSupport.ForShell(marker)}'; sleep 60; git-upload-pack");
        var open = await world.OpenAsync();
        using var cancel = new CancellationTokenSource();

        var running = open.SyncAsync(new SyncRequest(SyncKind.UpdateAll), null, cancel.Token);
        var guard = new CancellationTokenSource(TimeSpan.FromSeconds(60)).Token;
        while (!File.Exists(marker))
        {
            await Task.Delay(20, guard);
        }

        await cancel.CancelAsync();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => running);
        Assert.Equal(before, (world.Tip("main"), world.Tip("feature")));
    }

    // ---- Push any branch ---------------------------------------------------------------------------------------------------

    [Fact]
    public async Task Push_of_a_branch_that_is_not_checked_out_pushes_only_that_branch()
    {
        using var world = new World("feature");
        var own = world.CommitTo("feature");
        var main = world.CommitTo("main");
        var open = await world.OpenAsync();

        var outcome = await RunAsync(open, world.Request(SyncKind.Push, "feature"));

        Assert.Equal(SyncOutcomeKind.Done, outcome.Kind);
        Assert.Equal(own, world.Repo.RunIn(world.Origin, "rev-parse", "refs/heads/feature"));
        Assert.NotEqual(main, world.Repo.RunIn(world.Origin, "rev-parse", "refs/heads/main"));
    }

    [Fact]
    public async Task A_first_push_of_a_branch_that_is_not_checked_out_gives_it_the_upstream_of_its_name()
    {
        using var world = new World();
        world.Repo.Run("branch", "fresh", "main");
        var open = await world.OpenAsync();

        var outcome = await RunAsync(open, world.Request(SyncKind.Push, "fresh"));

        Assert.Equal(SyncOutcomeKind.Done, outcome.Kind);
        Assert.Equal(world.Tip("fresh"), world.Repo.RunIn(world.Origin, "rev-parse", "refs/heads/fresh"));
        Assert.Equal("origin/fresh", world.Repo.Run("for-each-ref", "--format=%(upstream:short)", "refs/heads/fresh"));
    }

    [Fact]
    public async Task A_rejected_push_of_a_named_branch_counts_what_that_branch_lacks_and_the_force_push_replaces_it()
    {
        using var world = new World("feature");
        var theirs = world.Advance("feature");
        var own = world.CommitTo("feature");
        // HEAD holds the remote's commit: counting against HEAD would say that nothing is lost.
        world.Repo.Run("fetch", "-q", "origin");
        world.Repo.Run("merge", "-q", "--ff-only", "origin/feature");
        var open = await world.OpenAsync();

        var rejected = await RunAsync(open, world.Request(SyncKind.Push, "feature"));
        var prepared = await RunAsync(open, world.Request(SyncKind.PrepareForcePush, "feature"));
        var forced = await RunAsync(open, world.Request(SyncKind.ForcePush, "feature") with { Lease = prepared.RemoteHash, NamedBranch = prepared.RemoteBranch });

        Assert.Equal(SyncOutcomeKind.Rejected, rejected.Kind);
        Assert.Equal("origin/feature", rejected.RemoteBranch);
        Assert.Equal((theirs, 1), (prepared.RemoteHash, prepared.LostCount));
        Assert.Equal(["feature 1"], prepared.LostSubjects);
        Assert.Equal(SyncOutcomeKind.Done, forced.Kind);
        Assert.Equal(own, world.Repo.RunIn(world.Origin, "rev-parse", "refs/heads/feature"));
    }

    [Fact]
    public async Task A_named_push_to_a_new_branch_leaves_the_upstream_of_another_name_alone()
    {
        using var world = new World("feature");
        world.Repo.Run("branch", "--set-upstream-to=origin/main", "feature");
        var own = world.CommitTo("feature");
        var main = world.Repo.RunIn(world.Origin, "rev-parse", "refs/heads/main");
        var open = await world.OpenAsync();

        var outcome = await RunAsync(open, world.Request(SyncKind.Push, "feature") with { NewBranch = true });

        Assert.Equal(SyncOutcomeKind.Done, outcome.Kind);
        Assert.Equal(own, world.Repo.RunIn(world.Origin, "rev-parse", "refs/heads/feature"));
        Assert.Equal(main, world.Repo.RunIn(world.Origin, "rev-parse", "refs/heads/main"));
    }

    [Theory]
    [InlineData(SyncKind.Push)]
    [InlineData(SyncKind.PrepareForcePush)]
    [InlineData(SyncKind.ForcePush)]
    public async Task A_push_of_a_named_branch_that_moved_since_it_was_shown_is_refused(SyncKind kind)
    {
        using var world = new World("feature");
        var request = world.Request(kind, "feature") with { Lease = string.Empty };
        world.CommitTo("feature");
        var open = await world.OpenAsync();

        var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => RunAsync(open, request));

        Assert.Contains("look again", refused.Message);
    }
}
