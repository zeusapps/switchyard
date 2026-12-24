using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>Step 8h: pull and push of a named branch, a branch of another worktree, and Update all branches. Only local bare repositories.</summary>
public sealed class SyncBranchTests
{
    /// <summary>
    /// <c>main</c> (checked out) and the named branches are pushed to <c>origin</c> with upstreams, at one commit. A clone plays
    /// "somebody else".
    /// </summary>
    private sealed class World : IDisposable
    {
        public World(params string[] branches)
        {
            Repo.Commit("base", "a.txt", content: "a\n");
            Origin = RemoteTestSupport.AddRemote(Repo);
            foreach (var branch in branches)
            {
                Repo.Run("branch", branch, "main");
            }

            Repo.Run(["push", "-q", "-u", "origin", "main", .. branches]);
            Clone = RemoteTestSupport.Clone(Repo, Origin, "elsewhere");
        }

        public GitTestRepo Repo { get; } = new();

        public string Origin { get; }

        public string Clone { get; }

        public string Tip(string revision) => Repo.Run("rev-parse", revision);

        /// <summary>Somebody else commits <paramref name="count"/> times to the remote branch. Returns the newest hash.</summary>
        public string Advance(string branch, int count = 1, string? file = null)
        {
            Repo.RunIn(Clone, "switch", "-q", branch);
            var hash = string.Empty;
            for (var i = 1; i <= count; i++)
            {
                hash = RemoteTestSupport.CommitIn(Repo, Clone, $"{branch} {i}", file ?? $"{branch.Replace('/', '-')}.txt");
            }

            Repo.RunIn(Clone, "push", "-q", "origin", branch);
            return hash;
        }

        /// <summary>A commit on a local branch of the repository, with no checkout.</summary>
        public string CommitTo(string branch)
        {
            var hash = Repo.Run("commit-tree", "-p", branch, "-m", "own " + branch, branch + "^{tree}");
            Repo.Run("update-ref", "refs/heads/" + branch, hash);
            return hash;
        }

        public string AddWorktree(string branch)
        {
            var path = Repo.Sibling("wt-" + branch.Replace('/', '-'));
            Repo.Run("worktree", "add", "-q", path, branch);
            return path;
        }

        public Task<OpenRepository> OpenAsync() => ChangeTestSupport.OpenAsync(Repo);

        /// <summary>The request as the interface makes it, with the hash and upstream that it shows now.</summary>
        public SyncRequest Request(SyncKind kind, string branch) => new(kind)
        {
            Branch = branch,
            Hash = Tip("refs/heads/" + branch),
            Upstream = ReferenceReader.ShortUpstream(Repo.Run("for-each-ref", "--format=%(upstream)", "refs/heads/" + branch)),
        };

        public void Dispose() => Repo.Dispose();
    }

    private static Task<SyncOutcome> RunAsync(OpenRepository open, SyncRequest request) => open.SyncAsync(request, null, CancellationToken.None);

    private static async Task<SyncOutcome> PullAsync(World world, string branch) => await RunAsync(await world.OpenAsync(), world.Request(SyncKind.Pull, branch));

    private static async Task<SyncOutcome> UpdateAllAsync(World world) => await RunAsync(await world.OpenAsync(), new SyncRequest(SyncKind.UpdateAll));

    private static string Read(string folder, string file) => File.ReadAllText(Path.Combine(folder, file));

    // ---- Pull any branch ---------------------------------------------------------------------------------------------------

    [Fact]
    public async Task Pull_of_a_branch_that_is_not_checked_out_moves_only_that_branch_whatever_the_fetch_settings_say()
    {
        using var world = new World("feature");
        var latest = world.Advance("feature", 2);
        var main = world.Tip("main");
        world.Repo.WriteFile("a.txt", "uncommitted\n");
        world.Repo.Run("config", "fetch.all", "true");
        world.Repo.Run("config", "fetch.prune", "true");
        var status = world.Repo.Run("status", "--porcelain");

        var outcome = await PullAsync(world, "feature");
        var again = await PullAsync(world, "feature");

        Assert.Equal(SyncOutcomeKind.Done, outcome.Kind);
        Assert.Equal(SyncOutcomeKind.UpToDate, again.Kind);
        Assert.Equal(latest, world.Tip("feature"));
        Assert.Equal(main, world.Tip("main"));
        Assert.Equal("main", world.Repo.Run("branch", "--show-current"));
        Assert.Equal(status, world.Repo.Run("status", "--porcelain"));
        Assert.Equal("uncommitted\n", Read(world.Repo.Path, "a.txt"));
    }

    [Fact]
    public async Task Pull_of_the_checked_out_branch_by_name_moves_its_files()
    {
        using var world = new World();
        var latest = world.Advance("main", file: "a.txt");

        var outcome = await PullAsync(world, "main");

        Assert.Equal(SyncOutcomeKind.Done, outcome.Kind);
        Assert.Equal(latest, world.Tip("HEAD"));
        Assert.Equal("main 1\n", Read(world.Repo.Path, "a.txt"));
    }

    [Fact]
    public async Task Pull_of_a_branch_with_a_local_upstream_moves_it_without_a_fetch()
    {
        using var world = new World();
        world.Repo.Run("branch", "--track", "topic", "main");
        var latest = world.CommitTo("main");

        var outcome = await PullAsync(world, "topic");

        Assert.Equal(SyncOutcomeKind.Done, outcome.Kind);
        Assert.Equal(latest, world.Tip("topic"));
    }

    [Fact]
    public async Task Pull_of_a_diverged_branch_says_so_and_moves_nothing()
    {
        using var world = new World("feature");
        world.Advance("feature");
        var own = world.CommitTo("feature");

        var outcome = await PullAsync(world, "feature");

        Assert.Equal(SyncOutcomeKind.Diverged, outcome.Kind);
        Assert.Contains("'feature' has diverged from origin/feature", outcome.Message);
        Assert.Equal(own, world.Tip("feature"));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task A_commit_made_between_the_fetch_and_the_move_is_kept(bool inAnotherWorktree)
    {
        using var world = new World("feature");
        world.Advance("feature");
        // With this off, git's fetch takes every update for a fast-forward unless the command asks for the check.
        world.Repo.Run("config", "fetch.showForcedUpdates", "false");
        var worktree = inAnotherWorktree ? world.AddWorktree("feature") : null;
        var open = await world.OpenAsync();
        var meanwhile = string.Empty;
        open.BeforeBranchMove = branch =>
        {
            meanwhile = worktree is null ? world.CommitTo(branch) : RemoteTestSupport.CommitIn(world.Repo, worktree, "meanwhile", "meanwhile.txt");
            return Task.CompletedTask;
        };

        var outcome = await RunAsync(open, world.Request(SyncKind.Pull, "feature"));

        Assert.Equal(SyncOutcomeKind.Diverged, outcome.Kind);
        Assert.Contains("was not moved", outcome.Message);
        Assert.Equal(meanwhile, world.Tip("feature"));
    }

    [Theory]
    [InlineData("moved")]
    [InlineData("upstream")]
    [InlineData("none")]
    public async Task Pull_is_refused_before_anything_runs_when_the_branch_is_not_what_was_shown(string what)
    {
        using var world = new World("feature");
        var request = world.Request(SyncKind.Pull, "feature");
        world.Advance("feature");
        var tracked = world.Tip("origin/feature");
        switch (what)
        {
            case "moved":
                world.CommitTo("feature");
                break;
            case "upstream":
                world.Repo.Run("branch", "--set-upstream-to=origin/main", "feature");
                break;
            default:
                world.Repo.Run("branch", "--unset-upstream", "feature");
                request = world.Request(SyncKind.Pull, "feature");
                break;
        }

        var open = await world.OpenAsync();

        await Assert.ThrowsAsync<WriteRefusedException>(() => RunAsync(open, request));
        Assert.Equal(tracked, world.Tip("origin/feature"));
    }

    [Fact]
    public async Task Pull_of_a_branch_whose_upstream_the_fetch_removes_fails_and_keeps_it()
    {
        using var world = new World("feature");
        var before = world.Tip("feature");
        world.Repo.RunIn(world.Clone, "push", "-q", "origin", "--delete", "feature");

        var outcome = await PullAsync(world, "feature");

        Assert.Equal(SyncOutcomeKind.Failed, outcome.Kind);
        Assert.Contains("no longer exists", outcome.Message);
        Assert.Equal(before, world.Tip("feature"));
    }

    // ---- A branch of another worktree --------------------------------------------------------------------------------------

    [Fact]
    public async Task Pull_of_a_branch_of_another_worktree_moves_the_branch_and_the_files_there()
    {
        using var world = new World("ABC-101");
        var latest = world.Advance("ABC-101");
        var worktree = world.AddWorktree("ABC-101");

        var outcome = await PullAsync(world, "ABC-101");

        Assert.Equal(SyncOutcomeKind.Done, outcome.Kind);
        Assert.Equal(latest, world.Tip("ABC-101"));
        Assert.Equal("ABC-101 1\n", Read(worktree, "ABC-101.txt"));
        Assert.Equal(string.Empty, world.Repo.RunIn(worktree, "status", "--porcelain"));
        Assert.Equal("main", world.Repo.Run("branch", "--show-current"));
    }

    [Fact]
    public async Task Changes_in_the_way_in_the_other_worktree_show_git_s_message_and_change_nothing()
    {
        using var world = new World("ABC-101");
        world.Advance("ABC-101", file: "a.txt");
        var worktree = world.AddWorktree("ABC-101");
        File.WriteAllText(Path.Combine(worktree, "a.txt"), "my edit\n");
        world.Repo.Run("config", "merge.autoStash", "true");
        var before = world.Tip("ABC-101");

        var outcome = await PullAsync(world, "ABC-101");

        Assert.Equal(SyncOutcomeKind.Failed, outcome.Kind);
        Assert.Contains("a.txt", outcome.Message);
        Assert.Equal(before, world.Tip("ABC-101"));
        Assert.Equal("my edit\n", Read(worktree, "a.txt"));
        Assert.Equal(string.Empty, world.Repo.Run("stash", "list"));
    }

    [Theory]
    [InlineData("folder")]
    [InlineData("dotgit")]
    public async Task Pull_is_refused_when_the_other_worktree_s_folder_is_gone(string what)
    {
        using var world = new World("ABC-101");
        world.Advance("ABC-101");
        var worktree = world.AddWorktree("ABC-101");
        var before = world.Tip("ABC-101");
        if (what == "folder")
        {
            Directory.Delete(worktree, recursive: true);
        }
        else
        {
            File.Delete(Path.Combine(worktree, ".git"));
        }

        var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => PullAsync(world, "ABC-101"));

        Assert.Contains("is gone", refused.Message);
        Assert.Equal(before, world.Tip("ABC-101"));
    }

    [Theory]
    [InlineData("merge")]
    [InlineData("rebase")]
    public async Task Pull_is_refused_while_a_merge_or_rebase_is_in_progress_in_the_other_worktree(string what)
    {
        using var world = new World("ABC-101");
        world.Advance("ABC-101");
        var worktree = world.AddWorktree("ABC-101");
        Unfinished(world, worktree, what);
        var before = world.Tip("ABC-101");

        var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => PullAsync(world, "ABC-101"));

        Assert.Contains($"A {what} is in progress in the worktree", refused.Message);
        Assert.Equal(before, world.Tip("ABC-101"));
    }

    /// <summary>Leaves a merge in the folder unfinished, with the branch where it was, or a rebase of the branch stopped on a conflict.</summary>
    private static void Unfinished(World world, string folder, string what)
    {
        var branch = world.Repo.RunIn(folder, "branch", "--show-current");
        world.Repo.RunIn(folder, "switch", "-q", "-c", "clash");
        RemoteTestSupport.CommitIn(world.Repo, folder, "theirs", "clash.txt");
        world.Repo.RunIn(folder, "switch", "-q", branch);
        if (what == "merge")
        {
            world.Repo.RunIn(folder, "merge", "-q", "--no-ff", "--no-commit", "clash");
            return;
        }

        RemoteTestSupport.CommitIn(world.Repo, folder, "ours", "clash.txt");
        Assert.Throws<InvalidOperationException>(() => world.Repo.RunIn(folder, "rebase", "clash"));
    }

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
