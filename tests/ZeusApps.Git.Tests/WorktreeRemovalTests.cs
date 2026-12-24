using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>The removal itself with real git: what goes, what stays, a stop at each step, and the branch.</summary>
public sealed class WorktreeRemovalTests
{
    private static (RemovalRepo Repo, string Work) Setup()
    {
        var repo = new RemovalRepo();
        var work = repo.AddWorktree("work");
        RemovalRepo.Write(work, "bin/app.dll", "not really a library");
        return (repo, work);
    }

    private static void AssertUntouched(RemovalRepo repo, string work, List<string> before)
    {
        Assert.Equal(before, RemovalRepo.Snapshot(work));
        Assert.True(repo.Lists(work));
        Assert.True(repo.HasBranch("work"));
        Assert.Empty(Directory.GetDirectories(repo.Root, "*.removing-*"));
    }

    [Fact]
    public async Task Removing_takes_the_folder_and_gits_entry_and_leaves_the_rest()
    {
        var (repo, work) = Setup();
        using var owned = repo;
        var other = repo.AddWorktree("other");
        var kept = RemovalRepo.Snapshot(other);

        var result = await repo.RemoveAsync(work);

        Assert.Equal(RemovalOutcome.Removed, result.Outcome);
        Assert.False(Directory.Exists(work));
        Assert.Empty(Directory.GetDirectories(repo.Root, "*.removing-*"));
        Assert.False(repo.Lists(work));
        Assert.True(repo.HasBranch("work"));
        Assert.Equal(kept, RemovalRepo.Snapshot(other));
        Assert.True(repo.Lists(other));
    }

    [Fact]
    public async Task Removing_leaves_shared_documents_behind_junctions_as_they_are()
    {
        var (repo, work) = Setup();
        using var owned = repo;
        repo.Junction(Path.Combine(work, "docs"), repo.Shared);
        repo.Junction(Path.Combine(work, "node_modules", "a", "b", "linked"), Path.Combine(repo.Shared, "deep"));
        repo.Junction(Path.Combine(work, "main-again"), repo.Main);
        var shared = RemovalRepo.Snapshot(repo.Shared);
        var main = RemovalRepo.Snapshot(Path.Combine(repo.Main, "src"));

        var result = await repo.RemoveAsync(work);

        Assert.Equal(RemovalOutcome.Removed, result.Outcome);
        Assert.False(Directory.Exists(work));
        Assert.Equal(shared, RemovalRepo.Snapshot(repo.Shared));
        Assert.Equal(main, RemovalRepo.Snapshot(Path.Combine(repo.Main, "src")));
    }

    [Fact]
    public async Task Something_new_since_the_question_stops_the_removal_and_is_named()
    {
        var (repo, work) = Setup();
        using var owned = repo;
        var removal = repo.Removal;
        var asked = await removal.ReadAsync(work, CancellationToken.None);
        RemovalRepo.Write(work, "from the agent.txt", "work");
        var before = RemovalRepo.Snapshot(work);

        var result = await removal.RemoveAsync(repo.Inside(work), asked.Keys.ToHashSet(), false, CancellationToken.None);

        Assert.Equal(RemovalOutcome.Changed, result.Outcome);
        Assert.Contains("from the agent.txt", result.Read!.Changes);
        AssertUntouched(repo, work, before);
    }

    [Fact]
    public async Task An_open_file_stops_the_removal_and_is_named_with_the_program()
    {
        if (!OperatingSystem.IsWindows())
        {
            return; // An open file does not stop a removal elsewhere.
        }

        var (repo, work) = Setup();
        using var owned = repo;
        var program = await repo.HoldAsync(Path.Combine(work, "bin", "app.dll"));
        var before = Directory.GetFileSystemEntries(work, "*", SearchOption.AllDirectories).Length;

        var result = await repo.RemoveAsync(work, deleteBranch: true);

        Assert.Equal(RemovalOutcome.InUse, result.Outcome);
        Assert.Equal(["bin/app.dll"], result.Files);
        Assert.Contains(result.Programs, use => use.ProcessId == program.Id);
        Assert.False(program.HasExited);
        Assert.Equal(before, Directory.GetFileSystemEntries(work, "*", SearchOption.AllDirectories).Length);
        Assert.True(repo.Lists(work));
        Assert.True(repo.HasBranch("work"));
    }

    [Fact]
    public async Task A_program_that_runs_from_the_folder_stops_the_removal()
    {
        if (!OperatingSystem.IsWindows())
        {
            return;
        }

        var (repo, work) = Setup();
        using var owned = repo;
        var helper = RemovalRepo.CopyHelper(Path.Combine(work, "bin", "tool"));
        var program = repo.Start(helper, repo.Root, "sleep");

        var result = await repo.RemoveAsync(work);

        Assert.Equal(RemovalOutcome.InUse, result.Outcome);
        Assert.Contains(result.Programs, use => use.ProcessId == program.Id);
        Assert.Contains("bin/tool/ZeusApps.Git.Tests.Helper.exe", result.Files);
        Assert.False(program.HasExited);
        Assert.True(File.Exists(helper));
        Assert.True(repo.Lists(work));
    }

    [Fact]
    public async Task A_program_with_its_current_folder_inside_stops_the_removal()
    {
        if (!OperatingSystem.IsWindows())
        {
            return;
        }

        var (repo, work) = Setup();
        using var owned = repo;
        var ready = Path.Combine(repo.Root, "ready");
        RemovalRepo.Write(repo.Root, "locked.txt", "x");
        var program = repo.Start(null, Path.Combine(work, "src"), "lock", Path.Combine(repo.Root, "locked.txt"), ready);
        await RemovalRepo.UntilExistsAsync(ready, program);
        var before = RemovalRepo.Snapshot(work);

        var result = await repo.RemoveAsync(work);

        Assert.Equal(RemovalOutcome.InUse, result.Outcome);
        Assert.Contains("current folder", result.Message);
        AssertUntouched(repo, work, before);
    }

    [Fact]
    public async Task When_git_cannot_drop_its_entry_the_folder_gets_its_name_back()
    {
        var (repo, work) = Setup();
        using var owned = repo;
        var before = RemovalRepo.Snapshot(work);
        var removal = repo.Removal;
        // Locked just before git is asked: git refuses.
        removal.Before = (step, _) =>
        {
            if (step == RemovalStep.Forget)
            {
                repo.Git.Run("worktree", "lock", work);
            }

            return Task.CompletedTask;
        };

        var result = await repo.RemoveAsync(work, deleteBranch: true, removal);

        Assert.Equal(RemovalOutcome.Failed, result.Outcome);
        Assert.Contains("may have deleted a part of its own entry", result.Message);
        AssertUntouched(repo, work, before);
    }

    [Fact]
    public async Task A_held_file_of_git_s_own_folder_stops_the_removal_and_the_worktree_still_works()
    {
        if (!OperatingSystem.IsWindows())
        {
            return;
        }

        var (repo, work) = Setup();
        using var owned = repo;
        var before = RemovalRepo.Snapshot(work);
        var index = repo.Git.RunIn(work, "rev-parse", "--path-format=absolute", "--git-path", "index").Trim();
        RemovalResult result;
        using (new FileStream(index, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
        {
            result = await repo.RemoveAsync(work, deleteBranch: true);
        }

        Assert.Equal(RemovalOutcome.InUse, result.Outcome);
        Assert.Equal([".git/worktrees/wt-work/index"], result.Files);
        AssertUntouched(repo, work, before);
        Assert.Equal(string.Empty, repo.Git.RunIn(work, "status", "--porcelain", "--untracked-files=no").Trim());
    }

    [Fact]
    public async Task A_folder_that_appears_under_the_old_name_is_left_alone_and_nothing_is_deleted()
    {
        var (repo, work) = Setup();
        using var owned = repo;
        var before = RemovalRepo.Snapshot(work);
        var removal = repo.Removal;
        removal.Before = (step, _) =>
        {
            if (step == RemovalStep.Forget)
            {
                RemovalRepo.Write(work, "late.txt", "late");
            }

            return Task.CompletedTask;
        };

        var result = await repo.RemoveAsync(work, removal: removal);

        Assert.Equal(RemovalOutcome.Failed, result.Outcome);
        var renamed = Assert.Single(Directory.GetDirectories(repo.Root, "wt-work.removing-*"));
        Assert.Contains(renamed, result.Message);
        Assert.Equal(before, RemovalRepo.Snapshot(renamed));
        Assert.Equal("late", File.ReadAllText(Path.Combine(work, "late.txt")));
        Assert.True(repo.Lists(work));
    }

    [Fact]
    public async Task A_file_opened_after_the_check_is_left_and_Try_again_deletes_it()
    {
        if (!OperatingSystem.IsWindows())
        {
            return;
        }

        var (repo, work) = Setup();
        using var owned = repo;
        FileStream? held = null;
        var removal = repo.Removal;
        removal.Before = (step, folder) =>
        {
            if (step == RemovalStep.Delete)
            {
                held = new FileStream(Path.Combine(folder, "bin", "app.dll"), FileMode.Open, FileAccess.Read, FileShare.Read);
            }

            return Task.CompletedTask;
        };

        var result = await repo.RemoveAsync(work, deleteBranch: true, removal);

        Assert.Equal(RemovalOutcome.FilesLeft, result.Outcome);
        Assert.False(repo.Lists(work));
        Assert.True(result.BranchDeleted);
        Assert.Equal(["bin/app.dll"], result.Files);
        Assert.StartsWith(work + ".removing-", result.LeftFolder);
        Assert.False(File.Exists(Path.Combine(result.LeftFolder!, "src", "code.txt")));

        held!.Dispose();
        var again = WorktreeRemoval.DeleteLeft(repo.Inside(result.LeftFolder!));

        Assert.Equal(RemovalOutcome.Removed, again.Outcome);
        Assert.False(Directory.Exists(result.LeftFolder));
    }

    [Fact]
    public async Task A_folder_that_is_already_gone_is_forgotten_and_only_that_one()
    {
        using var repo = new RemovalRepo();
        var gone = repo.AddWorktree("gone", "--detach");
        repo.Commit(gone, "only here.txt");
        var alsoGone = repo.AddWorktree("also");
        Directory.Move(gone, gone + "-elsewhere");
        Directory.Move(alsoGone, alsoGone + "-elsewhere");

        var read = await repo.ReadAsync(gone);
        var result = await repo.RemoveAsync(gone);

        Assert.True(read.FolderGone);
        Assert.Equal(["add only here.txt"], read.Commits.Select(commit => commit.Subject));
        Assert.Equal(RemovalOutcome.Removed, result.Outcome);
        Assert.False(repo.Lists(gone));
        Assert.True(repo.Lists(alsoGone));
        Assert.True(Directory.Exists(gone + "-elsewhere"));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task A_merged_branch_can_be_deleted_too_and_the_remote_branch_stays(bool mergedIntoItsUpstreamOnly)
    {
        var (repo, work) = Setup();
        using var owned = repo;
        repo.Commit(work, "work.txt");
        var tip = repo.Git.Run("rev-parse", "work");
        repo.Git.Run("remote", "add", "origin", Path.Combine(repo.Root, "nowhere"));
        repo.Git.Run("update-ref", "refs/remotes/origin/work", tip);
        if (mergedIntoItsUpstreamOnly)
        {
            repo.Git.Run("branch", "--set-upstream-to=origin/work", "work");
        }
        else
        {
            repo.Git.Merge("work", "merge work");
        }

        var read = await repo.ReadAsync(work);
        var result = await repo.RemoveAsync(work, deleteBranch: true);

        Assert.True(read.BranchChoice!.CanDelete);
        Assert.Equal(RemovalOutcome.Removed, result.Outcome);
        Assert.True(result.BranchDeleted);
        Assert.False(repo.HasBranch("work"));
        Assert.Equal(tip, repo.Git.Run("rev-parse", "origin/work"));
    }

    [Fact]
    public async Task A_squash_merged_branch_cannot_be_chosen_and_the_question_counts_its_commits()
    {
        var (repo, work) = Setup();
        using var owned = repo;
        repo.Commit(work, "one.txt");
        repo.Commit(work, "two.txt");
        repo.Git.Run("merge", "--squash", "-q", "work");
        repo.Git.CommitStaged("squashed");

        var read = await repo.ReadAsync(work);

        Assert.False(read.BranchChoice!.CanDelete);
        Assert.Contains("2 commits", read.BranchChoice.Why);
        Assert.Empty(read.Commits);
    }

    [Fact]
    public async Task A_branch_merged_on_the_remote_is_deleted_while_the_local_main_is_behind()
    {
        var (repo, work) = Setup();
        using var owned = repo;
        repo.Commit(work, "work.txt");
        repo.Git.Run("remote", "add", "origin", Path.Combine(repo.Root, "nowhere"));
        // The merge exists on the remote's main only, as after a pull request and a fetch.
        repo.Git.Run("switch", "-q", "-c", "theirs");
        var merge = repo.Git.Merge("work", "merge work");
        repo.Git.Run("update-ref", "refs/remotes/origin/main", merge);
        repo.Git.Run("symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/main");
        repo.Git.Run("switch", "-q", "main");
        repo.Git.Run("branch", "-q", "-D", "theirs");

        var result = await repo.RemoveAsync(work, deleteBranch: true);

        Assert.Equal(RemovalOutcome.Removed, result.Outcome);
        Assert.True(result.BranchDeleted, result.BranchMessage);
        Assert.False(repo.HasBranch("work"));
    }

    [Fact]
    public async Task A_branch_that_moved_before_its_deletion_stays_and_the_result_says_so()
    {
        var (repo, work) = Setup();
        using var owned = repo;
        repo.Commit(work, "work.txt");
        repo.Git.Merge("work", "merge work");
        var removal = repo.Removal;
        removal.Before = (step, _) =>
        {
            if (step == RemovalStep.DeleteBranch)
            {
                repo.Git.Run("update-ref", "refs/heads/work", "main~1");
            }

            return Task.CompletedTask;
        };

        var result = await repo.RemoveAsync(work, deleteBranch: true, removal);

        Assert.Equal(RemovalOutcome.Removed, result.Outcome);
        Assert.False(result.BranchDeleted);
        Assert.Contains("work stays", result.BranchMessage);
        Assert.True(repo.HasBranch("work"));
    }

    [Theory]
    [InlineData("file")]
    [InlineData("commit")]
    [InlineData("repository")]
    public async Task What_appears_after_the_folder_is_set_aside_gives_it_its_name_back(string added)
    {
        var (repo, work) = Setup();
        using var owned = repo;
        var removal = repo.Removal;
        removal.Before = (step, folder) =>
        {
            if (step != RemovalStep.LastLook)
            {
                return Task.CompletedTask;
            }

            switch (added)
            {
                case "file":
                    RemovalRepo.Write(folder, "late.txt", "late");
                    break;
                case "commit":
                    // A commit on no branch: HEAD is detached, and the commit is made without the folder's name.
                    var commit = repo.Git.Run("commit-tree", "-m", "late", "-p", "work", "work^{tree}");
                    repo.Git.RunIn(folder, "update-ref", "--no-deref", "HEAD", commit);
                    break;
                default:
                    Directory.CreateDirectory(Path.Combine(folder, "inner", ".git"));
                    break;
            }

            return Task.CompletedTask;
        };

        var result = await repo.RemoveAsync(work, deleteBranch: false, removal);

        Assert.Equal(added == "repository" ? RemovalOutcome.Refused : RemovalOutcome.Changed, result.Outcome);
        if (added == "file")
        {
            Assert.Equal(["late.txt"], result.Read!.Changes);
        }
        else if (added == "commit")
        {
            Assert.Equal(["late"], result.Read!.Commits.Select(commit => commit.Subject));
        }

        Assert.True(File.Exists(Path.Combine(work, "src", "code.txt")));
        Assert.True(File.Exists(Path.Combine(work, "bin", "app.dll")));
        Assert.True(repo.Lists(work));
        Assert.Empty(Directory.GetDirectories(repo.Root, "*.removing-*"));
    }
}
