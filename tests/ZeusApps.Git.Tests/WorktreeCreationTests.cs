using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>New worktree with real git: the start, the branch, the folder and what a failure takes back.</summary>
public sealed class WorktreeCreationTests
{
    private static readonly StartPoint Default = new(StartKind.Default);

    /// <summary>A remote whose main has a commit that the local main does not have, already fetched.</summary>
    private static string RemoteAhead(RemovalRepo repo)
    {
        var remote = RemoteTestSupport.AddRemote(repo.Git);
        repo.Git.Run("push", "-q", "origin", "main");
        var other = RemoteTestSupport.Clone(repo.Git, remote, "other-clone");
        var ahead = RemoteTestSupport.CommitIn(repo.Git, other, "from a colleague");
        repo.Git.RunIn(other, "push", "-q", "origin", "main");
        repo.Git.Run("fetch", "-q", "origin");
        return ahead;
    }

    [Fact]
    public async Task A_new_branch_starts_at_the_remote_default_and_tracks_nothing()
    {
        using var repo = new RemovalRepo();
        var local = repo.Commit();
        var ahead = RemoteAhead(repo);

        var read = await repo.Creation().ReadAsync(Default, CancellationToken.None);
        var result = await repo.CreateAsync("ABC-123");

        Assert.Equal(("origin/main", ahead, "origin"), (read.Start.Label, read.Start.Commit, read.Start.FetchRemote));
        Assert.Equal(CreationOutcome.Created, result.Outcome);
        Assert.Null(result.Message);
        Assert.Equal(repo.NewFolder("ABC-123"), result.Folder);
        Assert.Equal(ahead, repo.Commit("ABC-123"));
        Assert.Equal(local, repo.Commit("main"));
        Assert.Equal(string.Empty, repo.Upstream("ABC-123"));
        Assert.True(File.Exists(Path.Combine(result.Folder, "src", "code.txt")));
    }

    [Fact]
    public async Task Without_a_remote_the_start_is_the_local_default_branch()
    {
        using var repo = new RemovalRepo();

        var read = await repo.Creation().ReadAsync(Default, CancellationToken.None);

        Assert.Equal(("main", repo.Commit(), null), (read.Start.Label, read.Start.Commit, read.Start.FetchRemote));
    }

    [Fact]
    public async Task A_group_stays_in_the_branch_name_and_the_folder_has_the_last_part()
    {
        using var repo = new RemovalRepo();

        var result = await repo.CreateAsync("feature/ABC-123");

        Assert.Equal(repo.NewFolder("ABC-123"), result.Folder);
        Assert.True(repo.HasBranch("feature/ABC-123"));
    }

    [Theory]
    [InlineData("a<b>|c", "a-b--c")]
    [InlineData("fix.", "fix-")]
    [InlineData("nul", "nul-")]
    [InlineData("x/con.txt", "con.txt-")]
    public void What_a_folder_cannot_have_becomes_a_dash(string branch, string folder) =>
        Assert.Equal(folder, WorktreeCreation.FolderName(branch));

    [Fact]
    public async Task The_folder_stays_beside_the_main_worktree_when_the_window_is_of_another_one()
    {
        using var repo = new RemovalRepo();
        var other = repo.AddWorktree("other");
        var creation = new WorktreeCreation(new RepositoryFolder(repo.Git.Client, Path.Combine(repo.Main, ".git")), "repo");
        Assert.True(Directory.Exists(other));

        var check = await creation.CheckAsync(Default, "next", null, CancellationToken.None);

        Assert.Equal(repo.NewFolder("next"), check.Folder);
    }

    [Fact]
    public async Task A_local_branch_opens_and_a_branch_of_a_remote_gets_a_local_one_that_tracks_it()
    {
        using var repo = new RemovalRepo();
        RemoteAhead(repo);
        repo.Git.Run("branch", "mine");
        repo.Git.Run("push", "-q", "origin", "main:refs/heads/feature/cart");
        var start = new StartPoint(StartKind.RemoteBranch, "origin/feature/cart");

        var read = await repo.Creation().ReadAsync(start, CancellationToken.None);
        var mine = await repo.CreateAsync("mine");
        var cart = await repo.CreateAsync(read.Name, start);

        Assert.Equal(("feature/cart", "origin"), (read.Name, read.Start.FetchRemote));
        Assert.Equal(CreationOutcome.Created, mine.Outcome);
        Assert.Equal("refs/heads/mine", repo.Git.RunIn(mine.Folder, "symbolic-ref", "HEAD"));
        Assert.Equal(repo.NewFolder("cart"), cart.Folder);
        Assert.Equal("refs/remotes/origin/feature/cart", repo.Upstream("feature/cart"));
        Assert.Equal(repo.Commit("origin/feature/cart"), repo.Commit("feature/cart"));
    }

    [Fact]
    public async Task A_new_branch_starts_at_the_chosen_commit()
    {
        using var repo = new RemovalRepo();
        var first = repo.Commit();
        repo.Git.Commit("two");

        var result = await repo.CreateAsync("old", new(StartKind.Commit, first));

        Assert.Equal(CreationOutcome.Created, result.Outcome);
        Assert.Equal(first, repo.Commit("old"));
    }

    [Fact]
    public async Task A_branch_that_another_worktree_has_is_named_and_nothing_is_made()
    {
        using var repo = new RemovalRepo();
        var work = repo.AddWorktree("work");

        var check = await repo.Creation().CheckAsync(Default, "work", null, CancellationToken.None);

        Assert.Equal(NameAction.Held, check.Action);
        Assert.True(RepositoryPath.AreSame(work, check.Holder));
        Assert.False(check.HolderMissing);
        Assert.False(Directory.Exists(repo.NewFolder("work")));

        Directory.Delete(repo.Inside(work), recursive: true);

        Assert.True((await repo.Creation().CheckAsync(Default, "work", null, CancellationToken.None)).HolderMissing);
    }

    [Theory]
    [InlineData("two words")]
    [InlineData("-b")]
    [InlineData("@{-1}")]
    [InlineData("Main")]
    [InlineData("main/x")]
    [InlineData("group")]
    public async Task A_name_that_git_would_not_take_is_refused_with_a_reason(string name)
    {
        using var repo = new RemovalRepo();
        repo.Git.Run("branch", "group/one");

        var check = await repo.Creation().CheckAsync(Default, name, null, CancellationToken.None);

        Assert.Equal(NameAction.None, check.Action);
        Assert.NotNull(check.Problem);
    }

    [Fact]
    public async Task A_folder_that_cannot_take_the_worktree_is_refused_and_nothing_in_it_changes()
    {
        using var repo = new RemovalRepo();
        var gone = repo.AddWorktree("gone");
        Directory.Delete(repo.Inside(gone), recursive: true);
        RemovalRepo.Write(repo.Root, "taken/keep.txt", "keep");
        RemovalRepo.Write(repo.Root, "a-file", "file");
        var empty = Path.Combine(repo.Root, "empty");
        Directory.CreateDirectory(empty);
        var creation = repo.Creation();
        async Task<string?> Problem(string folder) => (await creation.CheckAsync(Default, "new", folder, CancellationToken.None)).FolderProblem;

        Assert.Equal("The folder is not empty.", await Problem(Path.Combine(repo.Root, "taken")));
        Assert.Equal("A file is at this path.", await Problem(Path.Combine(repo.Root, "a-file")));
        Assert.Contains("is a file", await Problem(Path.Combine(repo.Root, "a-file", "below")));
        Assert.Contains("inside the worktree", await Problem(Path.Combine(repo.Main, "inside")));
        Assert.Contains("git folder", await Problem(Path.Combine(repo.Main, ".git", "inside")));
        Assert.Contains("still lists", await Problem(gone));
        Assert.Equal("Give the full path of a folder.", await Problem("relative"));
        Assert.Null(await Problem(empty));
        var refused = await creation.CreateAsync(new(Default, "new", Path.Combine(repo.Root, "taken"), NameAction.New, repo.Commit(), []), CancellationToken.None);
        Assert.Equal(CreationOutcome.Changed, refused.Outcome);
        Assert.False(repo.HasBranch("new"));
        Assert.Equal("keep", File.ReadAllText(Path.Combine(repo.Root, "taken", "keep.txt")));
    }

    [Fact]
    public async Task A_checkout_that_fails_leaves_no_branch_and_no_folder()
    {
        using var repo = new RemovalRepo();
        repo.Git.WriteFile(".gitattributes", "*.dat filter=broken\n");
        repo.Git.WriteFile("file.dat", "data");
        repo.Git.Run("add", "-A");
        repo.Git.CommitStaged("data");
        repo.Git.Run("config", "filter.broken.smudge", "false");
        repo.Git.Run("config", "filter.broken.required", "true");

        var result = await repo.CreateAsync("broken");

        Assert.Equal(CreationOutcome.Failed, result.Outcome);
        Assert.NotEmpty(result.Message!);
        Assert.Empty(result.Left);
        Assert.False(repo.HasBranch("broken"));
        Assert.False(Directory.Exists(Path.Combine(repo.Root, "repo-worktrees")));
        Assert.False(repo.Lists(repo.NewFolder("broken")));
    }

    [Fact]
    public async Task A_folder_that_is_taken_while_git_starts_keeps_its_file_and_is_named()
    {
        using var repo = new RemovalRepo();
        var creation = repo.Creation();
        creation.BeforeAdd = folder => RemovalRepo.Write(folder, "other.txt", "another program");

        var result = await repo.CreateAsync("raced", creation: creation);

        Assert.Equal(CreationOutcome.Failed, result.Outcome);
        Assert.False(repo.HasBranch("raced"));
        Assert.Equal("another program", File.ReadAllText(Path.Combine(repo.NewFolder("raced"), "other.txt")));
        Assert.Equal([$"The folder {repo.NewFolder("raced")}"], result.Left);
    }

    [Fact]
    public async Task A_branch_that_another_program_makes_after_the_check_stays_and_the_message_says_why()
    {
        using var repo = new RemovalRepo();
        var creation = repo.Creation();
        creation.BeforeAdd = _ => repo.Git.Run("branch", "raced");

        var result = await repo.CreateAsync("raced", creation: creation);

        Assert.Equal(CreationOutcome.Failed, result.Outcome);
        Assert.Contains("already exists", result.Message);
        Assert.Empty(result.Left);
        Assert.Equal(repo.Commit(), repo.Commit("raced"));
        Assert.False(Directory.Exists(Path.Combine(repo.Root, "repo-worktrees")));
    }

    [Fact]
    public async Task A_failure_to_open_a_local_branch_keeps_the_branch()
    {
        using var repo = new RemovalRepo();
        repo.Git.Run("branch", "keep");
        var creation = repo.Creation();
        creation.BeforeAdd = folder => RemovalRepo.Write(folder, "other.txt", "another program");

        var result = await repo.CreateAsync("keep", creation: creation);

        Assert.Equal(CreationOutcome.Failed, result.Outcome);
        Assert.True(repo.HasBranch("keep"));
    }

    [Fact]
    public async Task A_hook_that_fails_leaves_a_complete_worktree_and_says_what_the_hook_said()
    {
        using var repo = new RemovalRepo();
        RemoteTestSupport.WriteHook(Path.Combine(repo.Main, ".git"), "post-checkout", "echo the hook is unhappy >&2\nexit 3");

        var result = await repo.CreateAsync("hooked");

        Assert.Equal(CreationOutcome.Created, result.Outcome);
        Assert.Contains("the hook is unhappy", result.Message);
        Assert.True(repo.Lists(result.Folder));
        Assert.True(repo.HasBranch("hooked"));
    }

    [Fact]
    public async Task A_local_branch_that_moved_is_refused_and_a_new_branch_keeps_the_shown_commit()
    {
        using var repo = new RemovalRepo();
        var shown = repo.Commit();
        repo.Git.Run("branch", "moved");
        repo.Git.Commit("later");
        repo.Git.Run("branch", "-f", "moved", "main");
        var creation = repo.Creation();

        var local = await creation.CreateAsync(new(Default, "moved", null, NameAction.Local, shown, []), CancellationToken.None);
        var created = await creation.CreateAsync(new(Default, "fresh", null, NameAction.New, shown, []), CancellationToken.None);

        Assert.Equal(CreationOutcome.Changed, local.Outcome);
        Assert.Equal(CreationOutcome.Created, created.Outcome);
        Assert.Equal(shown, repo.Commit("fresh"));
    }
}
