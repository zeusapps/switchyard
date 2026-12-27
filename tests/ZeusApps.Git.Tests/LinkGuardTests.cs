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
    internal sealed class World : IDisposable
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

    internal static async Task<string> RefusedAsync(Func<Task> action, string name, string link = "docs")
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
            + "Git would write and delete files in that folder. To fix it, remove the link 'docs' (the files in that folder stay) and try again.",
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
}
