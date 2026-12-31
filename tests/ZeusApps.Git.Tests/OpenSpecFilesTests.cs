using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>The reader of the OpenSpec folder on real folders: what it finds, the order, and what it never follows or writes.</summary>
public sealed class OpenSpecFilesTests
{
    private static void Write(string top, string path, string content = "text\n") => RemovalRepo.Write(top, path, content);

    private static void Edited(string top, string path, int day) =>
        File.SetLastWriteTimeUtc(Path.Combine(top, path), new DateTime(2026, 1, day, 12, 0, 0, DateTimeKind.Utc));

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task A_tracked_and_an_ignored_folder_read_the_same_with_the_open_changes_the_last_edited_first(bool ignored)
    {
        using var repo = new RemovalRepo();
        if (ignored)
        {
            repo.Git.WriteFile(".gitignore", "openspec/\n");
        }

        Write(repo.Main, "openspec/changes/dep-123/proposal.md");
        Write(repo.Main, "openspec/changes/dep-123/tasks.md", "## 1. Reader\n- [x] a\n- [ ] b\n");
        Write(repo.Main, "openspec/changes/dep-123/reports/ledger.md", "Ledger format: 1\n## Now\n- Stage: 2. Build\n");
        Write(repo.Main, "openspec/changes/older/design.md");
        Write(repo.Main, "openspec/changes/newest/proposal.md");
        Write(repo.Main, "openspec/changes/archive/2026-01-01-done/proposal.md");
        Write(repo.Main, "openspec/specs/one/spec.md");
        Write(repo.Main, "openspec/specs/two/spec.md");
        Edited(repo.Main, "openspec/changes/dep-123/proposal.md", 3);
        Edited(repo.Main, "openspec/changes/dep-123/tasks.md", 3);
        Edited(repo.Main, "openspec/changes/dep-123/reports/ledger.md", 5);
        Edited(repo.Main, "openspec/changes/older/design.md", 2);
        Edited(repo.Main, "openspec/changes/newest/proposal.md", 9);
        repo.Git.Run("add", "-A");
        repo.Git.CommitStaged("plans");
        repo.Git.Run("checkout", "-q", "-b", "feature/DEP-123-reader");
        var open = await ChangeTestSupport.OpenAsync(repo.Git);

        var overview = await open.ReadOpenSpecAsync(null);
        var file = await open.ReadOpenSpecFileAsync(null, "changes/dep-123/tasks.md");

        Assert.NotNull(overview);
        Assert.Equal(("openspec", false, "dep-123", 2, 1), (overview.Place, overview.Linked, overview.WorktreeChange, overview.Specs, overview.Archived));
        Assert.Equal(["newest", "dep-123", "older"], overview.Changes.Select(change => change.Name));
        var own = overview.Changes[1];
        Assert.Equal((new TaskProgress(1, 2, "1. Reader"), new LedgerStatus("2. Build", null), 5), (own.Tasks, own.Status, own.Edited!.Value.Day));
        Assert.Equal((TaskProgress.None, null), (overview.Changes[0].Tasks, overview.Changes[0].Status));
        Assert.Equal((FileDiffKind.Text, "openspec/changes/dep-123/tasks.md", ChangeKind.Unchanged), (file.Kind, file.Path, file.Status));
        Assert.Equal(["## 1. Reader", "- [x] a", "- [ ] b"], file.Lines);
    }

    [Fact]
    public async Task The_overview_runs_git_only_in_a_checkout_that_has_the_folder()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var trace = repo.Sibling("trace2.json");
        var environment = repo.BaseEnvironment();
        environment["GIT_TRACE2_EVENT"] = trace;
        var (open, result) = await OpenRepository.OpenAsync(new GitClient(repo.Client.GitPath, environment: environment), repo.Path);
        Assert.True(result.Opened);
        File.Delete(trace);

        Assert.Null(await open!.ReadOpenSpecAsync(null));
        Assert.False(File.Exists(trace));

        repo.WriteFile("openspec/changes/dep-123/proposal.md", "why\n");
        Assert.NotNull(await open.ReadOpenSpecAsync(null));
        Assert.True(File.Exists(trace));
    }

    [Fact]
    public async Task The_folder_of_a_change_leads_with_the_planning_files_and_a_file_has_the_limits_of_an_unchanged_one()
    {
        using var repo = new RemovalRepo();
        foreach (var file in new[] { "brief.md", "design.md", "proposal.md", "tasks.md", "reports/ledger.md", "screenshots/b.png", "screenshots/a.png", "specs/x/spec.md" })
        {
            Write(repo.Main, "openspec/changes/dep-123/" + file);
        }

        var folder = Path.Combine(repo.Main, "openspec", "changes", "dep-123");
        File.WriteAllBytes(Path.Combine(folder, "screenshots", "a.png"), [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0]);
        File.WriteAllText(Path.Combine(folder, "brief.md"), new string('x', (int)FileDiffReader.SizeLimit + 1));
        var open = await ChangeTestSupport.OpenAsync(repo.Git);

        var change = await open.ListOpenSpecAsync(null, "changes/dep-123");
        var screenshots = await open.ListOpenSpecAsync(null, "changes/dep-123/screenshots");

        Assert.Equal(["proposal.md", "design.md", "specs", "tasks.md", "reports", "screenshots", "brief.md"], change.Select(entry => entry.Name));
        Assert.Equal(["changes/dep-123/screenshots/a.png", "changes/dep-123/screenshots/b.png"], screenshots.Select(entry => entry.Path));
        Assert.NotNull((await open.ReadOpenSpecFileAsync(null, "changes/dep-123/screenshots/a.png")).NewImage);
        Assert.Equal(FileDiffKind.TooLarge, (await open.ReadOpenSpecFileAsync(null, "changes/dep-123/brief.md")).Kind);
        Assert.Equal(FileDiffKind.Text, (await open.ReadOpenSpecFileAsync(null, "changes/dep-123/brief.md", force: true)).Kind);
    }

    [Fact]
    public async Task A_link_as_the_folder_is_read_and_below_it_no_link_is_followed_and_no_git_folder_listed()
    {
        using var repo = new RemovalRepo();
        var shared = Path.Combine(repo.Root, "plans");
        Write(shared, "changes/dep-123/tasks.md", "- [ ] a\n");
        Write(shared, "changes/dep-123/.git/config", "secret");
        Write(repo.Root, "outside/tasks.md", "- [ ] outside\n");
        repo.Junction(Path.Combine(shared, "changes", "dep-123", "up"), Path.Combine(repo.Root, "outside"));
        repo.Junction(Path.Combine(shared, "changes", "linked"), Path.Combine(repo.Root, "outside"));
        repo.Junction(Path.Combine(repo.Main, "openspec"), shared);
        var before = RemovalRepo.Snapshot(shared);
        var open = await ChangeTestSupport.OpenAsync(repo.Git);

        var overview = await open.ReadOpenSpecAsync(null);
        var change = await open.ListOpenSpecAsync(null, "changes/dep-123");
        var link = await open.ReadOpenSpecFileAsync(null, "changes/dep-123/up");

        Assert.Equal((true, "openspec"), (overview!.Linked, overview.Place));
        Assert.Equal("dep-123", Assert.Single(overview.Changes).Name);
        Assert.Equal(["tasks.md", "up"], change.Select(entry => entry.Name));
        Assert.Equal(FolderEntryType.SymbolicLink, change[1].Type);
        Assert.EndsWith("outside", change[1].Target);
        Assert.Equal(FileDiffKind.SymbolicLink, link.Kind);
        await Assert.ThrowsAsync<VersionFileNotFoundException>(() => open.ListOpenSpecAsync(null, "changes/dep-123/up"));
        await Assert.ThrowsAsync<VersionFileNotFoundException>(() => open.ReadOpenSpecFileAsync(null, "changes/dep-123/up/tasks.md"));
        foreach (var path in new[] { "..", "changes/../../outside/tasks.md", "changes/dep-123/.git/config", "changes/dep-123/.GIT/config", "/etc/hosts", Path.Combine(repo.Root, "outside", "tasks.md") })
        {
            await Assert.ThrowsAsync<ArgumentException>(() => open.ReadOpenSpecFileAsync(null, path));
            await Assert.ThrowsAsync<ArgumentException>(() => open.ListOpenSpecAsync(null, path));
        }

        Assert.Equal(before, RemovalRepo.Snapshot(shared));
    }

    [Fact]
    public void The_folder_is_there_only_with_changes_or_specs_and_never_above_a_link_or_outside_the_checkout()
    {
        using var repo = new RemovalRepo();
        Assert.Null(OpenSpecFiles.Find(repo.Main, null));
        Write(repo.Main, "openspec/notes.md");
        Write(repo.Main, "openspec/changes");
        Assert.Null(OpenSpecFiles.Find(repo.Main, null));

        Write(repo.Main, "docs/openspec/specs/one/spec.md");
        Write(repo.Root, "beside/changes/x/proposal.md");
        repo.Junction(Path.Combine(repo.Main, "linked"), Path.Combine(repo.Main, "docs"));

        Assert.Equal("docs/openspec", OpenSpecFiles.Find(repo.Main, "docs/openspec")!.Place);
        Assert.Null(OpenSpecFiles.Find(repo.Main, "linked/openspec"));
        Assert.Null(OpenSpecFiles.Find(repo.Main, "../beside"));
        Assert.Null(OpenSpecFiles.Find(repo.Main, Path.Combine(repo.Root, "beside")));
        Assert.Null(OpenSpecFiles.Find(repo.Main, "docs/none"));
    }

    [Fact]
    public void The_place_is_shared_by_the_worktrees_survives_a_restart_and_an_unusable_value_is_not_used()
    {
        using var folder = new TempFolder();
        var path = folder.File("preferences.json");
        var common = folder.File("repo.git");
        var main = new RepositoryLocation(folder.File("main"), common, common);
        var linked = new RepositoryLocation(folder.File("linked"), Path.Combine(common, "worktrees", "linked"), common);
        var other = new RepositoryLocation(folder.File("other"), folder.File("other.git"), folder.File("other.git"));

        new PreferencesStore(path).Update(current => OpenSpecPlace.With(current, main, "docs/openspec"));

        var saved = new PreferencesStore(path).Current;
        Assert.Equal("docs/openspec", OpenSpecPlace.Setting(saved, linked));
        Assert.Null(OpenSpecPlace.Setting(saved, other));

        new PreferencesStore(path).Update(current => OpenSpecPlace.With(current, linked, null));

        Assert.Null(OpenSpecPlace.Setting(new PreferencesStore(path).Current, main));

        var key = System.Text.Json.JsonSerializer.Serialize(common);
        var otherKey = System.Text.Json.JsonSerializer.Serialize(other.CommonFolder);
        File.WriteAllText(path, $$$"""{"theme":"dark","openSpecPlaces":{{{{key}}}:"../plans",{{{otherKey}}}:7}}""");
        var written = new PreferencesStore(path).Current;

        Assert.Equal("dark", written.Theme);
        Assert.Null(OpenSpecPlace.Setting(written, main));
        Assert.Null(OpenSpecPlace.Setting(written, other));
    }

    [Fact]
    public void The_mode_is_kept_and_a_mode_that_a_build_does_not_know_reads_as_list()
    {
        using var folder = new TempFolder();
        var path = folder.File("preferences.json");

        new PreferencesStore(path).Update(current => current with { FileListMode = FileListModes.OpenSpec });

        Assert.Equal("openspec", new PreferencesStore(path).Current.FileListMode);
        File.WriteAllText(path, """{"fileListMode":"newer"}""");
        Assert.Equal(FileListModes.Path, new PreferencesStore(path).Current.FileListMode);
    }
}
