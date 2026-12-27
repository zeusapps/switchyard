using ZeusApps.Git.Repositories;
using static ZeusApps.Git.Tests.LinkGuardTests;

namespace ZeusApps.Git.Tests;

/// <summary>
/// The guard before fast-forward, merge, rebase, continue and abort, and what does not block. Apart from
/// <see cref="LinkGuardTests"/> only so that the two can run side by side.
/// </summary>
public sealed class LinkGuardIntegrationTests
{
    // ---- Fast-forward, merge, rebase ---------------------------------------------------------------------------------------

    [JunctionTheory]
    [InlineData(IntegrationKind.FastForward, "Fast-forward", false)]
    [InlineData(IntegrationKind.Merge, "Merge", false)]
    [InlineData(IntegrationKind.Rebase, "Rebase", false)]
    [InlineData(IntegrationKind.Merge, "Merge", true)]
    [InlineData(IntegrationKind.Rebase, "Rebase", true)]
    public async Task Fast_forward_merge_and_rebase_are_refused_before_anything_changes(IntegrationKind kind, string name, bool elsewhere)
    {
        using var world = new World();
        world.Branch("other");
        if (kind != IntegrationKind.FastForward)
        {
            world.Own();
        }

        // With "elsewhere" the branch that would change is not the checked-out one, so it would be checked out first.
        if (elsewhere)
        {
            world.Git.Run("switch", "-q", "-c", "aside");
        }

        world.Link();
        var head = world.Head();
        var main = world.Tip("main");
        var open = await world.OpenAsync();
        var request = kind == IntegrationKind.Rebase
            ? IntegrationTestSupport.Request(world.Git, kind, "main", "other")
            : IntegrationTestSupport.Request(world.Git, kind, "other", "main");

        await RefusedAsync(() => open.IntegrateAsync(request), name);

        Assert.Equal(head, world.Head());
        Assert.Equal(main, world.Tip("main"));
        Assert.Null(await open.ReadOperationAsync());
        world.TargetUnchanged();
    }

    [JunctionFact]
    public async Task A_rebase_looks_at_paths_that_only_a_replayed_commit_has()
    {
        using var world = new World();
        world.Branch("other", "src/code.txt");
        world.Git.Commit("add", "shared/passing.md");
        world.Git.Run("rm", "-q", "shared/passing.md");
        world.Git.CommitStaged("remove");
        world.Link("shared");
        var head = world.Head();
        var open = await world.OpenAsync();

        await RefusedAsync(
            () => open.IntegrateAsync(IntegrationTestSupport.Request(world.Git, IntegrationKind.Rebase, "main", "other")), "Rebase", "shared");

        Assert.Equal(head, world.Head());
        world.TargetUnchanged();
    }

    // ---- Continue and abort ------------------------------------------------------------------------------------------------

    [JunctionTheory]
    [InlineData(IntegrationKind.Merge)]
    [InlineData(IntegrationKind.Rebase)]
    public async Task Continue_and_abort_of_a_stopped_operation_are_refused_and_it_stays_stopped(IntegrationKind kind)
    {
        using var world = new World();
        world.Git.Run("switch", "-q", "-c", "other");
        world.Git.WriteFile("src/code.txt", "other\n");
        world.Git.Commit("theirs", "docs/a.md");
        world.Git.Run("add", "-A");
        world.Git.CommitStaged("code there");
        world.Git.Run("switch", "-q", "main");
        world.Git.Commit("mine", "src/code.txt");
        var open = await world.OpenAsync();
        var request = kind == IntegrationKind.Rebase
            ? IntegrationTestSupport.Request(world.Git, kind, "main", "other")
            : IntegrationTestSupport.Request(world.Git, kind, "other", "main");
        Assert.True((await open.IntegrateAsync(request)).Conflicts);
        world.Git.WriteFile("src/code.txt", "resolved\n");
        world.Git.Run("add", "src/code.txt");
        world.Link();
        // Git overwrites this on an abort of either, when nothing stops it.
        world.Work();
        var stopped = world.Head();

        await RefusedAsync(() => open.ContinueOperationAsync(), "Continue");
        var abort = await RefusedAsync(() => open.AbortOperationAsync(), "Abort");

        Assert.EndsWith("and try again. Do not abort in a terminal while the link stands: that would overwrite the files in that folder.", abort);
        Assert.NotNull(await open.ReadOperationAsync());
        Assert.Equal(stopped, world.Head());
        world.TargetUnchanged();
    }

    // A target that cannot be read, as of a mounted disk, cannot be made without administrator rights, so the text is asked for.
    [Fact]
    public void The_message_of_a_link_whose_target_cannot_be_read_names_the_link_only()
    {
        const string message = "Abort did not run, and nothing was changed. 'docs' in this worktree is a link, but the repository has committed files under 'docs'. "
            + "Git would write and delete files behind the link. To fix it, remove the link 'docs' (the files behind it stay) and try again.";

        Assert.Equal(message, LinkGuard.LinkMessage("Abort", "docs", null, abort: false));
        Assert.Equal(
            message + " Do not abort in a terminal while the link stands: that would overwrite the files behind the link.",
            LinkGuard.LinkMessage("Abort", "docs", null, abort: true));
    }

    // ---- A setting that adds lines to the log ------------------------------------------------------------------------------

    [Fact]
    public async Task A_rebase_and_an_abort_run_when_git_shows_signatures_in_the_log()
    {
        using var world = new World();
        var keys = Path.Combine(world.Repo.Root, "key");
        try
        {
            world.Git.RunProgram("ssh-keygen", "-q", "-t", "ed25519", "-N", string.Empty, "-f", keys);
        }
        catch (Exception e) when (e is InvalidOperationException or System.ComponentModel.Win32Exception)
        {
            // Without ssh-keygen no signed commit can be made here; the test then proves nothing.
            return;
        }

        world.Git.Run("config", "gpg.format", "ssh");
        world.Git.Run("config", "user.signingkey", keys + ".pub");
        world.Git.Run("config", "commit.gpgsign", "true");
        world.Git.Run("config", "log.showSignature", "true");
        world.Branch("other", "src/theirs.txt");
        world.Branch("clash", "docs/a.md");
        world.Own("src/mine.txt");
        var open = await world.OpenAsync();

        await open.IntegrateAsync(IntegrationTestSupport.Request(world.Git, IntegrationKind.Rebase, "main", "other"));

        Assert.Equal(world.Tip("other"), world.Tip("main~1"));
        world.Git.Commit("mine", "docs/a.md");
        var main = world.Tip("main");
        Assert.True((await open.IntegrateAsync(IntegrationTestSupport.Request(world.Git, IntegrationKind.Rebase, "main", "clash"))).Conflicts);

        await open.AbortOperationAsync();

        Assert.Null(await open.ReadOperationAsync());
        Assert.Equal(main, world.Tip("main"));
    }

    // ---- What does not block -----------------------------------------------------------------------------------------------

    /// <summary>Stash, check out, fast-forward, merge and rebase, one after the other, each on what it needs.</summary>
    private static async Task RunActionsAsync(World world, Func<Func<Task>, Task> run)
    {
        world.Branch("ahead", "src/ahead.txt");
        world.Branch("side", "src/side.txt");
        var open = await world.OpenAsync();

        world.Git.WriteFile("src/code.txt", "changed\n");
        await run(() => open.StashAsync(null));
        await run(() => open.CheckoutBranchAsync("side", world.Tip("side")));
        await run(() => open.CheckoutBranchAsync("main", world.Tip("main")));
        await run(() => open.IntegrateAsync(IntegrationTestSupport.Request(world.Git, IntegrationKind.FastForward, "ahead", "main")));
        await run(() => open.IntegrateAsync(IntegrationTestSupport.Request(world.Git, IntegrationKind.Merge, "side", "main")));
        await run(() => open.IntegrateAsync(IntegrationTestSupport.Request(world.Git, IntegrationKind.Rebase, "side", "ahead")));
    }

    [Fact]
    public async Task A_symbolic_link_in_place_of_a_committed_folder_is_not_refused()
    {
        using var world = new World();
        Directory.Delete(world.Full("docs"), recursive: true);
        Directory.CreateSymbolicLink(world.Full("docs"), world.Target);
        RemovalRepo.Write(world.Target, "a.md", "local work\n");
        world.Snap();

        // Git itself refuses some of these, such as the stash ("beyond a symbolic link"); the app adds no refusal of its own.
        await RunActionsAsync(world, async action =>
        {
            var failure = await Record.ExceptionAsync(action);
            Assert.True(failure is null or GitException, failure?.ToString());
        });

        world.TargetUnchanged();
    }

    [Fact]
    public async Task A_junction_that_is_only_ignored_does_not_block()
    {
        using var world = new World();
        world.Git.WriteFile(".gitignore", "linked\n");
        world.Git.Run("add", ".gitignore");
        world.Git.CommitStaged("ignore");
        world.Link("linked");

        await RunActionsAsync(world, action => action());

        world.TargetUnchanged();
    }

    [JunctionFact]
    public async Task A_folder_that_cannot_be_looked_at_refuses_the_action_and_is_named()
    {
        using var world = new World();
        world.Git.WriteFile("src/code.txt", "changed\n");
        var open = await world.OpenAsync();
        LinkGuard.Look.Value = path => path.EndsWith("docs", StringComparison.Ordinal)
            ? throw new UnauthorizedAccessException("no")
            : FolderTree.At(path);

        var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => open.StashAsync(null));

        Assert.Equal(
            "Stash did not run, and nothing was changed. 'docs' cannot be looked at, so a link may stand there. To fix it, allow access to 'docs' and try again.",
            refused.Message);
        Assert.Equal(string.Empty, world.Stashes());
    }
}
