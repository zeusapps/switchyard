using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>
/// A committed file whose place, or the place of one of its folders, something else has taken: git would clear it, also through a
/// junction, so the whole discard is refused. What a restore only replaces stays possible.
/// </summary>
public sealed class DiscardTakenPlaceTests
{
    private static Task<OpenRepository> OpenAsync(RemovalRepo repo) => ChangeTestSupport.OpenAsync(repo.Git);

    private static string Full(RemovalRepo repo, string path) => Path.Combine([repo.Main, .. path.Split('/')]);

    /// <summary>Commits a symbolic link as git keeps it, without one on the disk.</summary>
    private static void CommitLink(RemovalRepo repo, params string[] paths)
    {
        var blob = repo.Git.Run("hash-object", "-w", "--", "src/code.txt").Trim();
        foreach (var path in paths)
        {
            repo.Git.Run("update-index", "--add", "--cacheinfo", $"120000,{blob},{path}");
        }

        repo.Git.CommitStaged("links");
    }

    /// <summary>
    /// Outside Windows the helper's junction is a symbolic link, which git replaces itself: the discard works, the committed content
    /// is back at the path (as a link for a committed link), and nothing is written or deleted in the folder it pointed at.
    /// </summary>
    private static async Task ReplacesTheLinkAsync(
        RemovalRepo repo, OpenRepository open, string path, string content, IReadOnlyList<string> before, params string[] paths)
    {
        await open.DiscardAsync(paths);

        var restored = new FileInfo(Full(repo, path));
        Assert.Equal(content, restored.LinkTarget ?? File.ReadAllText(restored.FullName));
        Assert.Equal(before, RemovalRepo.Snapshot(repo.Shared));
    }

    [Theory]
    [InlineData("docs", false)]
    [InlineData("area/docs", false)]
    [InlineData("docs", true)]
    [InlineData("area/docs", true)]
    public async Task A_junction_where_a_committed_file_or_link_was_is_not_cleared(string path, bool link)
    {
        using var repo = new RemovalRepo();
        if (link)
        {
            CommitLink(repo, path);
        }
        else
        {
            repo.Git.WriteFile(path, "committed\n");
            repo.Git.Run("add", "-A");
            repo.Git.CommitStaged("file");
            File.Delete(Full(repo, path));
        }

        repo.Junction(Full(repo, path), repo.Shared);
        repo.Git.WriteFile("loose.txt", "loose\n");
        var before = RemovalRepo.Snapshot(repo.Shared);
        var open = await OpenAsync(repo);
        if (!OperatingSystem.IsWindows())
        {
            // A committed link's content is its target: the blob that CommitLink used.
            await ReplacesTheLinkAsync(repo, open, path, link ? "code\n" : "committed\n", before, "loose.txt", path);
            Assert.False(File.Exists(Full(repo, "loose.txt")));
            return;
        }

        foreach (var paths in new string[][] { [path], ["loose.txt", path] })
        {
            var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => open.DiscardAsync(paths));

            Assert.Equal($"'{path}' cannot be restored: a folder is in the way. Move it away first. Nothing was discarded.", refused.Message);
        }

        var lines = await Assert.ThrowsAsync<WriteRefusedException>(() => open.ApplyLinesAsync(LineAction.Discard, path, null, "any", [0]));
        Assert.Contains("in the way", lines.Message);
        Assert.Equal(before, RemovalRepo.Snapshot(repo.Shared));
        Assert.True(File.Exists(Full(repo, "loose.txt")));
        Assert.True(File.Exists(Path.Combine(Full(repo, path), "plan.md")));
    }

    [Fact]
    public async Task An_ignored_junction_where_a_committed_file_was_stops_discard_all()
    {
        using var repo = new RemovalRepo();
        repo.Git.WriteFile("docs", "committed\n");
        repo.Git.Run("add", "-A");
        repo.Git.CommitStaged("file");
        repo.Git.WriteFile(".gitignore", "docs\ndocs/\n");
        File.Delete(Full(repo, "docs"));
        repo.Junction(Full(repo, "docs"), repo.Shared);
        var before = RemovalRepo.Snapshot(repo.Shared);
        var open = await OpenAsync(repo);
        var changed = (await open.ReadChangesAsync(ChangeTarget.Unstaged)).Files.Select(file => file.Path).ToArray();
        Assert.Equal([".gitignore", "docs"], changed.Order(StringComparer.Ordinal));
        if (!OperatingSystem.IsWindows())
        {
            await ReplacesTheLinkAsync(repo, open, "docs", "committed\n", before, changed);
            Assert.NotEqual("docs\ndocs/\n", File.ReadAllText(Full(repo, ".gitignore")));
            return;
        }

        var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => open.DiscardAsync(changed));

        Assert.Contains("a folder is in the way", refused.Message);
        Assert.Equal(before, RemovalRepo.Snapshot(repo.Shared));
        Assert.Equal("docs\ndocs/\n", File.ReadAllText(Full(repo, ".gitignore")));
    }

    [Fact]
    public async Task A_real_folder_with_an_own_file_and_a_junction_in_it_is_not_cleared()
    {
        using var repo = new RemovalRepo();
        repo.Git.WriteFile("docs", "committed\n");
        repo.Git.Run("add", "-A");
        repo.Git.CommitStaged("file");
        File.Delete(Full(repo, "docs"));
        repo.Git.WriteFile("docs/own.txt", "own work\n");
        repo.Junction(Full(repo, "docs/shared"), repo.Shared);
        var before = RemovalRepo.Snapshot(repo.Shared);
        var open = await OpenAsync(repo);

        var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => open.DiscardAsync(["docs"]));

        Assert.Contains("a folder is in the way", refused.Message);
        Assert.Equal(before, RemovalRepo.Snapshot(repo.Shared));
        Assert.Equal("own work\n", File.ReadAllText(Full(repo, "docs/own.txt")));
        Assert.True(File.Exists(Full(repo, "docs/shared/plan.md")));
    }

    [Fact]
    public async Task A_new_file_at_the_place_of_a_folder_stays()
    {
        using var repo = new RemovalRepo();
        repo.Git.WriteFile("area/d/f.txt", "committed\n");
        repo.Git.Run("add", "-A");
        repo.Git.CommitStaged("folder");
        Directory.Delete(Full(repo, "area/d"), recursive: true);
        repo.Git.WriteFile("area/d", "new work\n");
        var open = await OpenAsync(repo);

        foreach (var paths in new string[][] { ["area/d/f.txt"], ["area/d", "area/d/f.txt"] })
        {
            var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => open.DiscardAsync(paths));

            Assert.Equal(
                "'area/d/f.txt' cannot be restored: a file is in the way at 'area/d'. Move it away first. Nothing was discarded.", refused.Message);
        }

        Assert.Equal("new work\n", File.ReadAllText(Full(repo, "area/d")));
    }

    [Fact]
    public async Task A_symbolic_link_at_the_path_and_deleted_files_and_folders_are_discarded_as_before()
    {
        using var repo = new RemovalRepo();
        repo.Git.WriteFile("docs", "committed\n");
        repo.Git.WriteFile("gone.txt", "gone\n");
        repo.Git.WriteFile("area/d/f.txt", "deep\n");
        repo.Git.Run("add", "-A");
        repo.Git.CommitStaged("files");
        File.Delete(Full(repo, "docs"));
        Directory.CreateSymbolicLink(Full(repo, "docs"), repo.Shared);
        File.Delete(Full(repo, "gone.txt"));
        Directory.Delete(Full(repo, "area"), recursive: true);
        var before = RemovalRepo.Snapshot(repo.Shared);
        var open = await OpenAsync(repo);

        await open.DiscardAsync(["docs", "gone.txt", "area/d/f.txt"]);

        Assert.Equal(before, RemovalRepo.Snapshot(repo.Shared));
        Assert.Equal(
            ("committed\n", "gone\n", "deep\n"),
            (File.ReadAllText(Full(repo, "docs")), File.ReadAllText(Full(repo, "gone.txt")), File.ReadAllText(Full(repo, "area/d/f.txt"))));
    }

    [Fact]
    public async Task A_folder_that_holds_nothing_but_folders_is_replaced_by_the_file_and_any_other_stays()
    {
        using var repo = new RemovalRepo();
        repo.Git.WriteFile("area/foo.ts", "committed\n");
        repo.Git.Run("add", "-A");
        repo.Git.CommitStaged("file");
        var file = Full(repo, "area/foo.ts");
        File.Delete(file);
        Directory.CreateDirectory(Full(repo, "area/foo.ts/a/b"));
        repo.Junction(Full(repo, "area/foo.ts/a/shared"), repo.Shared);
        var before = RemovalRepo.Snapshot(repo.Shared);
        var open = await OpenAsync(repo);

        // A junction deep in it, then a file deep in it: each stays.
        await Assert.ThrowsAsync<WriteRefusedException>(() => open.DiscardAsync(["area/foo.ts"]));
        Directory.Delete(Full(repo, "area/foo.ts/a/shared"));
        repo.Git.WriteFile("area/foo.ts/a/b/own.txt", "own\n");
        await Assert.ThrowsAsync<WriteRefusedException>(() => open.DiscardAsync(["area/foo.ts"]));
        Assert.Equal("own\n", File.ReadAllText(Full(repo, "area/foo.ts/a/b/own.txt")));

        // Discarding the new file leaves empty folders, which the file list does not show and which are no obstacle.
        await open.DiscardAsync(["area/foo.ts/a/b/own.txt"]);
        await open.DiscardAsync(["area/foo.ts"]);

        Assert.Equal("committed\n", File.ReadAllText(file));
        Assert.Equal(before, RemovalRepo.Snapshot(repo.Shared));
    }

    [Fact]
    public async Task Git_set_to_recurse_into_submodules_leaves_the_work_in_one()
    {
        using var repo = new RemovalRepo();
        var source = Path.Combine(repo.Root, "source");
        Directory.CreateDirectory(source);
        repo.Git.Run("-C", source, "init", "-q");
        File.WriteAllText(Path.Combine(source, "own.txt"), "committed\n");
        repo.Git.Run("-C", source, "add", "-A");
        repo.Git.Run("-C", source, "commit", "-q", "-m", "one");
        repo.Git.Run("-c", "protocol.file.allow=always", "submodule", "add", "-q", source, "own");
        repo.Git.CommitStaged("submodule");
        repo.Git.Run("config", "submodule.recurse", "true");
        repo.Git.WriteFile("own/own.txt", "work\n");
        repo.Git.WriteFile("src/code.txt", "changed\n");
        var open = await OpenAsync(repo);

        await open.DiscardAsync(["own", "src/code.txt"]);

        Assert.Equal("work\n", File.ReadAllText(Full(repo, "own/own.txt")));
        Assert.NotEqual("changed\n", File.ReadAllText(Full(repo, "src/code.txt")));
    }

    [Fact]
    public async Task A_submodule_with_a_new_commit_does_not_stop_discard_all_and_nothing_goes_through_a_junction_at_it()
    {
        using var repo = new RemovalRepo();
        Directory.CreateDirectory(Full(repo, "sub"));
        repo.Git.Run("-C", "sub", "init", "-q");
        repo.Git.Run("-C", "sub", "commit", "-q", "--allow-empty", "-m", "one");
        repo.Git.Run("add", "sub");
        repo.Git.CommitStaged("submodule");
        repo.Git.Run("-C", "sub", "commit", "-q", "--allow-empty", "-m", "two");
        var head = repo.Git.Run("-C", "sub", "rev-parse", "HEAD");
        repo.Git.WriteFile("src/code.txt", "changed\n");
        var open = await OpenAsync(repo);

        await open.DiscardAsync(["sub", "src/code.txt"]);

        Assert.Equal(head, repo.Git.Run("-C", "sub", "rev-parse", "HEAD"));
        Assert.NotEqual("changed\n", File.ReadAllText(Full(repo, "src/code.txt")));

        Directory.Move(Full(repo, "sub"), Path.Combine(repo.Root, "sub-away"));
        repo.Junction(Full(repo, "sub"), repo.Shared);
        var before = RemovalRepo.Snapshot(repo.Shared);

        await open.DiscardAsync(["sub"]);

        Assert.Equal(before, RemovalRepo.Snapshot(repo.Shared));
    }
}
