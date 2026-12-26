using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>A test that needs a real junction, which only Windows has.</summary>
internal sealed class JunctionFactAttribute : FactAttribute
{
    public JunctionFactAttribute() => Skip = OperatingSystem.IsWindows() ? null : "Only Windows has junctions.";
}

/// <inheritdoc cref="JunctionFactAttribute"/>
internal sealed class JunctionTheoryAttribute : TheoryAttribute
{
    public JunctionTheoryAttribute() => Skip = OperatingSystem.IsWindows() ? null : "Only Windows has junctions.";
}

/// <summary>
/// Step 9e: no action that makes git write the working folder runs while a junction stands at or above a committed path. Every
/// repository, link and target lies in the test's own folder.
/// </summary>
public sealed class LinkGuardTests
{
    /// <summary>
    /// <c>main</c> (checked out) with <c>docs/a.md</c>, <c>docs/b.md</c> and <c>notes</c>, and a folder beside the repository that a
    /// junction can point at. <see cref="Link"/> puts the junction where committed files are and leaves work of the user behind it.
    /// </summary>
    private sealed class World : IDisposable
    {
        public World()
        {
            Git.WriteFile("docs/a.md", "a base\n");
            Git.WriteFile("docs/b.md", "b base\n");
            Git.WriteFile("notes", "notes base\n");
            Git.Run("add", "-A");
            Git.CommitStaged("base");
            Target = Path.Combine(Repo.Root, "target");
            RemovalRepo.Write(Target, "own.txt", "own\n");
        }

        public RemovalRepo Repo { get; } = new();

        public GitTestRepo Git => Repo.Git;

        public string Target { get; }

        private List<string> before = [];

        public string Full(string path, string? folder = null) => Path.Combine([folder ?? Repo.Main, .. path.Split('/')]);

        /// <summary>A branch off <c>HEAD</c> with one commit that changes <paramref name="file"/>; the checked-out branch stays.</summary>
        public void Branch(string name, string file = "docs/a.md", string? content = null)
        {
            var current = Git.Run("branch", "--show-current");
            Git.Run("switch", "-q", "-c", name);
            Git.WriteFile(file, content ?? name + "\n");
            Git.Run("add", "--", file);
            Git.CommitStaged(name);
            Git.Run("switch", "-q", current);
        }

        /// <summary>A commit on the checked-out branch that no other branch has.</summary>
        public void Own(string file = "src/code.txt") => Git.Commit("own", file);

        /// <summary>Puts a junction at <paramref name="path"/>, over what stands there.</summary>
        public void Link(string path = "docs", string? folder = null)
        {
            var full = Full(path, folder);
            if (Directory.Exists(full))
            {
                foreach (var file in Directory.GetFiles(full))
                {
                    File.Copy(file, Path.Combine(Target, Path.GetFileName(file)));
                }

                Directory.Delete(Repo.Inside(full), recursive: true);
            }
            else if (File.Exists(full))
            {
                File.Delete(full);
            }

            Repo.Junction(full, Target);
            Snap();
        }

        /// <summary>A change in the target that only it holds.</summary>
        public void Work(string file = "a.md")
        {
            RemovalRepo.Write(Target, file, "local work\n");
            Snap();
        }

        public void Snap() => before = RemovalRepo.Snapshot(Target);

        public void TargetUnchanged() => Assert.Equal(before, RemovalRepo.Snapshot(Target));

        public string Head() => Git.Run("rev-parse", "HEAD") + " " + Git.Run("branch", "--show-current");

        public string Tip(string revision) => Git.Run("rev-parse", revision);

        public string Stashes() => Git.Run("stash", "list");

        public Task<OpenRepository> OpenAsync() => ChangeTestSupport.OpenAsync(Git);

        /// <summary>An <c>origin</c> where <c>main</c> and the named branches have one commit more than here, on <paramref name="file"/>.</summary>
        public void Behind(string file, params string[] branches)
        {
            RemoteTestSupport.AddRemote(Git);
            foreach (var branch in branches)
            {
                Git.Run("branch", branch, "main");
            }

            string[] all = ["main", .. branches];
            Git.Run(["push", "-q", "-u", "origin", .. all]);
            var clone = RemoteTestSupport.Clone(Git, Git.Sibling("origin.git"), "elsewhere");
            foreach (var branch in all)
            {
                Git.RunIn(clone, "switch", "-q", branch);
                Directory.CreateDirectory(Path.GetDirectoryName(Full(file, clone))!);
                RemoteTestSupport.CommitIn(Git, clone, "there " + branch, file);
                Git.RunIn(clone, "push", "-q", "origin", branch);
            }
        }

        public SyncRequest Pull(string branch) => new(SyncKind.Pull)
        {
            Branch = branch,
            Hash = Tip("refs/heads/" + branch),
            Upstream = "origin/" + branch,
        };

        public void Dispose() => Repo.Dispose();
    }

    private static async Task<string> RefusedAsync(Func<Task> action, string name, string link = "docs")
    {
        var refused = await Assert.ThrowsAsync<WriteRefusedException>(action);
        Assert.StartsWith($"{name} did not run, and nothing was changed. '{link}' in this worktree is a link to ", refused.Message);
        return refused.Message;
    }

    // ---- Stash, pop, apply -------------------------------------------------------------------------------------------------

    [JunctionTheory]
    [InlineData("docs")]
    [InlineData("notes")]
    public async Task Stash_is_refused_for_a_junction_at_a_committed_folder_or_file(string path)
    {
        using var world = new World();
        world.Link(path);
        world.Git.WriteFile("src/code.txt", "changed\n");
        var open = await world.OpenAsync();

        await RefusedAsync(() => open.StashAsync(null), "Stash", path);

        Assert.Equal(string.Empty, world.Stashes());
        world.TargetUnchanged();
    }

    [JunctionTheory]
    [InlineData("pop", "Pop")]
    [InlineData("apply", "Apply")]
    public async Task Pop_and_apply_are_refused_and_the_stash_stays(string action, string name)
    {
        using var world = new World();
        world.Git.WriteFile("docs/a.md", "stashed\n");
        world.Git.Run("stash", "push", "-q");
        world.Link();
        var stashes = world.Stashes();
        var open = await world.OpenAsync();

        await RefusedAsync(() => open.StashActionAsync(action, 0, world.Tip("stash@{0}")), name);

        Assert.Equal(stashes, world.Stashes());
        world.TargetUnchanged();
    }

    [JunctionFact]
    public async Task A_new_file_that_only_a_stash_has_is_looked_at()
    {
        using var world = new World();
        world.Git.WriteFile("shared/new.md", "untracked\n");
        world.Git.Run("stash", "push", "-q", "--include-untracked");
        world.Link("shared");
        var open = await world.OpenAsync();

        await RefusedAsync(() => open.StashActionAsync("pop", 0, world.Tip("stash@{0}")), "Pop", "shared");

        world.TargetUnchanged();
    }

    // ---- Check out ---------------------------------------------------------------------------------------------------------

    [JunctionFact]
    public async Task Check_out_of_a_branch_is_refused()
    {
        using var world = new World();
        world.Git.Run("switch", "-q", "-c", "other");
        world.Git.Run("rm", "-q", "docs/b.md");
        world.Git.Commit("changes", "docs/a.md");
        world.Git.Run("switch", "-q", "main");
        world.Link();
        var head = world.Head();
        var open = await world.OpenAsync();

        var message = await RefusedAsync(() => open.CheckoutBranchAsync("other", world.Tip("other")), "Check out");

        Assert.Equal(
            $"Check out did not run, and nothing was changed. 'docs' in this worktree is a link to {world.Target}, but the repository has committed files under 'docs'. "
            + $"Git would write and delete files in {world.Target}. To fix it, remove the link 'docs' (the files in {world.Target} stay) and try again.",
            message);

        Assert.Equal(head, world.Head());
        world.TargetUnchanged();
    }

    [JunctionFact]
    public async Task Check_out_of_a_commit_or_a_remote_branch_looks_at_what_only_it_has()
    {
        using var world = new World();
        world.Branch("other", "shared/readme.md");
        world.Git.Run("remote", "add", "origin", world.Git.Sibling("nowhere"));
        world.Git.Run("update-ref", "refs/remotes/origin/far", world.Tip("other"));
        world.Link("shared");
        var head = world.Head();
        var open = await world.OpenAsync();

        await RefusedAsync(() => open.CreateBranchAsync("new", world.Tip("other"), checkout: true), "Check out", "shared");
        await RefusedAsync(() => open.CheckoutRemoteBranchAsync("origin/far", world.Tip("other")), "Check out", "shared");

        Assert.Equal(head, world.Head());
        Assert.Equal(string.Empty, world.Git.Run("for-each-ref", "refs/heads/new", "refs/heads/far"));
        world.TargetUnchanged();
    }

    // ---- Pull, fast-forward of a named branch, Update all branches ---------------------------------------------------------

    [JunctionTheory]
    [InlineData(SyncKind.Pull)]
    [InlineData(SyncKind.PullMerge)]
    [InlineData(SyncKind.PullRebase)]
    public async Task Pull_is_refused(SyncKind kind)
    {
        using var world = new World();
        world.Behind("docs/a.md");
        if (kind != SyncKind.Pull)
        {
            world.Own();
        }

        world.Link();
        var head = world.Head();
        var open = await world.OpenAsync();

        await RefusedAsync(() => open.SyncAsync(new SyncRequest(kind), null, CancellationToken.None), "Pull");

        Assert.Equal(head, world.Head());
        Assert.Null(await open.ReadOperationAsync());
        world.TargetUnchanged();
    }

    [JunctionTheory]
    [InlineData(SyncKind.Pull)]
    [InlineData(SyncKind.PullMerge)]
    [InlineData(SyncKind.PullRebase)]
    public async Task Pull_looks_at_what_only_the_fetched_commits_have(SyncKind kind)
    {
        using var world = new World();
        world.Behind("shared/readme.md");
        if (kind != SyncKind.Pull)
        {
            world.Own();
        }

        world.Link("shared");
        var head = world.Head();
        var open = await world.OpenAsync();

        await RefusedAsync(() => open.SyncAsync(new SyncRequest(kind), null, CancellationToken.None), "Pull", "shared");

        Assert.Equal(head, world.Head());
        world.TargetUnchanged();
    }

    [JunctionFact]
    public async Task A_branch_that_another_worktree_holds_is_checked_in_that_worktree()
    {
        using var world = new World();
        world.Behind("docs/a.md", "held", "free");
        var folder = Path.Combine(world.Repo.Root, "wt-held");
        world.Git.Run("worktree", "add", "-q", folder, "held");
        world.Link("docs", folder);
        var tip = world.Tip("held");
        var open = await world.OpenAsync();

        await RefusedAsync(
            () => open.SyncAsync(world.Pull("held"), null, CancellationToken.None),
            "Pull in the worktree " + RepositoryPath.Normalize(folder));
        var all = await open.SyncAsync(new SyncRequest(SyncKind.UpdateAll), null, CancellationToken.None);

        Assert.Equal(tip, world.Tip("held"));
        // The checked-out branch has no link in its way, so it moves too.
        Assert.Equal(["free", "main"], all.Updated!.Order(StringComparer.Ordinal));
        Assert.Contains(all.LeftOut!, branch => branch.Branch == "held");
        world.TargetUnchanged();
    }

    [JunctionFact]
    public async Task Update_all_branches_names_the_refused_branch_and_updates_the_others()
    {
        using var world = new World();
        world.Behind("docs/a.md", "free");
        world.Link();
        var head = world.Head();
        var open = await world.OpenAsync();

        var outcome = await open.SyncAsync(new SyncRequest(SyncKind.UpdateAll), null, CancellationToken.None);

        Assert.Equal("free", Assert.Single(outcome.Updated!));
        var left = Assert.Single(outcome.LeftOut!);
        Assert.Equal(("main", "failed"), (left.Branch, left.Reason));
        Assert.StartsWith("Update of 'main' did not run, and nothing was changed. 'docs' in this worktree is a link to ", left.Message);
        Assert.Equal(head, world.Head());
        world.TargetUnchanged();
    }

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

        Assert.EndsWith($"and try again. Do not abort in a terminal while the link stands: that would overwrite the files in {world.Target}.", abort);
        Assert.NotNull(await open.ReadOperationAsync());
        Assert.Equal(stopped, world.Head());
        world.TargetUnchanged();
    }

    // A target that cannot be read, as of a mounted disk, cannot be made without administrator rights, so the text is asked for.
    [Fact]
    public void The_message_of_a_link_whose_target_cannot_be_read_names_the_link_only()
    {
        const string message = "Abort did not run, and nothing was changed. 'docs' in this worktree is a link, but the repository has committed files under 'docs'. "
            + "Git would write and delete files behind the link 'docs'. To fix it, remove the link 'docs' (the files behind it stay) and try again.";

        Assert.Equal(message, LinkGuard.LinkMessage("Abort", "docs", null, abort: false));
        Assert.Equal(
            message + " Do not abort in a terminal while the link stands: that would overwrite the files behind the link 'docs'.",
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
