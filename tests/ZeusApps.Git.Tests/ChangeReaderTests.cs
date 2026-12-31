using ZeusApps.Git.Repositories;
using static ZeusApps.Git.Tests.ChangeTestSupport;

namespace ZeusApps.Git.Tests;

public sealed class ChangeReaderTests
{
    [Fact]
    public async Task A_commit_lists_added_modified_and_deleted_files_with_counts_and_totals()
    {
        using var repo = new GitTestRepo();
        repo.WriteFile("keep.txt", "one\ntwo\nthree\n");
        repo.WriteFile("gone.txt", "bye\n");
        repo.Run("add", "-A");
        repo.CommitStaged("base");
        repo.WriteFile("keep.txt", "one\nTWO\nthree\nfour\n");
        File.Delete(Path.Combine(repo.Path, "gone.txt"));
        repo.WriteFile("new.txt", "a\nb\n");
        repo.Run("add", "-A");
        var commit = repo.CommitStaged("change");

        var list = await ListAsync(repo, ChangeTarget.ForCommit(commit));

        Assert.Equal(["gone.txt", "keep.txt", "new.txt"], list.Files.Select(f => f.Path));
        var gone = Single(list, "gone.txt");
        Assert.Equal((ChangeKind.Deleted, 0, 1), (gone.Status, gone.Added!.Value, gone.Removed!.Value));
        Assert.Equal((ChangeKind.Modified, 2, 1), (Single(list, "keep.txt").Status, Single(list, "keep.txt").Added!.Value, Single(list, "keep.txt").Removed!.Value));
        Assert.Equal((ChangeKind.Added, 2, 0), (Single(list, "new.txt").Status, Single(list, "new.txt").Added!.Value, Single(list, "new.txt").Removed!.Value));
        Assert.Equal(4, list.Added);
        Assert.Equal(2, list.Removed);
        Assert.Equal("100644", Single(list, "keep.txt").OldMode);
        Assert.Equal(40, Single(list, "keep.txt").NewBlob.Length);
    }

    [Fact]
    public async Task A_root_commit_lists_everything_as_added()
    {
        using var repo = new GitTestRepo();
        repo.WriteFile("a.txt", "a\n");
        repo.WriteFile("dir/b.txt", "b\n");
        repo.Run("add", "-A");
        var root = repo.CommitStaged("root");

        var list = await ListAsync(repo, ChangeTarget.ForCommit(root));

        Assert.All(list.Files, file => Assert.Equal(ChangeKind.Added, file.Status));
        Assert.Equal(["a.txt", "dir/b.txt"], list.Files.Select(f => f.Path));
    }

    [Fact]
    public async Task A_rename_across_folders_with_edits_is_one_renamed_entry_with_both_paths_and_the_counts_of_the_edit()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "old/place.txt", content: "1\n2\n3\n4\n5\n6\n7\n8\n");
        repo.Run("mv", "old/place.txt", "new-name.txt");
        repo.WriteFile("new-name.txt", "1\n2\n3\n4\n5\n6\n7\nEIGHT\n");
        repo.Run("add", "-A");
        var commit = repo.CommitStaged("move");

        var list = await ListAsync(repo, ChangeTarget.ForCommit(commit));

        var entry = Assert.Single(list.Files);
        Assert.Equal(ChangeKind.Renamed, entry.Status);
        Assert.Equal("new-name.txt", entry.Path);
        Assert.Equal("old/place.txt", entry.OldPath);
        Assert.Equal((1, 1), (entry.Added, entry.Removed));
    }

    [Fact]
    public async Task A_copy_next_to_a_modified_source_is_listed_as_copied()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "source.txt", content: "a\nb\nc\nd\ne\nf\ng\nh\n");
        repo.WriteFile("source.txt", "a\nb\nc\nd\ne\nf\ng\nh\ni\n");
        repo.WriteFile("copy.txt", "a\nb\nc\nd\ne\nf\ng\nh\n");
        repo.Run("add", "-A");
        var commit = repo.CommitStaged("copy");

        var list = await ListAsync(repo, ChangeTarget.ForCommit(commit));

        var entry = Single(list, "copy.txt");
        Assert.Equal(ChangeKind.Copied, entry.Status);
        Assert.Equal("source.txt", entry.OldPath);
        Assert.Equal(ChangeKind.Modified, Single(list, "source.txt").Status);
    }

    [Fact]
    public async Task A_change_of_file_type_is_listed_as_type_changed()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "thing", content: "text\n");
        StageSymbolicLink(repo, "thing", "elsewhere");
        var commit = repo.CommitStaged("link");

        var list = await ListAsync(repo, ChangeTarget.ForCommit(commit));

        var entry = Assert.Single(list.Files);
        Assert.Equal(ChangeKind.TypeChanged, entry.Status);
        Assert.Equal(("100644", "120000"), (entry.OldMode, entry.NewMode));
    }

    [Fact]
    public async Task A_binary_file_has_no_counts_and_is_marked_binary()
    {
        using var repo = new GitTestRepo();
        File.WriteAllBytes(Path.Combine(repo.Path, "image.bin"), [1, 2, 0, 3, 4]);
        repo.Run("add", "-A");
        var commit = repo.CommitStaged("binary");

        var list = await ListAsync(repo, ChangeTarget.ForCommit(commit));

        var entry = Assert.Single(list.Files);
        Assert.True(entry.IsBinary);
        Assert.Null(entry.Added);
        Assert.Null(entry.Removed);
        Assert.Equal((0, 0), (list.Added, list.Removed));
    }

    [Fact]
    public async Task Names_with_spaces_quotes_and_non_ascii_characters_come_back_exactly()
    {
        using var repo = new GitTestRepo();
        var names = new List<string> { "a b.txt", "ü ñ/日本語 'file'.txt", "tab and ünï.txt" };
        if (!OperatingSystem.IsWindows())
        {
            names.Add("double \"quote\".txt");
        }

        foreach (var name in names)
        {
            repo.WriteFile(name, "x\n");
        }

        repo.Run("add", "-A");
        var commit = repo.CommitStaged("names");

        var list = await ListAsync(repo, ChangeTarget.ForCommit(commit));

        Assert.Equal(names.Order(StringComparer.Ordinal), list.Files.Select(f => f.Path));
    }

    [Fact]
    public async Task A_commit_with_no_changes_lists_no_files()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.Run("commit", "-q", "--allow-empty", "-m", "empty");

        var list = await ListAsync(repo, ChangeTarget.ForCommit(Hash(repo, "HEAD")));

        Assert.Empty(list.Files);
        Assert.Equal((0, 0), (list.Added, list.Removed));
    }

    [Fact]
    public async Task A_merge_commit_is_listed_against_its_first_parent()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "base.txt");
        repo.Run("checkout", "-q", "-b", "feature");
        repo.Commit("f1", "feature-1.txt");
        repo.Commit("f2", "feature-2.txt");
        repo.Run("checkout", "-q", "main");
        repo.Commit("m1", "main.txt");
        var merge = repo.Merge("feature", "merge");

        var list = await ListAsync(repo, ChangeTarget.ForCommit(merge));

        Assert.Equal(["feature-1.txt", "feature-2.txt"], list.Files.Select(f => f.Path));
        Assert.All(list.Files, file => Assert.Equal(ChangeKind.Added, file.Status));
    }

    [Fact]
    public async Task A_stash_lists_its_tracked_changes_and_marks_its_untracked_files()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "tracked.txt", content: "a\nb\n");
        repo.WriteFile("tracked.txt", "a\nB\nc\n");
        repo.WriteFile("fresh.txt", "x\ny\nz\n");
        var stash = repo.Stash("wip", GitTestRepo.At(30), untracked: true);

        var list = await ListAsync(repo, ChangeTarget.ForStash(stash));

        Assert.Equal(["fresh.txt", "tracked.txt"], list.Files.Select(f => f.Path));
        Assert.False(Single(list, "tracked.txt").Untracked);
        Assert.Equal((2, 1), (Single(list, "tracked.txt").Added, Single(list, "tracked.txt").Removed));
        var fresh = Single(list, "fresh.txt");
        Assert.True(fresh.Untracked);
        Assert.Equal(ChangeKind.Added, fresh.Status);
        Assert.Equal(3, fresh.Added);
    }

    [Fact]
    public async Task A_stash_without_untracked_files_marks_none()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "tracked.txt");
        repo.WriteFile("tracked.txt", "changed\n");
        var stash = repo.Stash("wip", GitTestRepo.At(30));

        var list = await ListAsync(repo, ChangeTarget.ForStash(stash));

        Assert.All(list.Files, file => Assert.False(file.Untracked));
        Assert.Single(list.Files);
    }

    [Fact]
    public async Task The_unstaged_list_has_modified_and_untracked_files_and_leaves_out_ignored_ones()
    {
        using var repo = new GitTestRepo();
        repo.WriteFile(".gitignore", "*.log\nbuild/\n");
        repo.WriteFile("tracked.txt", "a\n");
        repo.Run("add", "-A");
        repo.CommitStaged("one");
        repo.WriteFile("tracked.txt", "a\nb\n");
        repo.WriteFile("fresh dir/new.txt", "x\ny\n");
        repo.WriteFile("noise.log", "ignored\n");
        repo.WriteFile("build/out.txt", "ignored\n");

        var list = await ListAsync(repo, ChangeTarget.Unstaged);

        Assert.Equal(["fresh dir/new.txt", "tracked.txt"], list.Files.Select(f => f.Path));
        var fresh = Single(list, "fresh dir/new.txt");
        Assert.True(fresh.Untracked);
        Assert.Equal((2, 0), (fresh.Added, fresh.Removed));
        Assert.False(Single(list, "tracked.txt").Untracked);
    }

    [Fact]
    public async Task An_untracked_binary_file_is_marked_binary()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        File.WriteAllBytes(Path.Combine(repo.Path, "blob.bin"), [0, 1, 2]);

        var entry = Assert.Single((await ListAsync(repo, ChangeTarget.Unstaged)).Files);

        Assert.True(entry.IsBinary);
        Assert.Null(entry.Added);
    }

    [Fact]
    public async Task A_file_with_staged_and_unstaged_changes_is_in_both_lists()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "both.txt", content: "1\n2\n3\n");
        repo.WriteFile("both.txt", "1\n2\n3\n4\n");
        repo.Run("add", "both.txt");
        repo.WriteFile("both.txt", "1\n2\n3\n4\n5\n6\n");

        var staged = await ListAsync(repo, ChangeTarget.Staged);
        var unstaged = await ListAsync(repo, ChangeTarget.Unstaged);

        Assert.Equal(1, Single(staged, "both.txt").Added);
        Assert.Equal(2, Single(unstaged, "both.txt").Added);
    }

    [Fact]
    public async Task The_staged_list_before_the_first_commit_is_against_the_empty_tree()
    {
        using var repo = new GitTestRepo();
        repo.WriteFile("first.txt", "a\nb\n");
        repo.Run("add", "first.txt");

        var before = await ListAsync(repo, ChangeTarget.Staged);
        repo.CommitStaged("one");
        repo.WriteFile("first.txt", "a\nb\nc\n");
        repo.Run("add", "first.txt");
        var after = await ListAsync(repo, ChangeTarget.Staged);

        var added = Assert.Single(before.Files);
        Assert.Equal((ChangeKind.Added, 2), (added.Status, added.Added!.Value));
        var modified = Assert.Single(after.Files);
        Assert.Equal((ChangeKind.Modified, 1), (modified.Status, modified.Added!.Value));
    }

    [Fact]
    public async Task The_unstaged_list_of_a_repository_with_no_commit_still_lists_untracked_files()
    {
        using var repo = new GitTestRepo();
        repo.WriteFile("only.txt", "a\n");

        var list = await ListAsync(repo, ChangeTarget.Unstaged);

        Assert.True(Assert.Single(list.Files).Untracked);
    }

    [Fact]
    public async Task A_merge_stopped_with_a_conflict_lists_the_file_as_conflicted_once_and_not_as_staged()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base", "clash.txt", content: "base\n");
        repo.Run("checkout", "-q", "-b", "side");
        repo.Commit("side", "clash.txt", content: "side\n");
        repo.Run("checkout", "-q", "main");
        repo.Commit("main", "clash.txt", content: "main\n");
        Assert.ThrowsAny<InvalidOperationException>(() => repo.Run("merge", "-q", "side"));
        repo.WriteFile("other.txt", "x\n");

        var unstaged = await ListAsync(repo, ChangeTarget.Unstaged);
        var staged = await ListAsync(repo, ChangeTarget.Staged);

        var clash = Single(unstaged, "clash.txt");
        Assert.True(clash.Conflicted);
        Assert.Null(clash.Added);
        Assert.True(Single(unstaged, "other.txt").Untracked);
        Assert.Equal(2, unstaged.Files.Count);
        Assert.Empty(staged.Files);
    }

    [Fact]
    public async Task A_comparison_lists_what_differs_between_the_two_sides_and_reverses_when_swapped()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one", "a.txt");
        repo.Commit("two", "b.txt");
        var last = repo.Commit("three", "a.txt", content: "changed\n");

        var forward = await ListAsync(repo, ChangeTarget.ForCompare(first, last));
        var swapped = await ListAsync(repo, ChangeTarget.ForCompare(last, first));

        Assert.Equal(ChangeKind.Added, Single(forward, "b.txt").Status);
        Assert.Equal(ChangeKind.Deleted, Single(swapped, "b.txt").Status);
        Assert.Equal(2, forward.Files.Count);
    }

    [Fact]
    public async Task Since_split_lists_only_the_changes_of_the_other_side_since_the_common_ancestor()
    {
        using var repo = new GitTestRepo();
        var ancestor = repo.Commit("base", "base.txt");
        repo.Run("checkout", "-q", "-b", "feature");
        var feature = repo.Commit("feature work", "feature.txt");
        repo.Run("checkout", "-q", "main");
        var main = repo.Commit("main work", "main.txt");

        var plain = await ListAsync(repo, ChangeTarget.ForCompare(main, feature));
        var since = await ListAsync(repo, ChangeTarget.ForCompare(main, feature, sinceSplit: true));

        Assert.Equal(["feature.txt", "main.txt"], plain.Files.Select(f => f.Path));
        Assert.False(plain.SinceSplitApplied);
        Assert.Equal(ancestor, plain.CommonAncestor);
        Assert.Equal(["feature.txt"], since.Files.Select(f => f.Path));
        Assert.True(since.SinceSplitApplied);
        Assert.Equal(ancestor, since.CommonAncestor);
    }

    [Fact]
    public async Task Sides_with_no_common_ancestor_say_so_and_fall_back_to_the_plain_comparison()
    {
        using var repo = new GitTestRepo();
        var main = repo.Commit("main", "main.txt");
        repo.Run("checkout", "-q", "--orphan", "unrelated");
        repo.Run("rm", "-q", "-rf", ".");
        var other = repo.Commit("orphan", "orphan.txt");

        var list = await ListAsync(repo, ChangeTarget.ForCompare(main, other, sinceSplit: true));

        Assert.Null(list.CommonAncestor);
        Assert.False(list.SinceSplitApplied);
        Assert.Equal(["main.txt", "orphan.txt"], list.Files.Select(f => f.Path));
    }

    [Theory]
    [InlineData("abc1234")]
    [InlineData("HEAD")]
    [InlineData("--output=evil")]
    [InlineData("main^")]
    [InlineData("0123456789012345678901234567890123456789012345")]
    public async Task Only_full_hashes_are_accepted_for_every_kind_of_target(string text)
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var open = await OpenAsync(repo);
        var full = Hash(repo, "HEAD");

        await Assert.ThrowsAsync<ArgumentException>(() => open.ReadChangesAsync(ChangeTarget.ForCommit(text)));
        await Assert.ThrowsAsync<ArgumentException>(() => open.ReadChangesAsync(ChangeTarget.ForStash(text)));
        await Assert.ThrowsAsync<ArgumentException>(() => open.ReadChangesAsync(ChangeTarget.ForCompare(text, full)));
        await Assert.ThrowsAsync<ArgumentException>(() => open.ReadChangesAsync(ChangeTarget.ForCompare(full, text)));
        await Assert.ThrowsAsync<ArgumentException>(() => open.ReadChangesAsync(ChangeTarget.ForCompareWorking(text)));
        await Assert.ThrowsAsync<ArgumentException>(() => open.ReadFileDiffAsync(ChangeTarget.ForCommit(text), "file.txt"));
    }

    [Fact]
    public async Task A_hash_that_names_no_object_fails_with_gits_message()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var open = await OpenAsync(repo);

        var exception = await Assert.ThrowsAsync<GitException>(() => open.ReadChangesAsync(ChangeTarget.ForCommit(new string('a', 40))));

        Assert.False(string.IsNullOrWhiteSpace(exception.Message));
    }

    [Fact]
    public async Task A_sha256_repository_lists_its_root_commit_against_the_empty_tree()
    {
        using var repo = new GitTestRepo(init: false);
        repo.Run("init", "-q", "-b", "main", "--object-format=sha256");
        repo.Commit("one", "a.txt");

        var list = await ListAsync(repo, ChangeTarget.ForCommit(Hash(repo, "HEAD")));

        Assert.Equal(ChangeKind.Added, Assert.Single(list.Files).Status);
    }

    [Fact]
    public async Task A_file_that_status_lists_as_changed_only_by_its_line_endings_is_listed_explained_and_cleared_by_staging()
    {
        using var repo = new GitTestRepo();
        repo.Run("config", "core.autocrlf", "true");
        repo.WriteFile(".gitattributes", "* text=auto eol=lf\n");
        repo.WriteFile("same.txt", "a\nb\n");
        repo.WriteFile("real.txt", "a\nb\n");
        repo.Run("add", "-A");
        repo.CommitStaged("base");
        File.WriteAllBytes(Path.Combine(repo.Path, "same.txt"), "a\r\nb\r\n"u8.ToArray());
        repo.WriteFile("real.txt", "a\nc\n");
        var open = await OpenAsync(repo);
        var indexBefore = File.ReadAllBytes(Path.Combine(repo.Path, ".git", "index"));

        var counts = await open.ReadStatusAsync();
        var list = await open.ReadChangesAsync(ChangeTarget.Unstaged);
        var diff = await open.ReadFileDiffAsync(ChangeTarget.Unstaged, "same.txt", null);

        Assert.Equal(2, counts.Modified);
        Assert.Equal(["real.txt", "same.txt"], list.Files.Select(f => f.Path));
        var listed = Single(list, "same.txt");
        Assert.Equal((ChangeKind.Modified, 0, 0, false), (listed.Status, listed.Added, listed.Removed, listed.IsBinary));
        Assert.Equal((FileDiffKind.StatusOnly, string.Empty), (diff.Kind, diff.Kinds));
        Assert.Empty((await open.ReadChangesAsync(ChangeTarget.Staged)).Files);
        Assert.Equal(indexBefore, File.ReadAllBytes(Path.Combine(repo.Path, ".git", "index")));

        await open.StageAsync(["same.txt"]);

        var after = await open.ReadChangesAsync(ChangeTarget.Unstaged);
        Assert.Equal(["real.txt"], after.Files.Select(f => f.Path));
        Assert.Equal(1, (await open.ReadStatusAsync()).Modified);
        Assert.Equal(FileDiffKind.Unchanged, (await open.ReadFileDiffAsync(ChangeTarget.Unstaged, "same.txt", null)).Kind);
    }

    [Fact]
    public async Task A_submodule_with_an_untracked_file_inside_is_listed_and_read_as_a_status_only_entry()
    {
        using var repo = new GitTestRepo();
        using var inner = new GitTestRepo();
        inner.Commit("inner", "x.txt");
        repo.Commit("base");
        repo.Run("-c", "protocol.file.allow=always", "submodule", "add", inner.Path.Replace('\\', '/'), "sub");
        repo.CommitStaged("add submodule");
        File.WriteAllText(Path.Combine(repo.Path, "sub", "loose.txt"), "new");
        var open = await OpenAsync(repo);

        var counts = await open.ReadStatusAsync();
        var list = await open.ReadChangesAsync(ChangeTarget.Unstaged);
        var diff = await open.ReadFileDiffAsync(ChangeTarget.Unstaged, "sub", null);

        Assert.Equal(1, counts.Modified);
        Assert.Equal("sub", Assert.Single(list.Files).Path);
        Assert.Equal((FileDiffKind.StatusOnly, "160000"), (diff.Kind, diff.NewMode));
    }
}
