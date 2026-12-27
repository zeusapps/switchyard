using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>Fetch, pull and push against local bare repositories; the rejected and the force push are in <see cref="ForcePushTests"/>.</summary>
public sealed class SyncTests
{
    internal static Task<SyncOutcome> RunAsync(OpenRepository open, SyncRequest request) => open.SyncAsync(request, null, CancellationToken.None);

    internal static Task<SyncOutcome> RunAsync(OpenRepository open, SyncKind kind) => RunAsync(open, new SyncRequest(kind));

    /// <summary>A repository with one commit on main, pushed to <c>origin</c> with main tracking it.</summary>
    internal static (GitTestRepo Repo, string Remote, string First) WithOrigin()
    {
        var repo = new GitTestRepo();
        var first = repo.Commit("one", "a.txt", content: "a\n");
        var remote = RemoteTestSupport.AddRemote(repo);
        repo.Run("push", "-q", "-u", "origin", "main");
        return (repo, remote, first);
    }

    internal static string RemoteBranch(GitTestRepo repo, string remote, string branch = "main") => repo.RunIn(remote, "rev-parse", "refs/heads/" + branch);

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
}
