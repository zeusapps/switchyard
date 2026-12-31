using ZeusApps.Git.Repositories;
using static ZeusApps.Git.Tests.ChangeTestSupport;

namespace ZeusApps.Git.Tests;

/// <summary>A commit against the files as they are now (<see cref="ChangeTargetKind.CompareWorking"/>).</summary>
public sealed class WorkingComparisonTests
{
    private const string Numbers = "1\n2\n3\n4\n5\n6\n7\n8\n";

    [Fact]
    public async Task Committed_staged_unstaged_and_untracked_files_are_listed_once_each_from_the_commit_to_the_disk()
    {
        using var repo = new GitTestRepo();
        repo.WriteFile("committed.txt", "old\n");
        repo.WriteFile("staged.txt", "old\n");
        repo.WriteFile("unstaged.txt", "old\n");
        repo.WriteFile(".gitignore", "*.log\n");
        repo.Run("add", "-A");
        var chosen = repo.CommitStaged("chosen");
        repo.Commit("later", "committed.txt", content: "new\n");
        repo.WriteFile("staged.txt", "half\n");
        repo.Run("add", "staged.txt");
        repo.WriteFile("staged.txt", "new\n");
        repo.WriteFile("unstaged.txt", "new\n");
        repo.WriteFile("untracked.txt", "new\n");
        repo.WriteFile("ignored.log", "noise\n");
        var target = ChangeTarget.ForCompareWorking(chosen);

        var list = await ListAsync(repo, target);

        Assert.Equal(["committed.txt", "staged.txt", "unstaged.txt", "untracked.txt"], list.Files.Select(f => f.Path));
        Assert.Equal((4, 3), (list.Added, list.Removed));
        Assert.True(Single(list, "untracked.txt").Untracked);
        foreach (var file in list.Files)
        {
            var diff = await DiffAsync(repo, target, file.Path);
            Assert.Equal(file.Untracked ? string.Empty : "old\n", Rebuild(diff, oldSide: true));
            Assert.Equal("new\n", Rebuild(diff, oldSide: false));
        }
    }

    [Fact]
    public async Task A_change_that_was_taken_back_is_not_listed()
    {
        using var repo = new GitTestRepo();
        var chosen = repo.Commit("chosen", "file.txt", content: "old\n");
        repo.Commit("later", "file.txt", content: "new\n");
        repo.WriteFile("file.txt", "old\n");

        var list = await ListAsync(repo, ChangeTarget.ForCompareWorking(chosen));
        var diff = await DiffAsync(repo, ChangeTarget.ForCompareWorking(chosen), "file.txt");

        Assert.Empty(list.Files);
        Assert.Equal(FileDiffKind.Unchanged, diff.Kind);
    }

    [Fact]
    public async Task Since_the_split_lists_the_work_of_the_branch_with_the_uncommitted_changes_and_not_that_of_the_other_side()
    {
        using var repo = new GitTestRepo();
        var root = repo.Commit("root", "base.txt");
        repo.Run("switch", "-q", "-c", "feature");
        repo.Commit("first", "first.txt");
        repo.Commit("second", "second.txt");
        repo.Run("switch", "-q", "main");
        var main = repo.Commit("main", "main.txt");
        repo.Run("switch", "-q", "feature");
        repo.WriteFile("pending.txt", "pending\n");

        var plain = await ListAsync(repo, ChangeTarget.ForCompareWorking(main));
        var split = await ListAsync(repo, ChangeTarget.ForCompareWorking(main, sinceSplit: true));
        var diff = await DiffAsync(repo, ChangeTarget.ForCompareWorking(main, sinceSplit: true), "first.txt");

        Assert.Equal(["first.txt", "main.txt", "pending.txt", "second.txt"], plain.Files.Select(f => f.Path));
        Assert.Equal((root, false), (plain.CommonAncestor, plain.SinceSplitApplied));
        Assert.Equal(["first.txt", "pending.txt", "second.txt"], split.Files.Select(f => f.Path));
        Assert.Equal((root, true), (split.CommonAncestor, split.SinceSplitApplied));
        Assert.Equal(ChangeKind.Added, diff.Status);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task With_no_common_ancestor_or_no_commit_at_head_the_split_falls_back_to_the_plain_comparison(bool unborn)
    {
        using var repo = new GitTestRepo();
        var main = repo.Commit("main", "main.txt");
        repo.Run("switch", "-q", "--orphan", "unrelated");
        repo.WriteFile("other.txt", "other\n");
        if (!unborn)
        {
            repo.Run("add", "-A");
            repo.CommitStaged("orphan");
        }

        var list = await ListAsync(repo, ChangeTarget.ForCompareWorking(main, sinceSplit: true));

        Assert.Null(list.CommonAncestor);
        Assert.False(list.SinceSplitApplied);
        Assert.Equal(["main.txt", "other.txt"], list.Files.Select(f => f.Path));
    }

    [Fact]
    public async Task A_path_that_the_commit_has_and_that_is_untracked_now_is_listed_once_as_untracked()
    {
        using var repo = new GitTestRepo();
        var chosen = repo.Commit("chosen", "file.txt", content: "old\n");
        repo.Run("rm", "-q", "--cached", "file.txt");
        repo.WriteFile("file.txt", "new\n");

        var list = await ListAsync(repo, ChangeTarget.ForCompareWorking(chosen));
        var diff = await DiffAsync(repo, ChangeTarget.ForCompareWorking(chosen), "file.txt");

        var entry = Assert.Single(list.Files);
        Assert.Equal((ChangeKind.Added, true), (entry.Status, entry.Untracked));
        Assert.Equal((ChangeKind.Added, true), (diff.Status, diff.Untracked));
        Assert.Equal("new\n", Rebuild(diff, oldSide: false));
    }

    [Fact]
    public async Task A_rename_with_an_edit_that_is_not_staged_is_one_entry_with_both_paths()
    {
        using var repo = new GitTestRepo();
        var chosen = repo.Commit("chosen", "old.txt", content: Numbers);
        repo.Run("mv", "old.txt", "new.txt");
        repo.WriteFile("new.txt", Numbers.Replace("8", "EIGHT", StringComparison.Ordinal));

        var entry = Assert.Single((await ListAsync(repo, ChangeTarget.ForCompareWorking(chosen))).Files);
        var diff = await DiffAsync(repo, ChangeTarget.ForCompareWorking(chosen), entry.Path, entry.OldPath);

        Assert.Equal((ChangeKind.Renamed, "new.txt", "old.txt"), (entry.Status, entry.Path, entry.OldPath));
        Assert.Equal(Numbers, Rebuild(diff, oldSide: true));
        Assert.Equal(Numbers.Replace("8", "EIGHT", StringComparison.Ordinal), Rebuild(diff, oldSide: false));
    }

    [Fact]
    public async Task A_file_that_was_deleted_from_the_disk_is_listed_as_deleted_with_its_old_lines()
    {
        using var repo = new GitTestRepo();
        var chosen = repo.Commit("chosen", "gone.txt", content: "bye\n");
        File.Delete(Path.Combine(repo.Path, "gone.txt"));

        var entry = Assert.Single((await ListAsync(repo, ChangeTarget.ForCompareWorking(chosen))).Files);
        var diff = await DiffAsync(repo, ChangeTarget.ForCompareWorking(chosen), "gone.txt");

        Assert.Equal((ChangeKind.Deleted, "gone.txt"), (entry.Status, entry.Path));
        Assert.Equal((ChangeKind.Deleted, "bye\n", string.Empty), (diff.Status, Rebuild(diff, oldSide: true), Rebuild(diff, oldSide: false)));
    }

    [Fact]
    public async Task A_picture_has_the_side_of_the_commit_and_the_side_of_the_disk()
    {
        byte[] before = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 1];
        byte[] after = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 2, 3];
        using var repo = new GitTestRepo();
        File.WriteAllBytes(Path.Combine(repo.Path, "picture.png"), before);
        repo.Run("add", "-A");
        var chosen = repo.CommitStaged("chosen");
        File.WriteAllBytes(Path.Combine(repo.Path, "picture.png"), after);

        var diff = await DiffAsync(repo, ChangeTarget.ForCompareWorking(chosen), "picture.png");

        Assert.Equal(FileDiffKind.Binary, diff.Kind);
        Assert.Equal(before, diff.OldImage!.Data);
        Assert.Equal(after, diff.NewImage!.Data);
    }

    [Fact]
    public async Task A_conflicted_file_is_marked_and_shown_from_the_commit_to_the_file_with_its_markers()
    {
        using var repo = new GitTestRepo();
        var chosen = repo.Commit("chosen", "file.txt", content: "base\n");
        repo.Run("switch", "-q", "-c", "side");
        repo.Commit("side", "file.txt", content: "theirs\n");
        repo.Run("switch", "-q", "main");
        repo.Commit("main", "file.txt", content: "ours\n");
        Assert.Throws<InvalidOperationException>(() => repo.Run("merge", "-q", "side"));

        var entry = Assert.Single((await ListAsync(repo, ChangeTarget.ForCompareWorking(chosen))).Files);
        var diff = await DiffAsync(repo, ChangeTarget.ForCompareWorking(chosen), "file.txt");

        Assert.Equal((ChangeKind.Modified, true), (entry.Status, entry.Conflicted));
        Assert.Null(entry.Added);
        Assert.True(diff.Conflicted);
        Assert.Equal("base\n", Rebuild(diff, oldSide: true));
        Assert.Contains("<<<<<<< HEAD", Rebuild(diff, oldSide: false), StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_change_of_white_space_only_can_be_ignored()
    {
        using var repo = new GitTestRepo();
        var chosen = repo.Commit("chosen", "file.txt", content: "a b\n");
        repo.WriteFile("file.txt", "a    b\n");

        var diff = await DiffAsync(repo, ChangeTarget.ForCompareWorking(chosen), "file.txt", ignoreWhitespace: true);

        Assert.Equal(FileDiffKind.WhitespaceOnly, diff.Kind);
    }

    [Fact]
    public async Task A_stash_can_be_the_base()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "file.txt", content: "old\n");
        repo.WriteFile("file.txt", "stashed\n");
        var stash = repo.Stash("kept", GitTestRepo.At(30));
        repo.WriteFile("file.txt", "now\n");

        var diff = await DiffAsync(repo, ChangeTarget.ForCompareWorking(stash), "file.txt");

        Assert.Equal("stashed\n", Rebuild(diff, oldSide: true));
        Assert.Equal("now\n", Rebuild(diff, oldSide: false));
    }

    [Fact]
    public async Task Reading_leaves_the_index_of_the_repository_as_it_is()
    {
        using var repo = new GitTestRepo();
        var chosen = repo.Commit("chosen", "touched.txt", content: "same\n");
        // A new time makes git want to refresh the index.
        File.SetLastWriteTimeUtc(Path.Combine(repo.Path, "touched.txt"), DateTime.UtcNow.AddHours(-1));
        var index = Path.Combine(repo.Path, ".git", "index");
        var (bytes, written) = (File.ReadAllBytes(index), File.GetLastWriteTimeUtc(index));

        await ListAsync(repo, ChangeTarget.ForCompareWorking(chosen));
        await DiffAsync(repo, ChangeTarget.ForCompareWorking(chosen), "touched.txt");

        Assert.Equal(bytes, File.ReadAllBytes(index));
        Assert.Equal(written, File.GetLastWriteTimeUtc(index));
        Assert.False(File.Exists(index + ".lock"));
    }
}
