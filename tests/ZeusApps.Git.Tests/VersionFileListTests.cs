using ZeusApps.Git.Repositories;
using static ZeusApps.Git.Tests.ChangeTestSupport;

namespace ZeusApps.Git.Tests;

/// <summary>Decisions 1 and 2 of browsing unchanged files: the version each target shows and the one-level folder listing.</summary>
public sealed class VersionFileListTests
{
    private static async Task<string[]> NamesAsync(GitTestRepo repo, ChangeTarget target, string? folder = null)
    {
        var entries = await (await OpenAsync(repo)).ListFolderAsync(target, folder);
        return [.. entries.Select(entry => entry.Name + (entry.Type == FolderEntryType.Folder ? "/" : string.Empty))];
    }

    [Fact]
    public async Task A_commit_lists_one_level_with_folders_first_and_the_next_level_on_request()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "b.txt");
        repo.Commit("two", "src/app/main.ts");
        repo.Commit("three", "src/lib.ts");
        var commit = repo.Commit("four", "a.txt");
        var target = ChangeTarget.ForCommit(commit);

        Assert.Equal(["src/", "a.txt", "b.txt"], await NamesAsync(repo, target));
        Assert.Equal(["app/", "lib.ts"], await NamesAsync(repo, target, "src"));
        var entries = await (await OpenAsync(repo)).ListFolderAsync(target, "src/app/");
        Assert.Equal(new FolderEntry("main.ts", "src/app/main.ts", FolderEntryType.File), Assert.Single(entries));
    }

    [Fact]
    public async Task An_old_commit_lists_a_file_that_the_working_folder_no_longer_has()
    {
        using var repo = new GitTestRepo();
        repo.Commit("keep", "keep.txt");
        var old = repo.Commit("gone", "gone.txt");
        repo.Run("rm", "-q", "--", "gone.txt");
        repo.CommitStaged("remove");

        Assert.Equal(["gone.txt", "keep.txt"], await NamesAsync(repo, ChangeTarget.ForCommit(old)));
        Assert.Equal(["keep.txt"], await NamesAsync(repo, ChangeTarget.Unstaged));
    }

    [Fact]
    public async Task A_merge_commit_lists_the_merge_commit_with_the_files_of_both_sides()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base", "base.txt");
        repo.Run("switch", "-q", "-c", "side");
        repo.Commit("side", "side.txt");
        repo.Run("switch", "-q", "main");
        repo.Commit("main", "main.txt");
        var merge = repo.Merge("side", "merge");

        Assert.Equal(["base.txt", "main.txt", "side.txt"], await NamesAsync(repo, ChangeTarget.ForCommit(merge)));
    }

    [Fact]
    public async Task A_stash_lists_the_files_it_saved_and_its_untracked_files()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base", "tracked.txt", content: "one\n");
        repo.Commit("base 2", "dir/kept.txt");
        repo.WriteFile("tracked.txt", "two\n");
        repo.WriteFile("dir/new.txt", "new\n");
        repo.WriteFile("fresh.txt", "fresh\n");
        var stash = repo.Stash("work", GitTestRepo.At(30), untracked: true);

        Assert.Equal(["dir/", "fresh.txt", "tracked.txt"], await NamesAsync(repo, ChangeTarget.ForStash(stash)));
        Assert.Equal(["kept.txt", "new.txt"], await NamesAsync(repo, ChangeTarget.ForStash(stash), "dir"));
    }

    [Fact]
    public async Task A_comparison_lists_its_second_side()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one", "only-first.txt");
        repo.Run("rm", "-q", "--", "only-first.txt");
        repo.WriteFile("second.txt", "x\n");
        repo.Run("add", "--", "second.txt");
        var second = repo.CommitStaged("two");

        Assert.Equal(["second.txt"], await NamesAsync(repo, ChangeTarget.ForCompare(first, second)));
        Assert.Equal(["only-first.txt"], await NamesAsync(repo, ChangeTarget.ForCompare(second, first)));
    }

    [Fact]
    public async Task The_index_lists_staged_files_and_ignores_the_working_folder()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "dir/a.txt");
        repo.WriteFile("dir/staged.txt", "s\n");
        repo.Run("add", "--", "dir/staged.txt");
        repo.WriteFile("dir/untracked.txt", "u\n");

        Assert.Equal(["dir/"], await NamesAsync(repo, ChangeTarget.Staged));
        Assert.Equal(["a.txt", "staged.txt"], await NamesAsync(repo, ChangeTarget.Staged, "dir"));
    }

    [Fact]
    public async Task The_working_folder_lists_tracked_and_untracked_files_but_not_ignored_ones_or_the_git_folder()
    {
        using var repo = new GitTestRepo();
        repo.Commit("ignore", ".gitignore", content: "build/\n*.log\n");
        repo.Commit("tracked", "src/tracked.txt");
        repo.WriteFile("src/untracked.txt", "u\n");
        repo.WriteFile("src/debug.log", "log\n");
        repo.WriteFile("build/out.bin", "b\n");
        repo.WriteFile("loose.txt", "l\n");

        Assert.Equal(["src/", ".gitignore", "loose.txt"], await NamesAsync(repo, ChangeTarget.Unstaged));
        Assert.Equal(["tracked.txt", "untracked.txt"], await NamesAsync(repo, ChangeTarget.Unstaged, "src"));
    }

    [Fact]
    public async Task A_repository_inside_the_working_folder_is_a_submodule_entry_and_a_tracked_link_and_gitlink_have_their_types()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        StageSymbolicLink(repo, "link", "file.txt");
        repo.Run("update-index", "--add", "--cacheinfo", $"160000,{new string('1', 40)},sub");
        var commit = repo.CommitStaged("links");
        var inner = Path.Combine(repo.Path, "nested");
        Directory.CreateDirectory(inner);
        repo.RunIn(inner, "init", "-q");

        var inCommit = await (await OpenAsync(repo)).ListFolderAsync(ChangeTarget.ForCommit(commit), null);
        var inFolder = await (await OpenAsync(repo)).ListFolderAsync(ChangeTarget.Unstaged, null);

        Assert.Equal(FolderEntryType.SymbolicLink, inCommit.Single(entry => entry.Name == "link").Type);
        Assert.Equal(FolderEntryType.Submodule, inCommit.Single(entry => entry.Name == "sub").Type);
        Assert.Equal(FolderEntryType.Submodule, inFolder.Single(entry => entry.Name == "nested").Type);
    }

    [Fact]
    public async Task A_link_to_a_folder_outside_the_repository_is_one_entry_and_nothing_below_it_is_listed()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "src/tracked.txt");
        var outside = repo.Sibling("outside-list");
        Directory.CreateDirectory(Path.Combine(outside, "inner"));
        File.WriteAllText(Path.Combine(outside, "secret.txt"), "secret\n");
        File.WriteAllText(Path.Combine(outside, "inner", "deep.txt"), "deep\n");
        var link = Path.Combine(repo.Path, "linked");
        var nested = Path.Combine(repo.Path, "src", "nestedlink");
        CreateFolderLink(repo, link, outside);
        CreateFolderLink(repo, nested, outside);

        try
        {
            var root = await (await OpenAsync(repo)).ListFolderAsync(ChangeTarget.Unstaged, null);
            var inSrc = await NamesAsync(repo, ChangeTarget.Unstaged, "src");

            Assert.DoesNotContain(root, entry => entry.Type == FolderEntryType.Folder && entry.Name == "linked");
            Assert.Equal(["src/"], [.. root.Where(entry => entry.Type == FolderEntryType.Folder).Select(entry => entry.Name + "/")]);
            Assert.Contains("nestedlink", inSrc);
            Assert.DoesNotContain("nestedlink/", inSrc);
            Assert.Empty(await NamesAsync(repo, ChangeTarget.Unstaged, "linked"));
            Assert.Empty(await NamesAsync(repo, ChangeTarget.Unstaged, "linked/inner"));
            Assert.Empty(await NamesAsync(repo, ChangeTarget.Unstaged, "src/nestedlink"));

            // Git for Windows lists only the files below a junction; the entry still opens as a link that shows its target.
            var open = await OpenAsync(repo);
            foreach (var path in new[] { "linked", "src/nestedlink" })
            {
                var diff = await open.ReadVersionFileAsync(ChangeTarget.Unstaged, path, false);
                Assert.Equal(FileDiffKind.SymbolicLink, diff.Kind);
                Assert.False(string.IsNullOrEmpty(diff.NewTarget));
                Assert.DoesNotContain("secret", diff.NewTarget);
            }
        }
        finally
        {
            // Removes only the links, never what they point to.
            Directory.Delete(link, recursive: false);
            Directory.Delete(nested, recursive: false);
        }
    }

    private static void CreateFolderLink(GitTestRepo repo, string link, string target)
    {
        if (OperatingSystem.IsWindows())
        {
            repo.RunProgram("cmd", "/c", "mklink", "/J", link, target);
        }
        else
        {
            Directory.CreateSymbolicLink(link, target);
        }
    }

    [Theory]
    [InlineData(ChangeTargetKind.Commit)]
    [InlineData(ChangeTargetKind.Staged)]
    [InlineData(ChangeTargetKind.Unstaged)]
    public async Task Names_with_spaces_non_ASCII_characters_and_a_leading_dash_are_listed_as_they_are(ChangeTargetKind kind)
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "my folder/Zażółć gęślą.txt");
        repo.Commit("two", "-dash/--help.txt");
        var commit = repo.Commit("three", "über/ç é.md");
        var target = kind switch
        {
            ChangeTargetKind.Commit => ChangeTarget.ForCommit(commit),
            ChangeTargetKind.Staged => ChangeTarget.Staged,
            _ => ChangeTarget.Unstaged,
        };

        Assert.Equal(["-dash/", "my folder/", "über/"], await NamesAsync(repo, target));
        Assert.Equal(["Zażółć gęślą.txt"], await NamesAsync(repo, target, "my folder"));
        Assert.Equal(["--help.txt"], await NamesAsync(repo, target, "-dash"));
        Assert.Equal(["ç é.md"], await NamesAsync(repo, target, "über"));
    }

    [Theory]
    [InlineData("..")]
    [InlineData("a/../b")]
    [InlineData("../outside")]
    [InlineData("/absolute")]
    [InlineData("C:\\Windows")]
    [InlineData("a\\..\\b")]
    public async Task A_folder_that_is_rooted_or_leaves_the_repository_is_refused(string folder)
    {
        using var repo = new GitTestRepo();
        var commit = repo.Commit("one");

        await Assert.ThrowsAsync<ArgumentException>(async () => await NamesAsync(repo, ChangeTarget.ForCommit(commit), folder));
    }

    [Fact]
    public async Task A_missing_commit_fails_with_gits_message_and_a_short_hash_is_refused()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");

        var missing = await Assert.ThrowsAsync<GitException>(async () => await NamesAsync(repo, ChangeTarget.ForCommit(new string('a', 40))));
        await Assert.ThrowsAsync<ArgumentException>(async () => await NamesAsync(repo, ChangeTarget.ForCommit("abc")));

        Assert.False(string.IsNullOrWhiteSpace(missing.Message));
    }
}
