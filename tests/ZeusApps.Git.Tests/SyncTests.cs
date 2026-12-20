using ZeusApps.Git.Processes;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>Fetch, pull, push, force push, push of a tag and delete on a remote, against local bare repositories.</summary>
public sealed class SyncTests
{
    private static Task<SyncOutcome> RunAsync(OpenRepository open, SyncRequest request) => open.SyncAsync(request, null, CancellationToken.None);

    private static Task<SyncOutcome> RunAsync(OpenRepository open, SyncKind kind) => RunAsync(open, new SyncRequest(kind));

    /// <summary>A repository with one commit on main, pushed to <c>origin</c> with main tracking it.</summary>
    private static (GitTestRepo Repo, string Remote, string First) WithOrigin()
    {
        var repo = new GitTestRepo();
        var first = repo.Commit("one", "a.txt", content: "a\n");
        var remote = RemoteTestSupport.AddRemote(repo);
        repo.Run("push", "-q", "-u", "origin", "main");
        return (repo, remote, first);
    }

    private static string RemoteBranch(GitTestRepo repo, string remote, string branch = "main") => repo.RunIn(remote, "rev-parse", "refs/heads/" + branch);

    [Fact]
    public async Task Fetch_updates_every_remote_prunes_deleted_branches_and_marks_the_upstream_gone()
    {
        var (repo, origin, first) = WithOrigin();
        using var _ = repo;
        var second = RemoteTestSupport.AddRemote(repo, "second");
        repo.Run("push", "-q", "second", "main");
        repo.Run("switch", "-q", "-c", "feature");
        repo.Commit("feature work");
        repo.Run("push", "-q", "-u", "origin", "feature");
        repo.Run("switch", "-q", "main");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var clone = RemoteTestSupport.Clone(repo, origin, "elsewhere");
        var newOnOrigin = RemoteTestSupport.CommitIn(repo, clone, "from origin clone");
        repo.RunIn(clone, "push", "-q", "origin", "main");
        repo.RunIn(clone, "push", "-q", "origin", "--delete", "feature");
        var other = RemoteTestSupport.Clone(repo, second, "second-clone");
        var newOnSecond = RemoteTestSupport.CommitIn(repo, other, "from second clone");
        repo.RunIn(other, "push", "-q", "origin", "main");

        var outcome = await RunAsync(open, SyncKind.Fetch);
        var again = await RunAsync(open, SyncKind.Fetch);

        Assert.Equal(SyncOutcomeKind.Done, outcome.Kind);
        Assert.Equal(SyncOutcomeKind.UpToDate, again.Kind);
        Assert.Equal(newOnOrigin, repo.Run("rev-parse", "origin/main"));
        Assert.Equal(newOnSecond, repo.Run("rev-parse", "second/main"));
        Assert.Equal(first, repo.Run("rev-parse", "main"));
        Assert.Equal(string.Empty, repo.Run("branch", "-r", "--list", "origin/feature"));
        Assert.Equal("[gone]", repo.Run("for-each-ref", "--format=%(upstream:track)", "refs/heads/feature"));
    }

    [Fact]
    public async Task Fetch_without_a_remote_is_refused()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var open = await ChangeTestSupport.OpenAsync(repo);

        await Assert.ThrowsAsync<WriteRefusedException>(() => RunAsync(open, SyncKind.Fetch));
    }

    [Fact]
    public async Task Pull_fast_forwards_when_the_branch_has_no_commits_of_its_own_and_then_is_up_to_date()
    {
        var (repo, origin, _) = WithOrigin();
        using var _ = repo;
        var open = await ChangeTestSupport.OpenAsync(repo);
        var clone = RemoteTestSupport.Clone(repo, origin, "elsewhere");
        RemoteTestSupport.CommitIn(repo, clone, "two", "a.txt");
        var latest = RemoteTestSupport.CommitIn(repo, clone, "three", "a.txt");
        repo.RunIn(clone, "push", "-q", "origin", "main");

        var pulled = await RunAsync(open, SyncKind.Pull);
        var again = await RunAsync(open, SyncKind.Pull);

        Assert.Equal(SyncOutcomeKind.Done, pulled.Kind);
        Assert.Equal(SyncOutcomeKind.UpToDate, again.Kind);
        Assert.Equal(latest, repo.Run("rev-parse", "HEAD"));
        Assert.Equal("three\n", File.ReadAllText(Path.Combine(repo.Path, "a.txt")));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task A_diverged_pull_changes_nothing_and_pull_rebase_in_the_configuration_changes_nothing_either(bool pullRebase)
    {
        var (repo, origin, _) = WithOrigin();
        using var _ = repo;
        if (pullRebase)
        {
            repo.Run("config", "pull.rebase", "true");
        }

        var own = repo.Commit("local only", "local.txt");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var clone = RemoteTestSupport.Clone(repo, origin, "elsewhere");
        var theirs = RemoteTestSupport.CommitIn(repo, clone, "remote only");
        repo.RunIn(clone, "push", "-q", "origin", "main");

        var outcome = await RunAsync(open, SyncKind.Pull);

        Assert.Equal(SyncOutcomeKind.Diverged, outcome.Kind);
        Assert.Contains("diverged", outcome.Message);
        Assert.Equal(own, repo.Run("rev-parse", "HEAD"));
        Assert.Equal(theirs, repo.Run("rev-parse", "origin/main"));
        Assert.Equal(string.Empty, repo.Run("status", "--porcelain"));
    }

    [Fact]
    public async Task Pull_fast_forwards_also_with_pull_rebase_in_the_configuration()
    {
        var (repo, origin, _) = WithOrigin();
        using var _ = repo;
        repo.Run("config", "pull.rebase", "true");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var clone = RemoteTestSupport.Clone(repo, origin, "elsewhere");
        var theirs = RemoteTestSupport.CommitIn(repo, clone, "remote only");
        repo.RunIn(clone, "push", "-q", "origin", "main");

        var outcome = await RunAsync(open, SyncKind.Pull);

        Assert.Equal(SyncOutcomeKind.Done, outcome.Kind);
        Assert.Equal(theirs, repo.Run("rev-parse", "HEAD"));
        Assert.Equal(1, int.Parse(repo.Run("rev-list", "--count", "--merges", "--all")) + 1);
    }

    [Fact]
    public async Task Pull_without_an_upstream_is_refused()
    {
        var (repo, _, _) = WithOrigin();
        using var _ = repo;
        repo.Run("switch", "-q", "-c", "lonely");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => RunAsync(open, SyncKind.Pull));

        Assert.Contains("no upstream", refused.Message);
    }

    [Fact]
    public async Task Pull_with_changes_in_the_way_shows_git_s_message_and_changes_nothing()
    {
        var (repo, origin, first) = WithOrigin();
        using var _ = repo;
        var open = await ChangeTestSupport.OpenAsync(repo);
        var clone = RemoteTestSupport.Clone(repo, origin, "elsewhere");
        RemoteTestSupport.CommitIn(repo, clone, "remote change", "a.txt");
        repo.RunIn(clone, "push", "-q", "origin", "main");
        repo.WriteFile("a.txt", "uncommitted\n");

        var outcome = await RunAsync(open, SyncKind.Pull);

        Assert.Equal(SyncOutcomeKind.Failed, outcome.Kind);
        Assert.Contains("a.txt", outcome.Message);
        Assert.Equal(first, repo.Run("rev-parse", "HEAD"));
        Assert.Equal("uncommitted\n", File.ReadAllText(Path.Combine(repo.Path, "a.txt")));
    }

    [Fact]
    public async Task Push_sends_new_commits_and_a_second_push_is_up_to_date()
    {
        var (repo, origin, _) = WithOrigin();
        using var _ = repo;
        repo.Commit("two", "a.txt");
        var tip = repo.Commit("three", "a.txt");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var pushed = await RunAsync(open, SyncKind.Push);
        var again = await RunAsync(open, SyncKind.Push);

        Assert.Equal(SyncOutcomeKind.Done, pushed.Kind);
        Assert.Equal(SyncOutcomeKind.UpToDate, again.Kind);
        Assert.Equal(tip, RemoteBranch(repo, origin));
    }

    [Fact]
    public async Task A_first_push_sets_the_upstream_and_with_two_remotes_goes_only_to_the_chosen_one()
    {
        var (repo, origin, _) = WithOrigin();
        using var _ = repo;
        var second = RemoteTestSupport.AddRemote(repo, "second");
        repo.Run("switch", "-q", "-c", "topic");
        var tip = repo.Commit("topic work");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var unchosen = await Assert.ThrowsAsync<WriteRefusedException>(() => RunAsync(open, SyncKind.Push));
        var outcome = await RunAsync(open, new SyncRequest(SyncKind.Push) { Remote = "second" });

        Assert.Contains("remote", unchosen.Message);
        Assert.Equal(SyncOutcomeKind.Done, outcome.Kind);
        Assert.Equal(tip, RemoteBranch(repo, second, "topic"));
        Assert.Equal(string.Empty, repo.RunIn(origin, "branch", "--list", "topic"));
        Assert.Equal("second/topic", repo.Run("rev-parse", "--abbrev-ref", "topic@{upstream}"));
    }

    [Fact]
    public async Task A_push_to_a_new_branch_sets_the_upstream_to_the_branch_of_its_own_name()
    {
        var (repo, origin, first) = WithOrigin();
        using var _ = repo;
        repo.Run("push", "-q", "origin", "main:develop");
        repo.Run("switch", "-q", "-c", "feature");
        repo.Run("branch", "-q", "--set-upstream-to=origin/develop");
        var tip = repo.Commit("feature work");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var outcome = await RunAsync(open, new SyncRequest(SyncKind.Push) { NewBranch = true });

        Assert.Equal(SyncOutcomeKind.Done, outcome.Kind);
        Assert.Equal(tip, RemoteBranch(repo, origin, "feature"));
        Assert.Equal(first, RemoteBranch(repo, origin, "develop"));
        Assert.Equal("origin/feature", repo.Run("rev-parse", "--abbrev-ref", "feature@{upstream}"));
    }

    [Theory]
    [InlineData("feature/x", "refs/remotes/origin/develop", "origin", "refs/heads/develop", "origin/develop", "origin")]
    [InlineData("feature/x", "refs/remotes/origin/feature/x", "origin", "refs/heads/feature/x", null, null)]
    [InlineData("feature/x", "refs/remotes/team/x/develop", "team/x", "refs/heads/develop", "team/x/develop", "team/x")]
    [InlineData("feature/x", "refs/heads/develop", ".", "refs/heads/develop", null, null)]
    [InlineData("feature/x", "", "", "", null, null)]
    public void A_branch_that_tracks_a_branch_of_another_name_is_marked_from_git_s_own_remote_and_ref(string branch, string upstream, string remoteName, string remoteRef, string? other, string? otherRemote)
    {
        var record = string.Join(GitCommands.FieldSeparator, "refs/heads/" + branch, "aaaa", string.Empty, " ", upstream, string.Empty, string.Empty, remoteName, remoteRef) + "\0";

        var parsed = ReferenceReader.ParseReferences(record).Single();

        Assert.Equal((other, otherRemote), (parsed.OtherUpstream, parsed.OtherUpstreamRemote));
    }

    [Fact]
    public async Task After_a_rejected_push_to_a_new_branch_the_force_push_acts_on_that_branch_and_never_on_the_other_upstream()
    {
        var (repo, origin, first) = WithOrigin();
        using var _ = repo;
        repo.Run("push", "-q", "origin", "main:develop");
        repo.Run("switch", "-q", "-c", "feature/x");
        repo.Run("branch", "-q", "--set-upstream-to=origin/develop");
        var clone = RemoteTestSupport.Clone(repo, origin, "elsewhere");
        repo.RunIn(clone, "switch", "-q", "-c", "feature/x");
        var theirs = RemoteTestSupport.CommitIn(repo, clone, "remote only");
        repo.RunIn(clone, "push", "-q", "origin", "feature/x");
        var own = repo.Commit("feature work");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var rejected = await RunAsync(open, new SyncRequest(SyncKind.Push) { NewBranch = true, Upstream = "origin/develop" });
        var prepared = await RunAsync(open, new SyncRequest(SyncKind.PrepareForcePush) { NewBranch = true });
        var forced = await RunAsync(open, new SyncRequest(SyncKind.ForcePush) { NewBranch = true, Lease = prepared.RemoteHash, NamedBranch = prepared.RemoteBranch });

        Assert.Equal((SyncOutcomeKind.Rejected, "origin/feature/x"), (rejected.Kind, rejected.RemoteBranch));
        Assert.Equal(("origin/feature/x", theirs), (prepared.RemoteBranch, prepared.RemoteHash));
        Assert.Equal(SyncOutcomeKind.Done, forced.Kind);
        Assert.Equal(own, RemoteBranch(repo, origin, "feature/x"));
        Assert.Equal(first, RemoteBranch(repo, origin, "develop"));
        Assert.Equal("origin/feature/x", repo.Run("rev-parse", "--abbrev-ref", "feature/x@{upstream}"));
    }

    [Fact]
    public async Task A_force_push_is_refused_when_its_target_is_not_the_branch_the_question_named()
    {
        var (repo, origin, first) = WithOrigin();
        using var _ = repo;
        repo.Run("push", "-q", "origin", "main:develop");
        repo.Run("switch", "-q", "-c", "feature/x");
        repo.Run("branch", "-q", "--set-upstream-to=origin/develop");
        repo.Commit("feature work");
        var open = await ChangeTestSupport.OpenAsync(repo);

        // The question named origin/feature/x (a new-branch push), but the request no longer carries the choice: the plan is origin/develop.
        var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => RunAsync(open, new SyncRequest(SyncKind.ForcePush) { Lease = first, NamedBranch = "origin/feature/x" }));

        Assert.Contains("Look at the branch again", refused.Message);
        Assert.Equal(first, RemoteBranch(repo, origin, "develop"));
    }

    [Fact]
    public async Task A_push_is_refused_when_the_upstream_is_not_the_one_that_was_shown()
    {
        var (repo, origin, first) = WithOrigin();
        using var _ = repo;
        repo.Run("push", "-q", "origin", "main:develop");
        repo.Run("switch", "-q", "-c", "feature");
        repo.Run("branch", "-q", "--set-upstream-to=origin/develop");
        repo.Commit("feature work");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => RunAsync(open, new SyncRequest(SyncKind.Push) { Upstream = "origin/main" }));
        var shown = await RunAsync(open, new SyncRequest(SyncKind.Push) { Upstream = "origin/develop" });

        Assert.Contains("upstream has changed", refused.Message);
        Assert.Equal(SyncOutcomeKind.Done, shown.Kind);
        Assert.NotEqual(first, RemoteBranch(repo, origin, "develop"));
    }

    [Fact]
    public async Task A_first_push_with_one_remote_needs_no_choice()
    {
        var (repo, origin, _) = WithOrigin();
        using var _ = repo;
        repo.Run("switch", "-q", "-c", "topic");
        var tip = repo.Commit("topic work");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var outcome = await RunAsync(open, SyncKind.Push);

        Assert.Equal(SyncOutcomeKind.Done, outcome.Kind);
        Assert.Equal(tip, RemoteBranch(repo, origin, "topic"));
        Assert.Equal("origin/topic", repo.Run("rev-parse", "--abbrev-ref", "topic@{upstream}"));
    }

    [Fact]
    public async Task A_failing_pre_push_hook_shows_its_output_and_nothing_is_pushed()
    {
        var (repo, origin, first) = WithOrigin();
        using var _ = repo;
        repo.Commit("two", "a.txt");
        RemoteTestSupport.WriteHook(Path.Combine(repo.Path, ".git"), "pre-push", "echo hook-refused-the-push >&2\nexit 1");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var outcome = await RunAsync(open, SyncKind.Push);

        Assert.Equal(SyncOutcomeKind.Failed, outcome.Kind);
        Assert.Contains("hook-refused-the-push", outcome.Message);
        Assert.Equal(first, RemoteBranch(repo, origin));
    }

    /// <summary>The remote has a commit that the local branch lacks. With <paramref name="fetched"/> the last fetch has seen it (a non-fast-forward rejection); without, it has not ("fetch first").</summary>
    private static async Task<(GitTestRepo Repo, string Origin, string Clone, string Fetched, string Theirs, string Own, OpenRepository Open)> RejectedSetupAsync(bool fetched = true)
    {
        var (repo, origin, first) = WithOrigin();
        var clone = RemoteTestSupport.Clone(repo, origin, "elsewhere");
        var theirs = RemoteTestSupport.CommitIn(repo, clone, "remote only");
        repo.RunIn(clone, "push", "-q", "origin", "main");
        if (fetched)
        {
            repo.Run("fetch", "-q", "origin");
        }

        var own = repo.Commit("local only", "local.txt");
        return (repo, origin, clone, fetched ? theirs : first, theirs, own, await ChangeTestSupport.OpenAsync(repo));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task A_rejected_push_names_the_remote_branch_and_its_last_fetched_hash_and_changes_nothing(bool fetchedBefore)
    {
        var (repo, origin, _, fetched, theirs, own, open) = await RejectedSetupAsync(fetchedBefore);
        using var _ = repo;

        var outcome = await RunAsync(open, SyncKind.Push);

        Assert.Equal(SyncOutcomeKind.Rejected, outcome.Kind);
        Assert.Equal("origin/main", outcome.RemoteBranch);
        Assert.Equal(fetched, outcome.RemoteHash);
        Assert.Contains("rejected", outcome.Message);
        Assert.Equal(theirs, RemoteBranch(repo, origin));
        Assert.Equal(own, repo.Run("rev-parse", "HEAD"));
    }

    [Fact]
    public async Task Force_push_with_the_lease_of_the_last_fetched_hash_replaces_the_remote_branch()
    {
        var (repo, origin, _, fetched, _, own, open) = await RejectedSetupAsync();
        using var _ = repo;

        var outcome = await RunAsync(open, new SyncRequest(SyncKind.ForcePush) { Lease = fetched });

        Assert.Equal(SyncOutcomeKind.Done, outcome.Kind);
        Assert.Equal(own, RemoteBranch(repo, origin));
    }

    [Fact]
    public async Task Force_push_is_refused_when_the_remote_moved_after_the_last_fetch()
    {
        var (repo, origin, clone, fetched, _, _, open) = await RejectedSetupAsync();
        using var _ = repo;
        var newest = RemoteTestSupport.CommitIn(repo, clone, "pushed after the fetch");
        repo.RunIn(clone, "push", "-q", "origin", "main");

        var outcome = await RunAsync(open, new SyncRequest(SyncKind.ForcePush) { Lease = fetched });

        Assert.Equal(SyncOutcomeKind.Failed, outcome.Kind);
        Assert.Contains("stale info", outcome.Message);
        Assert.Equal(newest, RemoteBranch(repo, origin));
    }

    [Fact]
    public async Task A_force_push_without_a_lease_is_not_a_request_and_an_empty_lease_expects_an_absent_remote_branch()
    {
        var (repo, origin, _) = WithOrigin();
        using var _ = repo;
        repo.Run("switch", "-q", "-c", "topic");
        var tip = repo.Commit("topic work");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var clone = RemoteTestSupport.Clone(repo, origin, "elsewhere");
        repo.RunIn(clone, "switch", "-q", "-c", "topic");
        var theirs = RemoteTestSupport.CommitIn(repo, clone, "somebody created it");
        repo.RunIn(clone, "push", "-q", "origin", "topic");

        await Assert.ThrowsAsync<ArgumentException>(() => RunAsync(open, SyncKind.ForcePush));
        await Assert.ThrowsAsync<ArgumentException>(() => RunAsync(open, new SyncRequest(SyncKind.ForcePush) { Lease = "not-a-hash" }));
        var raced = await RunAsync(open, new SyncRequest(SyncKind.ForcePush) { Lease = string.Empty });
        repo.RunIn(clone, "push", "-q", "origin", "--delete", "topic");
        var free = await RunAsync(open, new SyncRequest(SyncKind.ForcePush) { Lease = string.Empty });

        Assert.Equal(SyncOutcomeKind.Failed, raced.Kind);
        Assert.NotEqual(theirs, tip);
        Assert.Equal(SyncOutcomeKind.Done, free.Kind);
        Assert.Equal(tip, RemoteBranch(repo, origin, "topic"));
    }

    [Fact]
    public async Task A_tag_is_pushed_and_a_different_tag_of_that_name_on_the_remote_is_refused_without_forcing()
    {
        var (repo, origin, first) = WithOrigin();
        using var _ = repo;
        repo.Run("tag", "v1.0");
        var second = repo.Commit("two");
        repo.Run("tag", "v2.0");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var pushed = await RunAsync(open, new SyncRequest(SyncKind.PushTag) { Tag = "v1.0", Hash = first });
        repo.Run("tag", "-f", "v1.0", second);
        var differs = await RunAsync(open, new SyncRequest(SyncKind.PushTag) { Tag = "v1.0", Hash = second });
        var stale = await Assert.ThrowsAsync<WriteRefusedException>(() => RunAsync(open, new SyncRequest(SyncKind.PushTag) { Tag = "v2.0", Hash = first }));

        Assert.Equal(SyncOutcomeKind.Done, pushed.Kind);
        Assert.Equal(SyncOutcomeKind.Failed, differs.Kind);
        Assert.Contains("already exists", differs.Message);
        Assert.Equal(first, repo.RunIn(origin, "rev-parse", "refs/tags/v1.0"));
        Assert.Equal("The tags changed; look again.", stale.Message);
    }

    [Fact]
    public async Task Delete_on_the_remote_removes_the_remote_branch_and_keeps_the_local_one()
    {
        var (repo, origin, _) = WithOrigin();
        using var _ = repo;
        repo.Run("switch", "-q", "-c", "old");
        repo.Commit("old work");
        repo.Run("push", "-q", "origin", "old");
        repo.Run("switch", "-q", "main");
        var shown = repo.Run("rev-parse", "origin/old");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var stale = await Assert.ThrowsAsync<WriteRefusedException>(() => RunAsync(open, new SyncRequest(SyncKind.DeleteRemoteBranch) { Remote = "origin", Branch = "old", Hash = new string('1', 40) }));
        var outcome = await RunAsync(open, new SyncRequest(SyncKind.DeleteRemoteBranch) { Remote = "origin", Branch = "old", Hash = shown });

        Assert.Equal("The branches changed; look again.", stale.Message);
        Assert.Equal(SyncOutcomeKind.Done, outcome.Kind);
        Assert.Equal(string.Empty, repo.RunIn(origin, "branch", "--list", "old"));
        Assert.Equal(string.Empty, repo.Run("branch", "-r", "--list", "origin/old"));
        Assert.Equal(shown, repo.Run("rev-parse", "old"));
    }

    // ---- PM-001: prepare a force push ------------------------------------------------------------------------------------

    private static Task<SyncOutcome> PrepareAsync(OpenRepository open, string? remote = null) => RunAsync(open, new SyncRequest(SyncKind.PrepareForcePush) { Remote = remote });

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Prepare_force_push_fetches_the_remote_branch_names_what_would_be_lost_and_the_force_push_with_that_lease_succeeds(bool fetchedBefore)
    {
        var (repo, origin, _, _, theirs, own, open) = await RejectedSetupAsync(fetchedBefore);
        using var _ = repo;
        var rejected = await RunAsync(open, SyncKind.Push);

        var prepared = await PrepareAsync(open);
        var forced = await RunAsync(open, new SyncRequest(SyncKind.ForcePush) { Lease = prepared.RemoteHash });

        Assert.Equal(SyncOutcomeKind.Rejected, rejected.Kind);
        Assert.Equal(SyncOutcomeKind.Done, prepared.Kind);
        Assert.Equal("origin/main", prepared.RemoteBranch);
        Assert.Equal(theirs, prepared.RemoteHash);
        Assert.Equal(1, prepared.LostCount);
        Assert.Equal(["remote only"], prepared.LostSubjects);
        Assert.Equal(SyncOutcomeKind.Done, forced.Kind);
        Assert.Equal(own, RemoteBranch(repo, origin));
        Assert.Equal(own, repo.Run("rev-parse", "origin/main"));
    }

    [Fact]
    public async Task A_rejected_first_push_has_no_remote_hash_and_prepare_force_push_finds_the_branch_so_the_force_push_succeeds()
    {
        var (repo, origin, _) = WithOrigin();
        using var _ = repo;
        repo.Run("switch", "-q", "-c", "topic");
        var tip = repo.Commit("topic work");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var clone = RemoteTestSupport.Clone(repo, origin, "elsewhere");
        repo.RunIn(clone, "switch", "-q", "-c", "topic");
        var theirs = RemoteTestSupport.CommitIn(repo, clone, "somebody created it");
        repo.RunIn(clone, "push", "-q", "origin", "topic");

        var rejected = await RunAsync(open, SyncKind.Push);
        var prepared = await PrepareAsync(open);
        var forced = await RunAsync(open, new SyncRequest(SyncKind.ForcePush) { Lease = prepared.RemoteHash });

        Assert.Equal(SyncOutcomeKind.Rejected, rejected.Kind);
        Assert.Null(rejected.RemoteHash);
        Assert.Equal("origin/topic", prepared.RemoteBranch);
        Assert.Equal(theirs, prepared.RemoteHash);
        Assert.Equal(1, prepared.LostCount);
        Assert.Equal(SyncOutcomeKind.Done, forced.Kind);
        Assert.Equal(tip, RemoteBranch(repo, origin, "topic"));
        Assert.Equal("origin/topic", repo.Run("rev-parse", "--abbrev-ref", "topic@{upstream}"));
    }

    [Fact]
    public async Task A_push_to_the_remote_between_prepare_and_force_push_is_refused_by_the_lease()
    {
        var (repo, origin, clone, _, _, _, open) = await RejectedSetupAsync();
        using var _ = repo;
        var prepared = await PrepareAsync(open);
        var newest = RemoteTestSupport.CommitIn(repo, clone, "pushed after prepare");
        repo.RunIn(clone, "push", "-q", "origin", "main");

        var forced = await RunAsync(open, new SyncRequest(SyncKind.ForcePush) { Lease = prepared.RemoteHash });

        Assert.Equal(SyncOutcomeKind.Failed, forced.Kind);
        Assert.Contains("stale info", forced.Message);
        Assert.Equal(newest, RemoteBranch(repo, origin));
    }

    [Fact]
    public async Task Prepare_force_push_lists_at_most_five_subjects_newest_first_and_counts_them_all()
    {
        var (repo, origin, first) = WithOrigin();
        using var _ = repo;
        var clone = RemoteTestSupport.Clone(repo, origin, "elsewhere");
        for (var i = 1; i <= 7; i++)
        {
            RemoteTestSupport.CommitIn(repo, clone, $"remote {i}");
        }

        repo.RunIn(clone, "push", "-q", "origin", "main");
        repo.Commit("local only", "local.txt");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var prepared = await PrepareAsync(open);

        Assert.Equal(7, prepared.LostCount);
        Assert.Equal(["remote 7", "remote 6", "remote 5", "remote 4", "remote 3"], prepared.LostSubjects);
        Assert.NotEqual(first, prepared.RemoteHash);
    }

    [Fact]
    public async Task Prepare_force_push_for_a_branch_that_is_not_on_the_remote_has_no_hash_loses_nothing_and_removes_a_stale_remote_tracking_branch()
    {
        var (repo, origin, _) = WithOrigin();
        using var _ = repo;
        repo.Run("switch", "-q", "-c", "topic");
        var tip = repo.Commit("topic work");
        repo.Run("push", "-q", "-u", "origin", "topic");
        var clone = RemoteTestSupport.Clone(repo, origin, "elsewhere");
        repo.RunIn(clone, "push", "-q", "origin", "--delete", "topic");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var prepared = await PrepareAsync(open);

        Assert.Equal(SyncOutcomeKind.Done, prepared.Kind);
        Assert.Equal("origin/topic", prepared.RemoteBranch);
        Assert.Null(prepared.RemoteHash);
        Assert.Equal(0, prepared.LostCount);
        Assert.Equal(string.Empty, repo.Run("branch", "-r", "--list", "origin/topic"));
        Assert.Equal(SyncOutcomeKind.Done, (await RunAsync(open, new SyncRequest(SyncKind.ForcePush) { Lease = string.Empty })).Kind);
        Assert.Equal(tip, RemoteBranch(repo, origin, "topic"));
    }

    [Fact]
    public async Task Prepare_force_push_with_two_remotes_and_no_upstream_needs_a_choice_and_fetches_only_that_remote_s_branch()
    {
        var (repo, _, _) = WithOrigin();
        using var _ = repo;
        var second = RemoteTestSupport.AddRemote(repo, "second");
        repo.Run("switch", "-q", "-c", "topic");
        repo.Commit("topic work");
        var clone = RemoteTestSupport.Clone(repo, second, "elsewhere");
        repo.RunIn(clone, "switch", "-q", "-c", "topic");
        var theirs = RemoteTestSupport.CommitIn(repo, clone, "on second");
        repo.RunIn(clone, "push", "-q", "origin", "topic");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var unchosen = await Assert.ThrowsAsync<WriteRefusedException>(() => PrepareAsync(open));
        var prepared = await PrepareAsync(open, "second");

        Assert.Contains("remote", unchosen.Message);
        Assert.Equal("second/topic", prepared.RemoteBranch);
        Assert.Equal(theirs, prepared.RemoteHash);
        Assert.Equal(string.Empty, repo.Run("branch", "-r", "--list", "second/main"));
    }

    // ---- PM-002: delete on the remote with a lease ------------------------------------------------------------------------

    [Fact]
    public async Task A_remote_branch_that_somebody_pushed_to_after_the_last_fetch_is_not_deleted()
    {
        var (repo, origin, _) = WithOrigin();
        using var _ = repo;
        repo.Run("switch", "-q", "-c", "old");
        repo.Commit("old work");
        repo.Run("push", "-q", "origin", "old");
        repo.Run("switch", "-q", "main");
        var shown = repo.Run("rev-parse", "origin/old");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var clone = RemoteTestSupport.Clone(repo, origin, "elsewhere");
        repo.RunIn(clone, "switch", "-q", "old");
        var newest = RemoteTestSupport.CommitIn(repo, clone, "pushed after the fetch");
        repo.RunIn(clone, "push", "-q", "origin", "old");

        var outcome = await RunAsync(open, new SyncRequest(SyncKind.DeleteRemoteBranch) { Remote = "origin", Branch = "old", Hash = shown });

        Assert.Equal(SyncOutcomeKind.Failed, outcome.Kind);
        Assert.Contains("stale info", outcome.Message);
        Assert.Equal(newest, RemoteBranch(repo, origin, "old"));
        Assert.Equal(shown, repo.Run("rev-parse", "origin/old"));
    }

    // ---- PM-003: a pull never stashes ----------------------------------------------------------------------------------

    [Fact]
    public async Task A_pull_with_merge_autoStash_in_the_configuration_and_a_dirty_file_in_the_way_shows_git_s_message_and_stashes_nothing()
    {
        var (repo, origin, first) = WithOrigin();
        using var _ = repo;
        repo.Run("config", "merge.autoStash", "true");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var clone = RemoteTestSupport.Clone(repo, origin, "elsewhere");
        RemoteTestSupport.CommitIn(repo, clone, "remote change", "a.txt");
        repo.RunIn(clone, "push", "-q", "origin", "main");
        repo.WriteFile("a.txt", "uncommitted\n");

        var outcome = await RunAsync(open, SyncKind.Pull);

        Assert.Equal(SyncOutcomeKind.Failed, outcome.Kind);
        Assert.Contains("a.txt", outcome.Message);
        Assert.Equal(string.Empty, repo.Run("stash", "list"));
        Assert.Equal(first, repo.Run("rev-parse", "HEAD"));
        Assert.Equal("uncommitted\n", File.ReadAllText(Path.Combine(repo.Path, "a.txt")));
    }

    // ---- PM-004: a cancel after git has ended is not a cancel -------------------------------------------------------------

    /// <summary>Runs git for real and cancels the token as soon as the command that the test names has ended on its own.</summary>
    private sealed class CancelAfterRunner(CancellationTokenSource cancel, string command) : ProcessRunner
    {
        public override async Task<ProcessResult> RunStreamingAsync(ProcessRequest request, Func<Stream, Task> consumeOutput, CancellationToken cancellationToken = default)
        {
            var result = await base.RunStreamingAsync(request, consumeOutput, cancellationToken);
            if (request.Arguments.Contains(command))
            {
                await cancel.CancelAsync();
            }

            return result;
        }
    }

    [Theory]
    [InlineData("push")]
    [InlineData("fetch")]
    public async Task A_cancel_that_arrives_after_git_ended_successfully_reports_the_real_outcome(string command)
    {
        var (repo, origin, _) = WithOrigin();
        using var _ = repo;
        var clone = RemoteTestSupport.Clone(repo, origin, "elsewhere");
        var theirs = RemoteTestSupport.CommitIn(repo, clone, "remote change");
        repo.RunIn(clone, "push", "-q", "origin", "main");
        var own = command == "push" ? repo.Commit("two", "a.txt") : null;
        using var cancel = new CancellationTokenSource();
        var git = new GitClient(repo.Client.GitPath, new CancelAfterRunner(cancel, command), repo.BaseEnvironment());
        var (open, _) = await OpenRepository.OpenAsync(git, repo.Path);
        var request = new SyncRequest(command == "push" ? SyncKind.ForcePush : SyncKind.Fetch) { Lease = theirs };

        var outcome = await open!.SyncAsync(request, null, cancel.Token);

        Assert.True(cancel.IsCancellationRequested);
        Assert.Equal(SyncOutcomeKind.Done, outcome.Kind);
        Assert.Equal(own is null ? theirs : own, own is null ? repo.Run("rev-parse", "origin/main") : RemoteBranch(repo, origin));
    }

    private sealed class EndedRunner(CancellationTokenSource cancel, bool endedByCancel) : ProcessRunner
    {
        public override Task<ProcessResult> RunStreamingAsync(ProcessRequest request, Func<Stream, Task> consumeOutput, CancellationToken cancellationToken = default)
        {
            cancel.Cancel();
            return Task.FromResult(new ProcessResult(0, [], []) { EndedByCancel = endedByCancel });
        }
    }

    [Fact]
    public async Task A_network_command_returns_what_git_reported_unless_the_cancel_ended_it()
    {
        using var cancel = new CancellationTokenSource();

        var ended = await new GitClient("git", new EndedRunner(cancel, false)).RunNetworkAsync(".", ["fetch"], null, cancel.Token);
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => new GitClient("git", new EndedRunner(cancel, true)).RunNetworkAsync(".", ["fetch"], null, cancel.Token));

        Assert.Equal(0, ended.ExitCode);
    }

    // ---- QA-001: a hook's standard output -----------------------------------------------------------------------------

    [Fact]
    public async Task A_failed_push_shows_what_the_hook_wrote_to_standard_output_too()
    {
        var (repo, origin, first) = WithOrigin();
        using var _ = repo;
        repo.Commit("two", "a.txt");
        RemoteTestSupport.WriteHook(Path.Combine(repo.Path, ".git"), "pre-push", "echo hook-said-this-on-stdout\nexit 1");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var outcome = await RunAsync(open, SyncKind.Push);

        Assert.Equal(SyncOutcomeKind.Failed, outcome.Kind);
        Assert.Contains("hook-said-this-on-stdout", outcome.Message);
        Assert.DoesNotContain("Done", outcome.Message!.Split('\n'));
        Assert.Equal(first, RemoteBranch(repo, origin));
    }
}
