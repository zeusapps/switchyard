using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class StagingFilesTests
{
    private static string Staged(GitTestRepo repo) => repo.Run("diff", "--cached", "--name-status", "--no-renames");

    private static string Unstaged(GitTestRepo repo) => repo.Run("diff", "--name-status", "--no-renames");

    private static string Untracked(GitTestRepo repo) => repo.Run("ls-files", "--others", "--exclude-standard");

    [Fact]
    public async Task Staging_adds_an_untracked_file_and_stages_a_change_and_a_deletion_without_touching_the_working_tree()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "changed.txt", content: "old\n");
        repo.Commit("two", "deleted.txt", content: "bye\n");
        repo.WriteFile("changed.txt", "new\n");
        File.Delete(Path.Combine(repo.Path, "deleted.txt"));
        repo.WriteFile("fresh.txt", "fresh\n");
        var open = await ChangeTestSupport.OpenAsync(repo);

        await open.StageAsync(["changed.txt", "deleted.txt", "fresh.txt"]);

        Assert.Equal("A\tfresh.txt\nD\tdeleted.txt\nM\tchanged.txt".Split('\n').Order().ToArray(), Staged(repo).Split('\n').Order().ToArray());
        Assert.Equal(string.Empty, Unstaged(repo));
        Assert.Equal("new\n", File.ReadAllText(Path.Combine(repo.Path, "changed.txt")));
        Assert.False(File.Exists(Path.Combine(repo.Path, "deleted.txt")));
    }

    [Fact]
    public async Task A_list_longer_than_a_command_line_can_be_staged_unstaged_and_discarded()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "keep.txt", content: "keep\n");
        var paths = Enumerable.Range(0, 600).Select(n => $"source/components/feature/with/a/rather/long/folder/name/File{n:D4}.txt").ToArray();
        Assert.True(paths.Sum(path => path.Length + 1) > 32_767);
        foreach (var path in paths)
        {
            repo.WriteFile(path, "x\n");
        }

        var open = await ChangeTestSupport.OpenAsync(repo);

        await open.StageAsync(paths);
        Assert.Equal(600, Staged(repo).Split('\n', StringSplitOptions.RemoveEmptyEntries).Length);

        await open.UnstageAsync(paths);
        Assert.Equal(string.Empty, Staged(repo));

        await open.DiscardAsync(paths);
        Assert.Equal(string.Empty, Untracked(repo));
    }

    [Fact]
    public async Task A_rename_is_staged_and_unstaged_by_giving_both_paths()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "old.txt", content: "same content that is long enough to be a rename\n");
        File.Move(Path.Combine(repo.Path, "old.txt"), Path.Combine(repo.Path, "new.txt"));
        var open = await ChangeTestSupport.OpenAsync(repo);

        await open.StageAsync(["new.txt", "old.txt"]);
        Assert.Equal("R100\told.txt\tnew.txt", repo.Run("diff", "--cached", "--name-status"));

        await open.UnstageAsync(["new.txt", "old.txt"]);
        Assert.Equal(string.Empty, repo.Run("diff", "--cached", "--name-status"));
        Assert.Equal("new.txt", Untracked(repo));
        Assert.Equal("D\told.txt", Unstaged(repo));
    }

    [Fact]
    public async Task Unstaging_restores_the_index_to_head_and_keeps_the_changes_in_the_working_tree()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "a.txt", content: "old\n");
        repo.WriteFile("a.txt", "new\n");
        repo.Run("add", "--", "a.txt");
        var open = await ChangeTestSupport.OpenAsync(repo);

        await open.UnstageAsync(["a.txt"]);

        Assert.Equal(string.Empty, Staged(repo));
        Assert.Equal("M\ta.txt", Unstaged(repo));
        Assert.Equal("new\n", File.ReadAllText(Path.Combine(repo.Path, "a.txt")));
    }

    [Fact]
    public async Task Before_the_first_commit_unstaging_makes_the_file_untracked_again_with_its_content()
    {
        using var repo = new GitTestRepo();
        repo.WriteFile("a.txt", "content\n");
        var open = await ChangeTestSupport.OpenAsync(repo);
        await open.StageAsync(["a.txt"]);
        Assert.Equal("A\ta.txt", Staged(repo));

        await open.UnstageAsync(["a.txt"]);

        Assert.Equal(string.Empty, Staged(repo));
        Assert.Equal("a.txt", Untracked(repo));
        Assert.Equal("content\n", File.ReadAllText(Path.Combine(repo.Path, "a.txt")));
    }

    [Fact]
    public async Task Names_with_spaces_non_ASCII_characters_and_a_leading_dash_are_taken_literally()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        string[] names = ["my file.txt", "caf\u00e9 \u4e2d.txt", "-n.txt", "--force", "[a].txt"];
        foreach (var name in names)
        {
            repo.WriteFile(name, "x\n");
        }

        var open = await ChangeTestSupport.OpenAsync(repo);
        await open.StageAsync(names);

        var staged = repo.Run("-c", "core.quotepath=false", "diff", "--cached", "--name-only").Split('\n').Order(StringComparer.Ordinal).ToArray();
        Assert.Equal(names.Order(StringComparer.Ordinal).ToArray(), staged);

        await open.UnstageAsync(names);
        Assert.Equal(string.Empty, Staged(repo));
    }

    [Theory]
    [InlineData("../outside.txt")]
    [InlineData("dir/../../outside.txt")]
    [InlineData("/etc/passwd")]
    [InlineData("")]
    public async Task A_path_that_leaves_the_repository_is_refused_before_git_runs(string path)
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var open = await ChangeTestSupport.OpenAsync(repo);

        await Assert.ThrowsAsync<ArgumentException>(() => open.StageAsync([path]));
        await Assert.ThrowsAsync<ArgumentException>(() => open.UnstageAsync([path]));
        await Assert.ThrowsAsync<ArgumentException>(() => open.DiscardAsync([path]));
    }

    [Fact]
    public async Task Discarding_a_tracked_file_restores_it_from_the_index_and_keeps_what_is_staged()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "a.txt", content: "committed\n");
        repo.WriteFile("a.txt", "staged\n");
        repo.Run("add", "--", "a.txt");
        repo.WriteFile("a.txt", "working\n");
        var open = await ChangeTestSupport.OpenAsync(repo);

        await open.DiscardAsync(["a.txt"]);

        Assert.Equal("staged\n", File.ReadAllText(Path.Combine(repo.Path, "a.txt")));
        Assert.Equal("M\ta.txt", Staged(repo));
        Assert.Equal(string.Empty, Unstaged(repo));
    }

    [Fact]
    public async Task Discarding_an_untracked_file_deletes_only_that_file()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.WriteFile("fresh.txt", "x\n");
        repo.WriteFile("other.txt", "y\n");
        var open = await ChangeTestSupport.OpenAsync(repo);

        await open.DiscardAsync(["fresh.txt"]);

        Assert.False(File.Exists(Path.Combine(repo.Path, "fresh.txt")));
        Assert.True(File.Exists(Path.Combine(repo.Path, "other.txt")));
    }

    [Fact]
    public async Task A_folder_is_never_discarded_and_a_refused_path_stops_the_whole_discard()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "dir/tracked.txt", content: "old\n");
        repo.WriteFile("dir/tracked.txt", "changed\n");
        repo.WriteFile("dir/fresh.txt", "x\n");
        repo.WriteFile("other.txt", "y\n");
        var open = await ChangeTestSupport.OpenAsync(repo);

        await Assert.ThrowsAsync<ArgumentException>(() => open.DiscardAsync(["dir"]));
        await Assert.ThrowsAsync<ArgumentException>(() => open.DiscardAsync(["other.txt", "dir"]));

        Assert.Equal("changed\n", File.ReadAllText(Path.Combine(repo.Path, "dir", "tracked.txt")));
        Assert.True(File.Exists(Path.Combine(repo.Path, "dir", "fresh.txt")));
        Assert.True(File.Exists(Path.Combine(repo.Path, "other.txt")));
    }

    [Fact]
    public async Task An_ignored_file_is_refused_and_stays()
    {
        using var repo = new GitTestRepo();
        repo.Commit("ignore", ".gitignore", content: "*.log\n");
        repo.WriteFile("debug.log", "keep me\n");
        var open = await ChangeTestSupport.OpenAsync(repo);

        await Assert.ThrowsAsync<ArgumentException>(() => open.DiscardAsync(["debug.log"]));

        Assert.Equal("keep me\n", File.ReadAllText(Path.Combine(repo.Path, "debug.log")));
    }

    [Fact]
    public async Task An_untracked_symbolic_link_is_removed_and_its_target_is_left_alone()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var outside = repo.Sibling("outside.txt");
        File.WriteAllText(outside, "outside content\n");
        var link = Path.Combine(repo.Path, "link.txt");
        try
        {
            File.CreateSymbolicLink(link, outside);
        }
        catch (Exception e) when (e is UnauthorizedAccessException or IOException)
        {
            // Making a file link needs a right that an ordinary Windows account may lack.
            return;
        }

        var open = await ChangeTestSupport.OpenAsync(repo);
        await open.DiscardAsync(["link.txt"]);

        Assert.Null(new FileInfo(link).LinkTarget);
        Assert.False(File.Exists(link));
        Assert.Equal("outside content\n", File.ReadAllText(outside));
    }

    [Fact]
    public async Task A_path_below_a_link_to_another_folder_is_not_deleted()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var outside = repo.Sibling("outside-folder");
        Directory.CreateDirectory(outside);
        File.WriteAllText(Path.Combine(outside, "inner.txt"), "outside content\n");
        var link = Path.Combine(repo.Path, "linked");
        try
        {
            Directory.CreateSymbolicLink(link, outside);
        }
        catch (Exception e) when (e is UnauthorizedAccessException or IOException)
        {
            return;
        }

        var open = await ChangeTestSupport.OpenAsync(repo);
        await Assert.ThrowsAnyAsync<Exception>(() => open.DiscardAsync(["linked/inner.txt"]));

        Assert.Equal("outside content\n", File.ReadAllText(Path.Combine(outside, "inner.txt")));
    }

    [Fact]
    public async Task A_stage_while_another_program_holds_the_index_lock_fails_with_git_s_message_and_changes_nothing()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.WriteFile("fresh.txt", "x\n");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var lockFile = Path.Combine(repo.Path, ".git", "index.lock");
        File.WriteAllText(lockFile, string.Empty);

        var failure = await Assert.ThrowsAsync<GitException>(() => open.StageAsync(["fresh.txt"]));

        Assert.Contains("index.lock", failure.Message);
        File.Delete(lockFile);
        Assert.Equal(string.Empty, Staged(repo));
        Assert.Equal("fresh.txt", Untracked(repo));
        await open.StageAsync(["fresh.txt"]);
        Assert.Equal("A\tfresh.txt", Staged(repo));
    }

    [Fact]
    public async Task Discarding_every_path_of_the_unstaged_list_in_one_request_keeps_staged_parts_deletes_untracked_files_and_leaves_conflicts_alone()
    {
        using var repo = IntegrationTestSupport.Conflicting();
        repo.Commit("keep", "tracked.txt", content: "committed\n");
        repo.Commit("keep", "staged.txt", content: "committed\n");
        Assert.Throws<InvalidOperationException>(() => repo.Run("merge", "feature"));
        repo.WriteFile("tracked.txt", "edited\n");
        repo.WriteFile("staged.txt", "staged part\n");
        repo.Run("add", "--", "staged.txt");
        repo.WriteFile("staged.txt", "staged part\nunstaged part\n");
        repo.WriteFile("fresh.txt", "new\n");
        var conflictedBefore = File.ReadAllText(Path.Combine(repo.Path, "f.txt"));
        var open = await ChangeTestSupport.OpenAsync(repo);

        var list = await open.ReadChangesAsync(ChangeTarget.Unstaged);
        var paths = list.Files.Where(file => !file.Conflicted).Select(file => file.Path).ToArray();
        await open.DiscardAsync(paths);

        Assert.Contains(list.Files, file => file.Conflicted && file.Path == "f.txt");
        Assert.Equal(["fresh.txt", "staged.txt", "tracked.txt"], paths.Order().ToArray());
        Assert.Equal("committed\n", File.ReadAllText(Path.Combine(repo.Path, "tracked.txt")));
        Assert.Equal("staged part\n", File.ReadAllText(Path.Combine(repo.Path, "staged.txt")));
        Assert.False(File.Exists(Path.Combine(repo.Path, "fresh.txt")));
        Assert.Equal(conflictedBefore, File.ReadAllText(Path.Combine(repo.Path, "f.txt")));
        Assert.Contains("M\tstaged.txt", Staged(repo));
        var after = await open.ReadChangesAsync(ChangeTarget.Unstaged);
        Assert.Equal(["f.txt"], after.Files.Select(file => file.Path).ToArray());
    }
}
