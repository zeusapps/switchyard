using System.Security.AccessControl;
using System.Security.Principal;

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
    public async Task Files_in_the_folder_of_a_submodule_that_was_not_set_up_are_named()
    {
        using var repo = new RemovalRepo();
        var work = repo.AddWorktree("work");
        var commit = repo.Git.RunIn(work, "rev-parse", "HEAD").Trim();
        repo.Git.RunIn(work, "update-index", "--add", "--cacheinfo", "160000," + commit + ",lib/mod");
        repo.Git.RunIn(work, "commit", "-q", "-m", "submodule");
        RemovalRepo.Write(work, "lib/mod/notes/a.txt", "a");
        RemovalRepo.Write(work, "lib/mod/b.txt", "b");

        var read = await repo.ReadAsync(work);

        Assert.Equal(["lib/mod/b.txt", "lib/mod/notes/a.txt"], read.Changes);
        Assert.True(read.LosesWork);
    }

    [Fact]
    public async Task What_git_cannot_open_behind_a_link_does_not_refuse_the_removal()
    {
        using var repo = new RemovalRepo();
        var work = repo.AddWorktree("work");
        var target = Path.Combine(repo.Root, "outside");
        Directory.CreateDirectory(target);
        repo.Junction(Path.Combine(work, "it's döcs"), target);
        repo.Junction(Path.Combine(work, "src", "gone"), target);
        // Both links now point at nothing, and git warns that it cannot open them.
        Directory.Delete(repo.Inside(target));

        var read = await repo.ReadAsync(work);
        var result = await repo.RemoveAsync(work);

        Assert.Null(read.Refusal);
        Assert.Equal(Repositories.RemovalOutcome.Removed, result.Outcome);
        Assert.False(Directory.Exists(work));
    }

    [Fact]
    public async Task A_folder_that_cannot_be_read_refuses_the_removal_and_is_named()
    {
        using var repo = new RemovalRepo();
        var work = repo.AddWorktree("work");
        var closed = Path.Combine(work, "closed");
        RemovalRepo.Write(work, "closed/a.txt", "a");

        using (Deny(closed))
        {
            var read = await repo.ReadAsync(work);

            Assert.StartsWith("The folder 'closed' cannot be read", read.Refusal?.Message);
        }
    }

    /// <summary>Takes the right to list the folder away until the result is disposed.</summary>
    private static Restore Deny(string folder)
    {
        if (OperatingSystem.IsWindows())
        {
            var info = new DirectoryInfo(folder);
            var rule = new FileSystemAccessRule(WindowsIdentity.GetCurrent().User!, FileSystemRights.ListDirectory, AccessControlType.Deny);
            var security = info.GetAccessControl();
            security.AddAccessRule(rule);
            info.SetAccessControl(security);
            return new Restore(() =>
            {
                if (OperatingSystem.IsWindows())
                {
                    security.RemoveAccessRule(rule);
                    info.SetAccessControl(security);
                }
            });
        }

        var mode = File.GetUnixFileMode(folder);
        File.SetUnixFileMode(folder, UnixFileMode.None);
        return new Restore(() =>
        {
            if (!OperatingSystem.IsWindows())
            {
                File.SetUnixFileMode(folder, mode);
            }
        });
    }

    private sealed class Restore(Action undo) : IDisposable
    {
        public void Dispose() => undo();
    }

    [Theory]
    [InlineData("bare")]
    [InlineData("turnedOff")]
    public async Task A_new_branch_is_not_finished_where_git_keeps_no_reflog(string kind)
    {
        using var repo = new RemovalRepo();
        var common = Path.Combine(repo.Main, ".git");
        if (kind == "bare")
        {
            common = Path.Combine(repo.Root, "bare.git");
            repo.Git.Run("clone", "-q", "--bare", repo.Main, common);
        }
        else
        {
            repo.Git.Run("config", "core.logAllRefUpdates", "false");
        }

        var work = Path.Combine(repo.Root, "wt-just-made");
        repo.Git.Run("--git-dir=" + common, "worktree", "add", "-q", "-b", "just-made", work, "main");
        var folder = new Repositories.RepositoryFolder(repo.Git.Client, common);
        var references = await Repositories.ReferenceReader.ReadAsync(folder.Git, folder.Location, CancellationToken.None);

        var finished = await Repositories.FinishedWorktrees.ReadAsync(folder, await folder.ReadWorktreesAsync(CancellationToken.None), references, CancellationToken.None);

        Assert.Empty(finished);
        Assert.Empty(repo.Git.Run("--git-dir=" + common, "log", "-g", "--format=%gs", "refs/heads/just-made", "--"));
    }

    [Theory]
    [InlineData("branch")]
    [InlineData("noCommitYet")]
    public async Task What_is_staged_in_a_worktree_whose_folder_is_gone_is_named(string kind)
    {
        using var repo = new RemovalRepo();
        var work = repo.AddWorktree("work");
        if (kind == "noCommitYet")
        {
            repo.Git.RunIn(work, "checkout", "-q", "--orphan", "fresh");
            repo.Git.RunIn(work, "rm", "-q", "-r", "--cached", ".");
        }

        var before = await repo.ReadAsync(work);
        RemovalRepo.Write(work, "new.txt", "new");
        RemovalRepo.Write(work, "src/code.txt", "changed");
        repo.Git.RunIn(work, "add", "new.txt", "src/code.txt");
        var index = repo.Git.RunIn(work, "rev-parse", "--path-format=absolute", "--git-path", "index").Trim();
        Directory.Move(work, repo.Inside(work + "-elsewhere"));
        var bytes = File.ReadAllBytes(index);

        var read = await repo.ReadAsync(work);
        var result = await repo.Removal.RemoveAsync(repo.Inside(work), before.Keys.ToHashSet(), deleteBranch: false, CancellationToken.None);

        Assert.Equal(["new.txt", "src/code.txt"], read.Changes);
        Assert.True(read.FolderGone && read.LosesWork && !read.IndexUnread);
        Assert.Equal(bytes, File.ReadAllBytes(index));
        // The question from before the files were staged does not cover them.
        Assert.Equal(Repositories.RemovalOutcome.Changed, result.Outcome);
        Assert.True(repo.Lists(work));
    }

    [Theory]
    [InlineData("nothingStaged")]
    [InlineData("onlyADeletion")]
    [InlineData("neverWritten")]
    public async Task A_worktree_whose_folder_is_gone_loses_nothing_when_its_index_holds_nothing_of_its_own(string kind)
    {
        using var repo = new RemovalRepo();
        var work = repo.AddWorktree("work", kind == "neverWritten" ? ["--no-checkout"] : []);
        if (kind == "onlyADeletion")
        {
            repo.Git.RunIn(work, "rm", "-q", "src/code.txt");
        }

        Directory.Move(work, repo.Inside(work + "-elsewhere"));

        var read = await repo.ReadAsync(work);

        Assert.Empty(read.Changes);
        Assert.False(read.LosesWork);
    }

    [Theory]
    [InlineData("junk")]
    [InlineData("")]
    public async Task An_index_that_cannot_be_read_is_said_to_be_unchecked(string content)
    {
        using var repo = new RemovalRepo();
        var work = repo.AddWorktree("work");
        var index = repo.Git.RunIn(work, "rev-parse", "--path-format=absolute", "--git-path", "index").Trim();
        Directory.Move(work, repo.Inside(work + "-elsewhere"));
        File.WriteAllText(index, content);

        var read = await repo.ReadAsync(work);

        Assert.True(read.IndexUnread);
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

        Assert.StartsWith("The worktree is locked in git", locked.Refusal?.Message);
        Assert.Contains("agent works here", locked.Refusal!.Message);
        Assert.Equal("The main worktree cannot be removed.", main.Refusal?.Message);
        Assert.Equal("Git lists no worktree in this folder.", other.Refusal?.Message);
        Assert.Equal("The folder is not this worktree any more.", notOne.Refusal?.Message);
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
