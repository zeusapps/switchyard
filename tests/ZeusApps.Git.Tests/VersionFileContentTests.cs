using System.Text;
using ZeusApps.Git.Repositories;
using static ZeusApps.Git.Tests.ChangeTestSupport;

namespace ZeusApps.Git.Tests;

/// <summary>Decision 3 of browsing unchanged files: the content of one file of a version, read without a diff.</summary>
public sealed class VersionFileContentTests
{
    private static readonly byte[] Png = Convert.FromBase64String("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/r9sAAAAASUVORK5CYII=");

    private static async Task<FileDiff> ReadAsync(GitTestRepo repo, ChangeTarget target, string path, bool force = false) =>
        await (await OpenAsync(repo)).ReadVersionFileAsync(target, path, force);

    [Fact]
    public async Task A_text_file_is_read_from_a_commit_the_index_and_the_working_folder_each_as_it_is_there()
    {
        using var repo = new GitTestRepo();
        var commit = repo.Commit("one", "dir/a.txt", content: "commit 1\ncommit 2\n");
        repo.WriteFile("dir/a.txt", "index\n");
        repo.Run("add", "--", "dir/a.txt");
        repo.WriteFile("dir/a.txt", "working\nfolder\nfile\n");

        var inCommit = await ReadAsync(repo, ChangeTarget.ForCommit(commit), "dir/a.txt");
        var inIndex = await ReadAsync(repo, ChangeTarget.Staged, "dir/a.txt");
        var inFolder = await ReadAsync(repo, ChangeTarget.Unstaged, "dir/a.txt");

        Assert.Equal((FileDiffKind.Text, ChangeKind.Unchanged, "  ", "100644"), (inCommit.Kind, inCommit.Status, inCommit.Kinds, inCommit.NewMode));
        Assert.Equal(["commit 1", "commit 2"], inCommit.Lines);
        Assert.Equal(["index"], inIndex.Lines);
        Assert.Equal(["working", "folder", "file"], inFolder.Lines);
        Assert.Equal((18L, 18L, "LF"), (inCommit.OldSize, inCommit.NewSize, inCommit.NewEndings));
        Assert.All(new[] { inCommit, inIndex, inFolder }, diff => Assert.Equal(new string(' ', diff.Lines.Count), diff.Kinds));
        Assert.False(inCommit.Untracked);
    }

    [Fact]
    public async Task A_file_of_an_old_commit_is_read_as_that_commit_had_it()
    {
        using var repo = new GitTestRepo();
        var old = repo.Commit("one", "doc.md", content: "# Old\n");
        repo.Commit("two", "doc.md", content: "# New\n");

        Assert.Equal(["# Old"], (await ReadAsync(repo, ChangeTarget.ForCommit(old), "doc.md")).Lines);
    }

    [Fact]
    public async Task A_file_of_a_stash_comes_from_the_stash_or_from_its_untracked_files()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base", "tracked.txt", content: "one\n");
        repo.WriteFile("tracked.txt", "two\n");
        repo.WriteFile("fresh.txt", "fresh\n");
        var stash = repo.Stash("work", GitTestRepo.At(30), untracked: true);

        var tracked = await ReadAsync(repo, ChangeTarget.ForStash(stash), "tracked.txt");
        var fresh = await ReadAsync(repo, ChangeTarget.ForStash(stash), "fresh.txt");

        Assert.Equal(["two"], tracked.Lines);
        Assert.Equal(["fresh"], fresh.Lines);
    }

    [Fact]
    public async Task An_untracked_file_is_read_from_the_working_folder_and_marked_as_untracked()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.WriteFile("new.txt", "hello\n");

        var diff = await ReadAsync(repo, ChangeTarget.Unstaged, "new.txt");

        Assert.Equal((FileDiffKind.Text, true), (diff.Kind, diff.Untracked));
        Assert.Equal(["hello"], diff.Lines);
    }

    [Fact]
    public async Task Line_endings_a_missing_final_newline_and_an_empty_file_are_reported_as_for_a_diff()
    {
        using var repo = new GitTestRepo();
        File.WriteAllBytes(Path.Combine(repo.Path, "crlf.txt"), Encoding.UTF8.GetBytes("a\r\nb\r\n"));
        File.WriteAllBytes(Path.Combine(repo.Path, "mixed.txt"), Encoding.UTF8.GetBytes("a\r\nb\nc"));
        File.WriteAllBytes(Path.Combine(repo.Path, "empty.txt"), []);
        repo.Run("add", "--", ".");
        var commit = repo.CommitStaged("files");
        var target = ChangeTarget.ForCommit(commit);

        var crlf = await ReadAsync(repo, target, "crlf.txt");
        var mixed = await ReadAsync(repo, target, "mixed.txt");
        var empty = await ReadAsync(repo, target, "empty.txt");

        Assert.Equal(["a", "b"], crlf.Lines);
        Assert.Equal(("CRLF", false), (crlf.NewEndings, crlf.NewNoFinalNewline));
        Assert.Equal(["a", "b", "c"], mixed.Lines);
        Assert.Equal(("Mixed", true), (mixed.NewEndings, mixed.NewNoFinalNewline));
        Assert.Equal((FileDiffKind.Text, 0, 0L, null), (empty.Kind, empty.Lines.Count, empty.NewSize, empty.NewEndings));
    }

    [Fact]
    public async Task A_binary_file_has_no_lines_and_an_image_has_its_preview()
    {
        using var repo = new GitTestRepo();
        File.WriteAllBytes(Path.Combine(repo.Path, "data.bin"), [1, 2, 0, 3]);
        File.WriteAllBytes(Path.Combine(repo.Path, "picture.png"), Png);
        repo.Run("add", "--", ".");
        var commit = repo.CommitStaged("binary");
        var target = ChangeTarget.ForCommit(commit);

        var data = await ReadAsync(repo, target, "data.bin");
        var picture = await ReadAsync(repo, target, "picture.png");
        var working = await ReadAsync(repo, ChangeTarget.Unstaged, "picture.png");

        Assert.Equal((FileDiffKind.Binary, 4L, 0), (data.Kind, data.NewSize, data.Lines.Count));
        Assert.Null(data.NewImage);
        Assert.Equal("image/png", picture.NewImage!.MediaType);
        Assert.Equal(Png, picture.NewImage.Data);
        Assert.Equal(FileDiffKind.Binary, picture.Kind);
        Assert.Equal(Png, working.NewImage!.Data);
    }

    [Theory]
    [InlineData(ChangeTargetKind.Commit)]
    [InlineData(ChangeTargetKind.Unstaged)]
    public async Task A_file_over_the_size_limit_is_not_read_unless_forced_and_a_big_binary_file_is_binary_not_too_large(ChangeTargetKind kind)
    {
        using var repo = new GitTestRepo();
        var line = new string('a', 1023) + "\n";
        var text = string.Concat(Enumerable.Repeat(line, (int)(FileDiffReader.SizeLimit / line.Length) + 1));
        File.WriteAllText(Path.Combine(repo.Path, "big.txt"), text);
        var bytes = new byte[FileDiffReader.SizeLimit + 1];
        File.WriteAllBytes(Path.Combine(repo.Path, "big.bin"), bytes);
        repo.Run("add", "--", ".");
        var commit = repo.CommitStaged("big");
        var target = kind == ChangeTargetKind.Commit ? ChangeTarget.ForCommit(commit) : ChangeTarget.Unstaged;

        var refused = await ReadAsync(repo, target, "big.txt");
        var forced = await ReadAsync(repo, target, "big.txt", force: true);
        var binary = await ReadAsync(repo, target, "big.bin");

        Assert.Equal((FileDiffKind.TooLarge, text.Length, 0), (refused.Kind, (int)refused.NewSize!, refused.Lines.Count));
        Assert.Equal((FileDiffKind.Text, text.Length / line.Length), (forced.Kind, forced.Lines.Count));
        Assert.Equal(FileDiffKind.Binary, binary.Kind);
    }

    [Fact]
    public async Task A_tracked_link_gives_its_target_and_a_gitlink_gives_its_commit()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        StageSymbolicLink(repo, "link", "../outside/target.txt");
        var gitlink = new string('3', 40);
        repo.Run("update-index", "--add", "--cacheinfo", $"160000,{gitlink},sub");
        var commit = repo.CommitStaged("links");

        var link = await ReadAsync(repo, ChangeTarget.ForCommit(commit), "link");
        var sub = await ReadAsync(repo, ChangeTarget.ForCommit(commit), "sub");

        Assert.Equal((FileDiffKind.SymbolicLink, "../outside/target.txt", "120000"), (link.Kind, link.NewTarget, link.NewMode));
        Assert.Equal((FileDiffKind.Submodule, gitlink), (sub.Kind, sub.NewTarget));
    }

    [Fact]
    public async Task A_link_checked_out_as_a_plain_file_shows_the_text_it_holds()
    {
        using var repo = new GitTestRepo();
        repo.Run("config", "core.symlinks", "false");
        repo.Commit("one");
        StageSymbolicLink(repo, "link", "target.txt");
        repo.CommitStaged("link");
        repo.Run("checkout", "-q", "--", "link");

        var diff = await ReadAsync(repo, ChangeTarget.Unstaged, "link");

        Assert.Equal((FileDiffKind.SymbolicLink, "target.txt"), (diff.Kind, diff.NewTarget));
    }

    [Fact]
    public async Task A_link_on_the_disk_that_points_outside_the_repository_shows_its_target_and_is_not_followed()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var outside = repo.Sibling("outside.txt");
        File.WriteAllText(outside, "secret outside content\n");
        var link = Path.Combine(repo.Path, "outside-link.txt");
        try
        {
            File.CreateSymbolicLink(link, outside);
        }
        catch (Exception e) when (e is UnauthorizedAccessException or IOException)
        {
            // Making a file link needs a right that an ordinary Windows account may lack; the plain-file case above covers it.
            return;
        }

        var diff = await ReadAsync(repo, ChangeTarget.Unstaged, "outside-link.txt");

        Assert.Equal(FileDiffKind.SymbolicLink, diff.Kind);
        Assert.Equal(outside, diff.NewTarget);
        Assert.Empty(diff.Lines);
    }

    [Fact]
    public async Task A_working_folder_path_that_git_does_not_list_is_not_read()
    {
        using var repo = new GitTestRepo();
        repo.Commit("ignore", ".gitignore", content: "ignored.txt\nbuild/\n");
        repo.WriteFile("ignored.txt", "hidden\n");
        repo.WriteFile("build/out.txt", "hidden\n");

        foreach (var path in new[] { "ignored.txt", "build/out.txt", "missing.txt", "build", ".git/HEAD" })
        {
            await Assert.ThrowsAsync<VersionFileNotFoundException>(async () => await ReadAsync(repo, ChangeTarget.Unstaged, path));
        }
    }

    [Fact]
    public async Task A_tracked_file_that_is_gone_from_the_working_folder_and_one_missing_in_a_commit_are_not_found()
    {
        using var repo = new GitTestRepo();
        var commit = repo.Commit("one", "a.txt");
        File.Delete(Path.Combine(repo.Path, "a.txt"));

        await Assert.ThrowsAsync<VersionFileNotFoundException>(async () => await ReadAsync(repo, ChangeTarget.Unstaged, "a.txt"));
        await Assert.ThrowsAsync<VersionFileNotFoundException>(async () => await ReadAsync(repo, ChangeTarget.ForCommit(commit), "b.txt"));
        await Assert.ThrowsAsync<VersionFileNotFoundException>(async () => await ReadAsync(repo, ChangeTarget.Staged, "b.txt"));
    }

    [Fact]
    public async Task A_path_below_a_link_to_a_folder_outside_the_repository_is_never_read()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var outside = repo.Sibling("outside");
        Directory.CreateDirectory(outside);
        File.WriteAllText(Path.Combine(outside, "secret.txt"), "secret\n");
        var link = Path.Combine(repo.Path, "linked");
        if (OperatingSystem.IsWindows())
        {
            repo.RunProgram("cmd", "/c", "mklink", "/J", link, outside);
        }
        else
        {
            Directory.CreateSymbolicLink(link, outside);
        }

        try
        {
            await Assert.ThrowsAsync<VersionFileNotFoundException>(async () => await ReadAsync(repo, ChangeTarget.Unstaged, "linked/secret.txt"));
        }
        finally
        {
            // Removes only the link, never what it points to.
            Directory.Delete(link, recursive: false);
        }
    }

    [Fact]
    public async Task A_tracked_file_below_a_folder_that_was_replaced_by_a_link_is_never_read()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "src/a.txt", content: "tracked\n");
        var outside = repo.Sibling("outside-replaced");
        Directory.CreateDirectory(outside);
        File.WriteAllText(Path.Combine(outside, "a.txt"), "secret\n");
        var folder = Path.Combine(repo.Path, "src");
        Directory.Delete(folder, recursive: true);
        if (OperatingSystem.IsWindows())
        {
            repo.RunProgram("cmd", "/c", "mklink", "/J", folder, outside);
        }
        else
        {
            Directory.CreateSymbolicLink(folder, outside);
        }

        try
        {
            await Assert.ThrowsAsync<VersionFileNotFoundException>(async () => await ReadAsync(repo, ChangeTarget.Unstaged, "src/a.txt"));
        }
        finally
        {
            Directory.Delete(folder, recursive: false);
        }
    }

    [Fact]
    public async Task A_repository_inside_the_working_folder_opens_as_a_submodule()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var inner = Path.Combine(repo.Path, "nested");
        Directory.CreateDirectory(inner);
        repo.RunIn(inner, "init", "-q");

        var diff = await ReadAsync(repo, ChangeTarget.Unstaged, "nested");

        Assert.Equal(FileDiffKind.Submodule, diff.Kind);
    }

    [Theory]
    [InlineData("")]
    [InlineData("..")]
    [InlineData("../outside.txt")]
    [InlineData("dir/../../outside.txt")]
    [InlineData("/etc/passwd")]
    [InlineData("C:\\Windows\\win.ini")]
    public async Task A_path_that_is_empty_rooted_or_leaves_the_repository_is_refused(string path)
    {
        using var repo = new GitTestRepo();
        var commit = repo.Commit("one");

        await Assert.ThrowsAsync<ArgumentException>(async () => await ReadAsync(repo, ChangeTarget.ForCommit(commit), path));
        await Assert.ThrowsAsync<ArgumentException>(async () => await ReadAsync(repo, ChangeTarget.Unstaged, path));
    }
}
