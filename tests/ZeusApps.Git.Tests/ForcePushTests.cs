using ZeusApps.Git.Processes;
using ZeusApps.Git.Repositories;
using static ZeusApps.Git.Tests.SyncTests;

namespace ZeusApps.Git.Tests;

/// <summary>
/// A rejected push, the force push and its preparation, push of a tag, delete on the remote, and the findings about them. Apart from
/// <see cref="SyncTests"/> only so that the two can run side by side.
/// </summary>
public sealed class ForcePushTests
{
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
