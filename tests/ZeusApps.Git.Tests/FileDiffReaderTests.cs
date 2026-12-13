using ZeusApps.Git.Repositories;
using static ZeusApps.Git.Tests.ChangeTestSupport;

namespace ZeusApps.Git.Tests;

public sealed class FileDiffReaderTests
{
    private static string Numbers(int from, int to) => string.Concat(Enumerable.Range(from, to - from + 1).Select(n => $"line {n}\n"));

    private static readonly byte[] Png = Convert.FromBase64String("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/r9sAAAAASUVORK5CYII=");

    [Fact]
    public async Task The_whole_file_is_in_the_answer_and_both_versions_can_be_rebuilt()
    {
        using var repo = new GitTestRepo();
        var before = Numbers(1, 40);
        var after = before.Replace("line 20\n", "twenty\nextra\n").Replace("line 35\n", string.Empty);
        repo.Commit("one", "file.txt", content: before);
        var commit = repo.Commit("two", "file.txt", content: after);

        var diff = await DiffAsync(repo, ChangeTarget.ForCommit(commit), "file.txt");

        Assert.Equal(FileDiffKind.Text, diff.Kind);
        Assert.Equal(ChangeKind.Modified, diff.Status);
        Assert.Equal(before, Rebuild(diff, oldSide: true));
        Assert.Equal(after, Rebuild(diff, oldSide: false));
        Assert.Equal(diff.Kinds.Length, diff.Lines.Count);
        Assert.Equal(4, diff.Kinds.Count(c => c != ' '));
        Assert.False(diff.OldNoFinalNewline || diff.NewNoFinalNewline);
        Assert.Equal(("LF", "LF"), (diff.OldEndings, diff.NewEndings));
    }

    [Fact]
    public async Task A_change_on_the_first_line_and_one_on_the_last_line_are_both_in_the_answer()
    {
        using var repo = new GitTestRepo();
        var before = Numbers(1, 12);
        var after = before.Replace("line 1\n", "first\n").Replace("line 12\n", "last\n");
        repo.Commit("one", "file.txt", content: before);
        var commit = repo.Commit("two", "file.txt", content: after);

        var diff = await DiffAsync(repo, ChangeTarget.ForCommit(commit), "file.txt");

        Assert.Equal("-+" + new string(' ', 10) + "-+", diff.Kinds);
        Assert.Equal(before, Rebuild(diff, true));
        Assert.Equal(after, Rebuild(diff, false));
    }

    [Fact]
    public async Task A_renamed_file_is_read_with_both_paths_and_only_the_edit_is_marked()
    {
        using var repo = new GitTestRepo();
        var before = Numbers(1, 10);
        repo.Commit("one", "old/name.txt", content: before);
        repo.Run("mv", "old/name.txt", "name.txt");
        var after = before.Replace("line 5\n", "five\n");
        repo.WriteFile("name.txt", after);
        repo.Run("add", "-A");
        var commit = repo.CommitStaged("move");

        var diff = await DiffAsync(repo, ChangeTarget.ForCommit(commit), "name.txt", "old/name.txt");

        Assert.Equal((ChangeKind.Renamed, "name.txt", "old/name.txt"), (diff.Status, diff.Path, diff.OldPath));
        Assert.Equal(2, diff.Kinds.Count(c => c != ' '));
        Assert.Equal(before, Rebuild(diff, true));
        Assert.Equal(after, Rebuild(diff, false));
    }

    [Fact]
    public async Task A_rename_without_changes_has_no_lines()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "a.txt", content: Numbers(1, 5));
        repo.Run("mv", "a.txt", "b.txt");
        var commit = repo.CommitStaged("move");

        var diff = await DiffAsync(repo, ChangeTarget.ForCommit(commit), "b.txt", "a.txt");

        Assert.Equal((FileDiffKind.Text, ChangeKind.Renamed, 0), (diff.Kind, diff.Status, diff.Lines.Count));
    }

    [Fact]
    public async Task Ignoring_whitespace_hides_a_reindent_and_keeps_the_real_change()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "code.txt", content: "if (x)\n{\n    a();\n    b();\n}\n");
        var commit = repo.Commit("two", "code.txt", content: "if (x)\n{\n\ta();\n\tbeta();\n}\n");

        var normal = await DiffAsync(repo, ChangeTarget.ForCommit(commit), "code.txt");
        var ignoring = await DiffAsync(repo, ChangeTarget.ForCommit(commit), "code.txt", ignoreWhitespace: true);

        Assert.Equal(4, normal.Kinds.Count(c => c != ' '));
        Assert.Equal(2, ignoring.Kinds.Count(c => c != ' '));
        Assert.Contains("beta();", ignoring.Lines.Single(l => l.Contains("beta")));
    }

    [Fact]
    public async Task Only_whitespace_changes_are_reported_as_such_when_whitespace_is_ignored()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "code.txt", content: "a\n    b\nc\n");
        var commit = repo.Commit("two", "code.txt", content: "a\n\t\tb\nc\n");

        var ignoring = await DiffAsync(repo, ChangeTarget.ForCommit(commit), "code.txt", ignoreWhitespace: true);
        var normal = await DiffAsync(repo, ChangeTarget.ForCommit(commit), "code.txt");

        Assert.Equal(FileDiffKind.WhitespaceOnly, ignoring.Kind);
        Assert.Equal(FileDiffKind.Text, normal.Kind);
    }

    [Fact]
    public async Task An_untracked_file_is_read_through_no_index_with_its_whole_content_as_added_lines()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.WriteFile("dir/new file.txt", "x\ny\nz\n");

        var diff = await DiffAsync(repo, ChangeTarget.Unstaged, "dir/new file.txt");

        Assert.Equal((FileDiffKind.Text, ChangeKind.Added, true), (diff.Kind, diff.Status, diff.Untracked));
        Assert.Equal("+++", diff.Kinds);
        Assert.Equal(["x", "y", "z"], diff.Lines);
        Assert.Equal(6, diff.NewSize);
        Assert.Null(diff.OldSize);
    }

    [Fact]
    public async Task A_missing_final_newline_on_the_old_the_new_or_both_sides_is_reported_per_side()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "a.txt", content: "a\nb");
        var oldOnly = repo.Commit("two", "a.txt", content: "a\nb\nc\n");
        var newOnly = repo.Commit("three", "a.txt", content: "a\nb\nc\nd");
        var both = repo.Commit("four", "a.txt", content: "a\nb\nc\nD");

        var first = await DiffAsync(repo, ChangeTarget.ForCommit(oldOnly), "a.txt");
        var second = await DiffAsync(repo, ChangeTarget.ForCommit(newOnly), "a.txt");
        var third = await DiffAsync(repo, ChangeTarget.ForCommit(both), "a.txt");

        Assert.Equal((true, false), (first.OldNoFinalNewline, first.NewNoFinalNewline));
        Assert.Equal("a\nb", Rebuild(first, true));
        Assert.Equal("a\nb\nc\n", Rebuild(first, false));
        Assert.Equal((false, true), (second.OldNoFinalNewline, second.NewNoFinalNewline));
        Assert.Equal("a\nb\nc\nd", Rebuild(second, false));
        Assert.Equal((true, true), (third.OldNoFinalNewline, third.NewNoFinalNewline));
        Assert.Equal("a\nb\nc\nD", Rebuild(third, false));
    }

    [Fact]
    public async Task An_untracked_file_without_a_final_newline_says_so()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.WriteFile("tail.txt", "a\nb");

        var diff = await DiffAsync(repo, ChangeTarget.Unstaged, "tail.txt");

        Assert.True(diff.NewNoFinalNewline);
        Assert.Equal("a\nb", Rebuild(diff, false));
    }

    [Fact]
    public async Task A_binary_file_gives_its_old_and_new_sizes()
    {
        using var repo = new GitTestRepo();
        File.WriteAllBytes(Path.Combine(repo.Path, "image.bin"), [1, 2, 0, 3, 4]);
        repo.Run("add", "-A");
        repo.CommitStaged("one");
        File.WriteAllBytes(Path.Combine(repo.Path, "image.bin"), [1, 2, 0, 3, 4, 5, 6, 7]);
        repo.Run("add", "-A");
        var commit = repo.CommitStaged("two");

        var diff = await DiffAsync(repo, ChangeTarget.ForCommit(commit), "image.bin");

        Assert.Equal((FileDiffKind.Binary, 5L, 8L), (diff.Kind, diff.OldSize, diff.NewSize));
        Assert.Empty(diff.Lines);
    }

    [Fact]
    public async Task A_binary_file_in_the_working_tree_gives_the_size_of_the_file()
    {
        using var repo = new GitTestRepo();
        File.WriteAllBytes(Path.Combine(repo.Path, "image.bin"), [1, 0]);
        repo.Run("add", "-A");
        repo.CommitStaged("one");
        File.WriteAllBytes(Path.Combine(repo.Path, "image.bin"), [1, 0, 2, 2, 2]);

        var diff = await DiffAsync(repo, ChangeTarget.Unstaged, "image.bin");

        Assert.Equal((FileDiffKind.Binary, 2L, 5L), (diff.Kind, diff.OldSize, diff.NewSize));
    }

    [Fact]
    public async Task Raster_previews_follow_commit_versions_and_keep_binary_sizes()
    {
        using var repo = new GitTestRepo();
        File.WriteAllBytes(Path.Combine(repo.Path, "art.png"), Png);
        repo.Run("add", "-A");
        repo.CommitStaged("one");
        var after = Png.Concat(new byte[] { 0 }).ToArray();
        File.WriteAllBytes(Path.Combine(repo.Path, "art.png"), after);
        repo.Run("add", "-A");
        var commit = repo.CommitStaged("two");

        var diff = await DiffAsync(repo, ChangeTarget.ForCommit(commit), "art.png");

        Assert.Equal(FileDiffKind.Binary, diff.Kind);
        Assert.Equal((long)Png.Length, diff.OldSize);
        Assert.Equal((long)after.Length, diff.NewSize);
        Assert.Equal("image/png", diff.OldImage?.MediaType);
        Assert.Equal(Png, diff.OldImage?.Data);
        Assert.Equal("image/png", diff.NewImage?.MediaType);
        Assert.Equal(after, diff.NewImage?.Data);
    }

    [Fact]
    public async Task Raster_preview_reads_the_index_and_working_tree_as_separate_sides()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        File.WriteAllBytes(Path.Combine(repo.Path, "art.jpg"), [0xff, 0xd8, 0xff, 1]);
        repo.Run("add", "art.jpg");
        File.WriteAllBytes(Path.Combine(repo.Path, "art.jpg"), [0xff, 0xd8, 0xff, 2]);
        var index = File.ReadAllBytes(Path.Combine(repo.Path, ".git", "index"));

        var staged = await DiffAsync(repo, ChangeTarget.Staged, "art.jpg");
        var unstaged = await DiffAsync(repo, ChangeTarget.Unstaged, "art.jpg");

        Assert.Equal("image/jpeg", staged.NewImage?.MediaType);
        Assert.Equal(new byte[] { 0xff, 0xd8, 0xff, 1 }, staged.NewImage?.Data);
        Assert.Equal("image/jpeg", unstaged.OldImage?.MediaType);
        Assert.Equal(new byte[] { 0xff, 0xd8, 0xff, 1 }, unstaged.OldImage?.Data);
        Assert.Equal("image/jpeg", unstaged.NewImage?.MediaType);
        Assert.Equal(new byte[] { 0xff, 0xd8, 0xff, 2 }, unstaged.NewImage?.Data);
        Assert.Equal(index, File.ReadAllBytes(Path.Combine(repo.Path, ".git", "index")));
    }

    [Fact]
    public async Task Raster_previews_are_bounded_by_side_and_require_a_supported_signature()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        File.WriteAllBytes(Path.Combine(repo.Path, "large.png"), Png.Concat(new byte[FileDiffReader.SizeLimit]).ToArray());
        File.WriteAllBytes(Path.Combine(repo.Path, "fake.png"), [1, 2, 3, 4]);

        var large = await DiffAsync(repo, ChangeTarget.Unstaged, "large.png");
        var fake = await DiffAsync(repo, ChangeTarget.Unstaged, "fake.png");

        Assert.Null(large.NewImage);
        Assert.True(large.NewSize > FileDiffReader.SizeLimit);
        Assert.Null(fake.NewImage);
        Assert.Equal(4, fake.NewSize);
    }

    [Fact]
    public async Task Raster_preview_does_not_read_a_symbolic_link_target()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        StageSymbolicLink(repo, "linked.png", "target.png");
        var commit = repo.CommitStaged("link");

        var diff = await DiffAsync(repo, ChangeTarget.ForCommit(commit), "linked.png");

        Assert.Equal(FileDiffKind.SymbolicLink, diff.Kind);
        Assert.Null(diff.OldImage);
        Assert.Null(diff.NewImage);
    }

    [Fact]
    public async Task Raster_previews_cover_add_delete_pure_rename_comparison_and_stash_sides()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base");
        File.WriteAllBytes(Path.Combine(repo.Path, "new.webp"), [.. "RIFF"u8, 4, 0, 0, 0, .. "WEBP"u8, 1]);
        repo.Run("add", "-A");
        var added = repo.CommitStaged("add image");
        var addDiff = await DiffAsync(repo, ChangeTarget.ForCommit(added), "new.webp");
        Assert.Null(addDiff.OldImage);
        Assert.Equal("image/webp", addDiff.NewImage?.MediaType);

        repo.Run("mv", "new.webp", "renamed.webp");
        repo.Run("add", "-A");
        var renamed = repo.CommitStaged("rename image");
        var renameDiff = await DiffAsync(repo, ChangeTarget.ForCommit(renamed), "renamed.webp", "new.webp");
        Assert.Equal(ChangeKind.Renamed, renameDiff.Status);
        Assert.Equal(FileDiffKind.Binary, renameDiff.Kind);
        Assert.Equal(addDiff.NewImage?.Data, renameDiff.OldImage?.Data);
        Assert.Equal(addDiff.NewImage?.Data, renameDiff.NewImage?.Data);

        var compare = await DiffAsync(repo, ChangeTarget.ForCompare(added, renamed), "renamed.webp", "new.webp");
        Assert.Equal(addDiff.NewImage?.Data, compare.OldImage?.Data);
        Assert.Equal(addDiff.NewImage?.Data, compare.NewImage?.Data);

        File.WriteAllBytes(Path.Combine(repo.Path, "stash.gif"), [.. "GIF89a"u8, 1, 0, 1, 0]);
        var stash = repo.Stash("image stash", GitTestRepo.At(30), untracked: true);
        var stashDiff = await DiffAsync(repo, ChangeTarget.ForStash(stash), "stash.gif");
        Assert.Null(stashDiff.OldImage);
        Assert.Equal("image/gif", stashDiff.NewImage?.MediaType);

        repo.Run("rm", "-q", "renamed.webp");
        var deleted = repo.CommitStaged("delete image");
        var deleteDiff = await DiffAsync(repo, ChangeTarget.ForCommit(deleted), "renamed.webp");
        Assert.Equal("image/webp", deleteDiff.OldImage?.MediaType);
        Assert.Null(deleteDiff.NewImage);
    }

    [Fact]
    public async Task A_change_of_mode_only_gives_both_modes()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "run.sh", content: "echo hi\n");
        repo.Run("update-index", "--chmod=+x", "run.sh");
        var commit = repo.CommitStaged("exec");

        var diff = await DiffAsync(repo, ChangeTarget.ForCommit(commit), "run.sh");

        Assert.Equal((FileDiffKind.ModeOnly, "100644", "100755"), (diff.Kind, diff.OldMode, diff.NewMode));
        Assert.Empty(diff.Lines);
    }

    [Fact]
    public async Task A_symbolic_link_gives_its_old_and_new_target()
    {
        using var repo = new GitTestRepo();
        repo.Commit("zero");
        StageSymbolicLink(repo, "link", "old-target");
        repo.CommitStaged("one");
        StageSymbolicLink(repo, "link", "new-target");
        var commit = repo.CommitStaged("two");

        var diff = await DiffAsync(repo, ChangeTarget.ForCommit(commit), "link");

        Assert.Equal((FileDiffKind.SymbolicLink, "old-target", "new-target"), (diff.Kind, diff.OldTarget, diff.NewTarget));
        Assert.Empty(diff.Lines);
    }

    [Fact]
    public async Task A_submodule_gives_its_old_and_new_commit()
    {
        using var repo = new GitTestRepo();
        repo.Commit("zero");
        var first = new string('1', 40);
        var second = new string('2', 40);
        repo.Run("update-index", "--add", "--cacheinfo", $"160000,{first},sub");
        repo.CommitStaged("one");
        repo.Run("update-index", "--cacheinfo", $"160000,{second},sub");
        var commit = repo.CommitStaged("two");

        var diff = await DiffAsync(repo, ChangeTarget.ForCommit(commit), "sub");

        Assert.Equal((FileDiffKind.Submodule, first, second), (diff.Kind, diff.OldTarget, diff.NewTarget));
    }

    [Fact]
    public async Task A_change_of_line_endings_only_names_the_old_and_new_endings()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "text.txt", content: "a\r\nb\r\nc\r\n");
        var commit = repo.Commit("two", "text.txt", content: "a\nb\nc\n");

        var diff = await DiffAsync(repo, ChangeTarget.ForCommit(commit), "text.txt");

        Assert.Equal((FileDiffKind.LineEndingsOnly, "CRLF", "LF"), (diff.Kind, diff.OldEndings, diff.NewEndings));
    }

    [Fact]
    public async Task A_line_endings_change_with_ignored_whitespace_is_a_whitespace_only_change()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "text.txt", content: "a\r\nb\r\n");
        var commit = repo.Commit("two", "text.txt", content: "a\nb\n");

        var diff = await DiffAsync(repo, ChangeTarget.ForCommit(commit), "text.txt", ignoreWhitespace: true);

        Assert.Equal(FileDiffKind.WhitespaceOnly, diff.Kind);
    }

    [Fact]
    public async Task A_crlf_file_with_changed_content_keeps_its_lines_clean_and_names_its_endings()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "text.txt", content: "a\r\nb\r\nc\r\n");
        var commit = repo.Commit("two", "text.txt", content: "a\r\nB\r\nc\r\nd\r\n");

        var diff = await DiffAsync(repo, ChangeTarget.ForCommit(commit), "text.txt");

        Assert.Equal(FileDiffKind.Text, diff.Kind);
        Assert.Equal(["a", "b", "B", "c", "d"], diff.Lines);
        Assert.Equal(" -+ +", diff.Kinds);
        Assert.Equal(("CRLF", "CRLF"), (diff.OldEndings, diff.NewEndings));
        Assert.Equal("a\r\nB\r\nc\r\nd\r\n", Rebuild(diff, false));
    }

    [Fact]
    public async Task An_added_and_a_deleted_empty_file_say_so()
    {
        using var repo = new GitTestRepo();
        repo.Commit("zero", "other.txt");
        repo.WriteFile("empty.txt", string.Empty);
        repo.Run("add", "-A");
        var added = repo.CommitStaged("add");
        repo.Run("rm", "-q", "empty.txt");
        var deleted = repo.CommitStaged("delete");

        var addedDiff = await DiffAsync(repo, ChangeTarget.ForCommit(added), "empty.txt");
        var deletedDiff = await DiffAsync(repo, ChangeTarget.ForCommit(deleted), "empty.txt");

        Assert.Equal(FileDiffKind.EmptyAdded, addedDiff.Kind);
        Assert.Equal(FileDiffKind.EmptyDeleted, deletedDiff.Kind);
    }

    [Fact]
    public async Task An_untracked_empty_file_is_an_added_empty_file()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.WriteFile("empty.txt", string.Empty);

        var diff = await DiffAsync(repo, ChangeTarget.Unstaged, "empty.txt");

        Assert.Equal(FileDiffKind.EmptyAdded, diff.Kind);
    }

    [Fact]
    public async Task The_unstaged_and_staged_diffs_of_a_partly_staged_file_each_show_their_own_changes()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "both.txt", content: "1\n2\n3\n");
        repo.WriteFile("both.txt", "1\n2\n3\n4\n");
        repo.Run("add", "both.txt");
        repo.WriteFile("both.txt", "1\n2\n3\n4\n5\n");

        var staged = await DiffAsync(repo, ChangeTarget.Staged, "both.txt");
        var unstaged = await DiffAsync(repo, ChangeTarget.Unstaged, "both.txt");

        Assert.Equal("   +", staged.Kinds);
        Assert.Equal("    +", unstaged.Kinds);
        Assert.Equal("1\n2\n3\n4\n", Rebuild(unstaged, true));
    }

    [Fact]
    public async Task A_file_with_no_changes_for_the_target_is_unchanged()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "a.txt");
        repo.Commit("two", "b.txt");
        repo.WriteFile("noise.log", "x\n");
        repo.WriteFile(".gitignore", "*.log\n");

        var staged = await DiffAsync(repo, ChangeTarget.Staged, "a.txt");
        var ignored = await DiffAsync(repo, ChangeTarget.Unstaged, "noise.log");
        var missing = await DiffAsync(repo, ChangeTarget.Unstaged, "never-existed.txt");

        Assert.Equal(FileDiffKind.Unchanged, staged.Kind);
        Assert.Equal(FileDiffKind.Unchanged, ignored.Kind);
        Assert.Equal(FileDiffKind.Unchanged, missing.Kind);
    }

    [Fact]
    public async Task A_conflicted_file_is_the_working_tree_file_against_head_with_its_markers()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base", "clash.txt", content: "base\n");
        repo.Run("checkout", "-q", "-b", "side");
        repo.Commit("side", "clash.txt", content: "side\n");
        repo.Run("checkout", "-q", "main");
        repo.Commit("main", "clash.txt", content: "main\n");
        Assert.ThrowsAny<InvalidOperationException>(() => repo.Run("merge", "-q", "side"));

        var diff = await DiffAsync(repo, ChangeTarget.Unstaged, "clash.txt");

        Assert.Equal((FileDiffKind.Text, true), (diff.Kind, diff.Conflicted));
        Assert.Contains(diff.Lines, line => line.StartsWith("<<<<<<<", StringComparison.Ordinal));
        Assert.Contains(diff.Lines, line => line.StartsWith(">>>>>>>", StringComparison.Ordinal));
        Assert.Equal("main\n", Rebuild(diff, true));
    }

    [Fact]
    public async Task A_stash_diff_reads_tracked_and_untracked_files_and_a_comparison_reads_its_sides()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one", "tracked.txt", content: "a\n");
        repo.WriteFile("tracked.txt", "a\nb\n");
        repo.WriteFile("fresh.txt", "new\n");
        var stash = repo.Stash("wip", GitTestRepo.At(30), untracked: true);
        var second = repo.Commit("two", "tracked.txt", content: "a\nc\n");

        var tracked = await DiffAsync(repo, ChangeTarget.ForStash(stash), "tracked.txt");
        var fresh = await DiffAsync(repo, ChangeTarget.ForStash(stash), "fresh.txt");
        var compared = await DiffAsync(repo, ChangeTarget.ForCompare(first, second), "tracked.txt");

        Assert.Equal("a\nb\n", Rebuild(tracked, false));
        Assert.Equal((FileDiffKind.Text, true, "new\n"), (fresh.Kind, fresh.Untracked, Rebuild(fresh, false)));
        Assert.Equal("a\nc\n", Rebuild(compared, false));
    }

    [Fact]
    public async Task A_root_commit_file_is_all_added_and_a_path_that_starts_with_a_dash_is_read_as_a_path()
    {
        using var repo = new GitTestRepo();
        repo.WriteFile("-dash.txt", "x\n");
        repo.WriteFile("[a].star", "y\n");
        repo.WriteFile("a.star", "z\n");
        repo.Run("add", "-A");
        var root = repo.CommitStaged("root");

        var dash = await DiffAsync(repo, ChangeTarget.ForCommit(root), "-dash.txt");
        var star = await DiffAsync(repo, ChangeTarget.ForCommit(root), "[a].star");

        Assert.Equal("+", dash.Kinds);
        Assert.Equal("+", star.Kinds);
    }

    [Theory]
    [InlineData("")]
    [InlineData("../outside.txt")]
    [InlineData("a/../../b.txt")]
    [InlineData("/etc/passwd")]
    [InlineData("C:\\Windows\\win.ini")]
    [InlineData("C:/Windows/win.ini")]
    public async Task A_path_that_is_empty_rooted_or_leaves_the_repository_is_refused(string path)
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");

        await Assert.ThrowsAsync<ArgumentException>(() => DiffAsync(repo, ChangeTarget.Unstaged, path));
    }

    [Fact]
    public async Task A_relative_path_is_allowed()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "folder/file.txt", content: "before\n");
        repo.WriteFile("folder/file.txt", "after\n");

        var diff = await DiffAsync(repo, ChangeTarget.Unstaged, "folder/file.txt");

        Assert.Equal("-+", diff.Kinds);
        Assert.Equal("folder/file.txt", diff.Path);
    }
}
