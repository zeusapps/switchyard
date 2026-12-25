using System.Net;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Text.Json;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>The files behind a link of the working folder: what is read, what is refused, and that a discard changes nothing there.</summary>
public sealed class LinkFileTests
{
    /// <summary>A main worktree with an ignored junction <c>docs</c> and, not ignored, <c>plans</c>; both point at the shared documents.</summary>
    private static RemovalRepo Linked(bool plans = true)
    {
        var repo = new RemovalRepo();
        repo.Git.WriteFile(".gitignore", "docs\ndocs/\nnotes.md\nnode_modules/\n");
        repo.Git.Run("add", "-A");
        repo.Git.CommitStaged("ignore docs");
        repo.Junction(Path.Combine(repo.Main, "docs"), repo.Shared);
        if (plans)
        {
            repo.Junction(Path.Combine(repo.Main, "plans"), repo.Shared);
        }

        return repo;
    }

    private static Task<OpenRepository> OpenAsync(RemovalRepo repo) => ChangeTestSupport.OpenAsync(repo.Git);

    [Fact]
    public async Task One_level_of_the_target_is_listed_and_a_file_is_read_with_the_limits_of_an_unchanged_file()
    {
        // Only the ignored link: through a link that git does not ignore, git's own status would walk the loop below without end.
        using var repo = Linked(plans: false);
        RemovalRepo.Write(repo.Shared, ".git/config", "secret");
        RemovalRepo.Write(repo.Shared, "deep/.git", "gitdir: elsewhere");
        File.WriteAllBytes(Path.Combine(repo.Shared, "data.bin"), [1, 0, 2]);
        File.WriteAllBytes(Path.Combine(repo.Shared, "pixel.png"), [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0]);
        File.WriteAllText(Path.Combine(repo.Shared, "big.txt"), new string('x', (int)FileDiffReader.SizeLimit + 1));
        // A link inside the target, to the target's parent.
        repo.Junction(Path.Combine(repo.Shared, "up"), repo.Root);
        var open = await OpenAsync(repo);

        var root = await open.ListBehindLinkAsync("docs", null);
        var deep = await open.ListBehindLinkAsync("docs", "deep");
        var plan = await open.ReadBehindLinkAsync("docs", "plan.md");
        var up = await open.ReadBehindLinkAsync("docs", "up");

        Assert.Equal(
            [("deep", FolderEntryType.Folder), ("big.txt", FolderEntryType.File), ("data.bin", FolderEntryType.File), ("pixel.png", FolderEntryType.File), ("plan.md", FolderEntryType.File), ("up", FolderEntryType.SymbolicLink)],
            root.Select(entry => (entry.Name, entry.Type)));
        Assert.Equal(["docs/deep/er", "docs/deep/locked.md"], deep.Select(entry => entry.Path));
        Assert.Equal((FileDiffKind.Text, "docs/plan.md", false), (plan.Kind, plan.Path, plan.Untracked));
        Assert.Equal(["the plan"], plan.Lines);
        Assert.Equal(FileDiffKind.SymbolicLink, up.Kind);
        Assert.Equal(FileDiffKind.Binary, (await open.ReadBehindLinkAsync("docs", "data.bin")).Kind);
        Assert.NotNull((await open.ReadBehindLinkAsync("docs", "pixel.png")).NewImage);
        Assert.Equal(FileDiffKind.TooLarge, (await open.ReadBehindLinkAsync("docs", "big.txt")).Kind);
        Assert.Equal(FileDiffKind.Text, (await open.ReadBehindLinkAsync("docs", "big.txt", force: true)).Kind);
        await Assert.ThrowsAsync<VersionFileNotFoundException>(() => open.ListBehindLinkAsync("docs", "up"));
        await Assert.ThrowsAsync<VersionFileNotFoundException>(() => open.ReadBehindLinkAsync("docs", "up/shared/plan.md"));
    }

    [Fact]
    public async Task A_link_to_a_file_is_read_and_a_target_that_is_gone_is_said()
    {
        using var repo = Linked();
        File.CreateSymbolicLink(Path.Combine(repo.Main, "notes.md"), Path.Combine(repo.Shared, "plan.md"));
        var gone = Path.Combine(repo.Root, "gone");
        Directory.CreateDirectory(gone);
        repo.Junction(Path.Combine(repo.Main, "old"), gone);
        var open = await OpenAsync(repo);
        await open.ListBehindLinkAsync("old", null);
        Directory.Delete(gone);

        var file = await open.ReadBehindLinkAsync("notes.md", null);
        var failed = await Assert.ThrowsAsync<VersionFileNotFoundException>(() => open.ListBehindLinkAsync("old", null));

        Assert.Equal(("notes.md", "the plan"), (file.Path, Assert.Single(file.Lines)));
        Assert.Contains("does not exist", failed.Message);
    }

    [Fact]
    public async Task The_server_reads_only_below_a_link_of_the_working_folder()
    {
        using var repo = Linked();
        repo.Junction(Path.Combine(repo.Main, "node_modules", "package"), repo.Shared);
        RemovalRepo.Write(repo.Shared, ".git/config", "secret");
        await using var app = await TestServer.StartAsync(gitEnvironment: repo.Git.BaseEnvironment());
        var api = await RepositoryApi.SignInAsync(app);
        var tab = await api.OpenAsync(repo.Main);
        async Task<HttpStatusCode> Read(string link, string path, string route = "links/files/content", string name = "path") =>
            (await api.GetAsync($"/api/repositories/{tab}/{route}?link={Uri.EscapeDataString(link)}&{name}={Uri.EscapeDataString(path)}")).Status;

        var (status, listed) = await api.GetAsync($"/api/repositories/{tab}/links/files?link=docs&folder=deep");
        var (_, content) = await api.GetAsync($"/api/repositories/{tab}/links/files/content?link=docs&path=plan.md");

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal(["docs/deep/er", "docs/deep/locked.md"], listed.EnumerateArray().Select(entry => entry.GetProperty("path").GetString()));
        Assert.Equal(("unchanged", JsonValueKind.Null), (content.GetProperty("status").GetString(), content.GetProperty("hash").ValueKind));
        foreach (var path in new[] { "../repo/.gitignore", "..", "deep/../../repo/src/code.txt", Path.Combine(repo.Main, "src", "code.txt"), "/etc/hosts", ".git/config", ".GIT/config" })
        {
            Assert.Equal((path, HttpStatusCode.BadRequest), (path, await Read("docs", path)));
            Assert.Equal((path, HttpStatusCode.BadRequest), (path, await Read("docs", path, "links/files", "folder")));
        }

        foreach (var link in new[] { "src", "docs/deep", "node_modules/package", "..", repo.Shared, "DOCS2" })
        {
            Assert.Equal((link, HttpStatusCode.NotFound), (link, await Read(link, "plan.md")));
        }

        Directory.Delete(Path.Combine(repo.Main, "docs"));
        Assert.Equal(HttpStatusCode.NotFound, await Read("docs", "plan.md"));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task A_discard_that_names_a_file_behind_a_link_discards_nothing_and_names_the_link(bool all)
    {
        using var repo = Linked();
        repo.Git.WriteFile("src/code.txt", "changed\n");
        repo.Git.WriteFile("loose.txt", "loose\n");
        var before = RemovalRepo.Snapshot(repo.Shared);
        var open = await OpenAsync(repo);
        string[] paths = all ? ["loose.txt", "src/code.txt", "plans/deep/er/notes.md", "plans/plan.md"] : ["plans/plan.md"];

        var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => open.DiscardAsync(paths));

        Assert.Contains("behind the link 'plans'", refused.Message);
        Assert.Contains(repo.Shared, refused.Message, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(before, RemovalRepo.Snapshot(repo.Shared));
        Assert.Equal("changed\n", File.ReadAllText(Path.Combine(repo.Main, "src", "code.txt")));
        Assert.True(File.Exists(Path.Combine(repo.Main, "loose.txt")));
    }

    /// <summary>
    /// The links one folder down: <c>area/src</c> over a committed folder, whose file git then lists as changed, and <c>area/plans</c>,
    /// whose files git lists as untracked. Another tracked file and another untracked one have changes of their own.
    /// </summary>
    private static RemovalRepo LinkedOneFolderDown()
    {
        var repo = new RemovalRepo();
        repo.Git.WriteFile("area/src/code.txt", "committed\n");
        repo.Git.Run("add", "-A");
        repo.Git.CommitStaged("area");
        Directory.Delete(Path.Combine(repo.Main, "area", "src"), recursive: true);
        RemovalRepo.Write(repo.Shared, "code.txt", "SHARED WORK\n");
        repo.Junction(Path.Combine(repo.Main, "area", "src"), repo.Shared);
        repo.Junction(Path.Combine(repo.Main, "area", "plans"), repo.Shared);
        repo.Git.WriteFile("src/code.txt", "changed\n");
        repo.Git.WriteFile("loose.txt", "loose\n");
        return repo;
    }

    [Theory]
    [InlineData("area/src", "area/src/code.txt")]
    [InlineData("area/plans", "area/plans/plan.md")]
    [InlineData("area/src", "loose.txt", "src/code.txt", "area/src/code.txt")]
    [InlineData("area/plans", "loose.txt", "src/code.txt", "area/plans/deep/er/notes.md")]
    public async Task A_discard_behind_a_link_in_a_subfolder_discards_nothing_and_names_the_link(string link, params string[] paths)
    {
        using var repo = LinkedOneFolderDown();
        var before = RemovalRepo.Snapshot(repo.Shared);
        var open = await OpenAsync(repo);

        var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => open.DiscardAsync(paths));

        Assert.Contains($"behind the link '{link}', which points at {repo.Shared}", refused.Message, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(before, RemovalRepo.Snapshot(repo.Shared));
        Assert.Equal("changed\n", File.ReadAllText(Path.Combine(repo.Main, "src", "code.txt")));
        Assert.True(File.Exists(Path.Combine(repo.Main, "loose.txt")));
    }

    [Fact]
    public async Task Chosen_lines_of_a_file_behind_a_link_in_a_subfolder_are_not_discarded()
    {
        using var repo = LinkedOneFolderDown();
        var before = RemovalRepo.Snapshot(repo.Shared);
        var open = await OpenAsync(repo);
        var shown = await open.ReadFileDiffAsync(ChangeTarget.Unstaged, "area/src/code.txt");
        var lines = Enumerable.Range(0, shown.Kinds.Length).Where(i => shown.Kinds[i] != ' ').ToArray();

        var refused = await Assert.ThrowsAsync<WriteRefusedException>(
            () => open.ApplyLinesAsync(LineAction.Discard, "area/src/code.txt", null, PatchGuard.Hash(shown)!, lines));

        Assert.Contains("behind the link 'area/src'", refused.Message);
        Assert.Contains(repo.Shared, refused.Message, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(before, RemovalRepo.Snapshot(repo.Shared));
    }

    [Fact]
    public async Task A_deleted_folder_is_restored_and_a_folder_that_cannot_be_looked_at_refuses_the_discard()
    {
        using var repo = new RemovalRepo();
        repo.Git.WriteFile("area/src/code.txt", "committed\n");
        repo.Git.Run("add", "-A");
        repo.Git.CommitStaged("area");
        var area = Path.Combine(repo.Main, "area");
        var file = Path.Combine(area, "src", "code.txt");
        var open = await OpenAsync(repo);

        Directory.Delete(area, recursive: true);
        await open.DiscardAsync(["area/src/code.txt"]);
        Assert.Equal("committed\n", File.ReadAllText(file));

        repo.Git.WriteFile("area/src/code.txt", "changed\n");
        repo.Git.WriteFile("loose.txt", "loose\n");
        using (Hide(area, Path.Combine(area, "src")))
        {
            var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => open.DiscardAsync(["loose.txt", "area/src/code.txt"]));

            Assert.Contains("cannot be checked whether 'area/src' is a link", refused.Message);
        }

        Assert.Equal("changed\n", File.ReadAllText(file));
        Assert.True(File.Exists(Path.Combine(repo.Main, "loose.txt")));
    }

    /// <summary>Makes a folder in <paramref name="parent"/> one that cannot be looked at, until the result is disposed.</summary>
    private static IDisposable Hide(string parent, string folder)
    {
        if (OperatingSystem.IsWindows())
        {
            var user = WindowsIdentity.GetCurrent().User!;
            var outer = new DirectoryInfo(parent);
            var inner = new DirectoryInfo(folder);
            var list = new FileSystemAccessRule(user, FileSystemRights.ListDirectory, AccessControlType.Deny);
            var look = new FileSystemAccessRule(user, FileSystemRights.ReadAttributes, AccessControlType.Deny);
            var innerSecurity = inner.GetAccessControl();
            innerSecurity.AddAccessRule(look);
            inner.SetAccessControl(innerSecurity);
            var outerSecurity = outer.GetAccessControl();
            outerSecurity.AddAccessRule(list);
            outer.SetAccessControl(outerSecurity);
            return new Undo(() =>
            {
                if (OperatingSystem.IsWindows())
                {
                    outerSecurity.RemoveAccessRule(list);
                    outer.SetAccessControl(outerSecurity);
                    innerSecurity.RemoveAccessRule(look);
                    inner.SetAccessControl(innerSecurity);
                }
            });
        }

        // Without the right to enter the parent, nothing in it can be looked at.
        var mode = File.GetUnixFileMode(parent);
        File.SetUnixFileMode(parent, UnixFileMode.UserRead);
        return new Undo(() =>
        {
            if (!OperatingSystem.IsWindows())
            {
                File.SetUnixFileMode(parent, mode);
            }
        });
    }

    private sealed class Undo(Action undo) : IDisposable
    {
        public void Dispose() => undo();
    }

    [Fact]
    public async Task Only_a_link_that_all_files_shows_is_read_without_reading_all_links()
    {
        using var repo = Linked();
        File.AppendAllText(Path.Combine(repo.Main, ".gitignore"), "vendor/\nmixed/\n");
        // One folder down, not ignored; in a repository of its own; in an ignored folder; in an ignored folder that holds a committed
        // file, which git walks; and a committed link in an ignored folder.
        repo.Git.WriteFile("area/note.txt", "note\n");
        Directory.CreateDirectory(Path.Combine(repo.Main, "own"));
        repo.Git.Run("-C", "own", "init", "-q");
        repo.Git.WriteFile("mixed/kept.txt", "kept\n");
        repo.Git.Run("add", "-f", "mixed/kept.txt");
        string[] all = ["docs", "plans", "area/shown", "own/inside", "node_modules/package", "mixed/package", "vendor/committed"];
        foreach (var link in all[2..])
        {
            repo.Junction(Path.Combine(repo.Main, Path.Combine(link.Split('/'))), repo.Shared);
        }

        var blob = repo.Git.Run("hash-object", "-w", "--", "src/code.txt").Trim();
        repo.Git.Run("update-index", "--add", "--cacheinfo", $"120000,{blob},vendor/committed");
        var git = repo.Git.Client;

        var shown = (await LinkReader.ReadAsync(git, repo.Main, CancellationToken.None)).Select(link => link.Path).ToHashSet();

        foreach (var link in all)
        {
            var found = await LinkReader.FindAsync(git, repo.Main, link, CancellationToken.None);
            Assert.Equal((link, shown.Contains(link)), (link, found is not null));
        }

        Assert.Equal(["area/shown", "docs", "mixed/package", "plans", "vendor/committed"], shown.Order(StringComparer.Ordinal));
        foreach (var link in new[] { "area", "area/shown/deep", "own/.git", "../shared" }.Concat(OperatingSystem.IsWindows() ? ["area/SHOWN", "DOCS"] : []))
        {
            Assert.Null(await LinkReader.FindAsync(git, repo.Main, link, CancellationToken.None));
        }
    }

    [Fact]
    public async Task A_committed_folder_that_became_a_link_is_not_restored_through_it()
    {
        using var repo = Linked();
        Directory.Delete(Path.Combine(repo.Main, "src"), recursive: true);
        RemovalRepo.Write(repo.Shared, "code.txt", "shared code");
        repo.Junction(Path.Combine(repo.Main, "src"), repo.Shared);
        var before = RemovalRepo.Snapshot(repo.Shared);
        var open = await OpenAsync(repo);

        await Assert.ThrowsAsync<WriteRefusedException>(() => open.DiscardAsync(["src/code.txt"]));

        Assert.Equal(before, RemovalRepo.Snapshot(repo.Shared));
    }
}
