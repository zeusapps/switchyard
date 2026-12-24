namespace ZeusApps.Git.Tests;

/// <summary>What the question before a removal says, with real git: everything that would be lost, or why it is impossible.</summary>
public sealed class RemovalQuestionTests
{
    [Fact]
    public async Task The_question_names_changed_untracked_and_ignored_files_and_ignored_folders()
    {
        using var repo = new RemovalRepo();
        var work = repo.AddWorktree("work");
        RemovalRepo.Write(work, "src/code.txt", "changed\n");
        RemovalRepo.Write(work, "new file.txt", "new");
        RemovalRepo.Write(work, "staged.txt", "staged");
        repo.Git.RunIn(work, "add", "staged.txt");
        RemovalRepo.Write(work, ".env", "KEY=1");
        RemovalRepo.Write(work, "node_modules/a/index.js", "x");
        RemovalRepo.Write(work, "node_modules/b/index.js", "x");
        // A junction looks like a folder to git; what lies behind it stays, so it is not named as lost.
        repo.Junction(Path.Combine(work, "docs"), repo.Shared);
        var deep = new string('p', 100) + "/" + new string('q', 100) + "/" + new string('r', 100) + ".txt";
        var longPath = Path.Combine(work, deep);
        Directory.CreateDirectory(Path.GetDirectoryName(longPath)!);
        File.WriteAllText(longPath, "long");

        var read = await repo.ReadAsync(work);

        Assert.Null(read.Refusal);
        Assert.Equal(new[] { deep, "new file.txt", "src/code.txt", "staged.txt" }.Order(StringComparer.Ordinal), read.Changes.Order(StringComparer.Ordinal));
        Assert.Equal([".env"], read.IgnoredFiles);
        Assert.Equal(["node_modules/"], read.IgnoredFolders);
        Assert.Equal(["docs"], read.Links);
        Assert.True(read.LosesWork);
        Assert.Equal("work", read.Branch);
    }

    [Fact]
    public async Task Changes_that_git_was_told_not_to_report_are_named()
    {
        using var repo = new RemovalRepo();
        var work = repo.AddWorktree("work");
        repo.Commit(work, "kept/assumed.txt");
        repo.Commit(work, "kept/left out.txt");
        RemovalRepo.Write(work, "src/code.txt", "my local setting");
        RemovalRepo.Write(work, "kept/assumed.txt", "my other setting");
        repo.Git.RunIn(work, "update-index", "--skip-worktree", "src/code.txt", "kept/left out.txt");
        repo.Git.RunIn(work, "update-index", "--assume-unchanged", "kept/assumed.txt");
        // As a sparse checkout does: the file is marked and not there.
        File.Delete(Path.Combine(work, "kept", "left out.txt"));

        var read = await repo.ReadAsync(work);

        Assert.Equal(["kept/assumed.txt", "src/code.txt"], read.Changes.Order(StringComparer.Ordinal));
        Assert.True(read.LosesWork);
    }

    [Fact]
    public async Task Build_output_alone_is_named_and_loses_no_work()
    {
        using var repo = new RemovalRepo();
        var work = repo.AddWorktree("work");
        RemovalRepo.Write(work, "bin/app.dll", "x");

        var read = await repo.ReadAsync(work);

        Assert.Equal(["bin/"], read.IgnoredFolders);
        Assert.False(read.LosesWork);
    }

    [Fact]
    public async Task Commits_that_nothing_else_has_are_named_as_lost()
    {
        using var repo = new RemovalRepo();
        var work = repo.AddWorktree("loose", "--detach");
        repo.Commit(work, "first.txt");
        repo.Commit(work, "second.txt");

        var read = await repo.ReadAsync(work);

        Assert.Equal(["add second.txt", "add first.txt"], read.Commits.Select(commit => commit.Subject));
        Assert.Null(read.Branch);
        Assert.Null(read.BranchChoice);
        Assert.True(read.LosesWork);
    }

    [Fact]
    public async Task A_merge_in_progress_is_named()
    {
        using var repo = new RemovalRepo();
        var work = repo.AddWorktree("work");
        repo.Commit(work, "theirs.txt");
        repo.Git.Commit("ours", "ours.txt");
        repo.Git.RunIn(work, "merge", "--no-commit", "--no-ff", "main");

        var read = await repo.ReadAsync(work);

        Assert.Equal("merge", read.Operation);
    }

    [Theory]
    [InlineData("submodule")]
    [InlineData("clone")]
    [InlineData("bare")]
    public async Task A_worktree_with_a_repository_inside_is_refused_and_the_folder_is_named(string kind)
    {
        using var repo = new RemovalRepo();
        using var other = new GitTestRepo();
        other.Commit("other");
        var work = repo.AddWorktree("work");
        switch (kind)
        {
            case "submodule":
                repo.Git.RunIn(work, "-c", "protocol.file.allow=always", "submodule", "add", "-q", other.Path, "lib/inner");
                break;
            case "clone":
                repo.Git.RunIn(work, "clone", "-q", other.Path, "lib/inner");
                break;
            default:
                repo.Git.RunIn(work, "clone", "-q", "--bare", other.Path, "lib/inner");
                break;
        }

        var result = await repo.RemoveAsync(work);

        Assert.Equal(Repositories.RemovalOutcome.Refused, result.Outcome);
        // A submodule that git set up is told from its own folder of git data.
        Assert.Contains(kind == "submodule" ? "submodules" : "lib/inner", result.Message);
        Assert.True(Directory.Exists(Path.Combine(work, "lib", "inner")));
        Assert.True(repo.Lists(work));
    }

    [Fact]
    public async Task A_locked_worktree_the_main_worktree_and_a_folder_that_is_no_worktree_are_refused()
    {
        using var repo = new RemovalRepo();
        var work = repo.AddWorktree("work");
        repo.Git.Run("worktree", "lock", "--reason", "agent works here", work);
        var replaced = repo.AddWorktree("replaced");
        File.Delete(Path.Combine(replaced, ".git"));

        var locked = await repo.ReadAsync(work);
        var main = await repo.ReadAsync(repo.Main);
        var other = await repo.ReadAsync(repo.Shared);
        var notOne = await repo.ReadAsync(replaced);

        Assert.Equal("locked", locked.Refusal?.Kind);
        Assert.Contains("agent works here", locked.Refusal!.Message);
        Assert.Equal("main", main.Refusal?.Kind);
        Assert.Equal("notWorktree", other.Refusal?.Kind);
        Assert.Equal("notWorktree", notOne.Refusal?.Kind);
    }

    [Fact]
    public async Task A_worktree_folder_that_is_a_link_is_refused()
    {
        using var repo = new RemovalRepo();
        var work = repo.AddWorktree("work");
        var moved = Path.Combine(repo.Root, "moved");
        Directory.Move(work, moved);
        repo.Junction(work, moved);

        var result = await repo.RemoveAsync(work);

        Assert.Equal(Repositories.RemovalOutcome.Refused, result.Outcome);
        Assert.True(File.Exists(Path.Combine(moved, "src", "code.txt")));
        Assert.True(repo.Lists(work));
    }
}
