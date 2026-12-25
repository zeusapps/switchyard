using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>The links of a new worktree and of a working folder, with real junctions and symbolic links.</summary>
public sealed class WorktreeLinkTests
{
    /// <summary>A junction (a symbolic link to a folder outside Windows) and, both systems, symbolic links to a folder and to a file.</summary>
    private static string Linked(RemovalRepo repo)
    {
        repo.Git.WriteFile(".gitignore", "openspec\nopenspec/\nshared-folder\nshared-folder/\nnotes.md\n");
        repo.Git.Run("add", "-A");
        repo.Git.CommitStaged("ignore the links");
        var source = repo.AddWorktree("source");
        repo.Junction(Path.Combine(source, "openspec"), repo.Shared);
        Directory.CreateSymbolicLink(Path.Combine(source, "shared-folder"), Path.Combine(repo.Shared, "deep"));
        File.CreateSymbolicLink(Path.Combine(source, "notes.md"), Path.Combine(repo.Shared, "plan.md"));
        return source;
    }

    [Fact]
    public async Task The_chosen_links_are_made_with_the_same_kind_and_target_and_the_targets_stay_as_they_were()
    {
        using var repo = new RemovalRepo();
        Linked(repo);
        var before = RemovalRepo.Snapshot(repo.Shared);

        var offered = await repo.Creation().ReadLinksAsync(CancellationToken.None);
        var result = await repo.CreateAsync("linked", links: ["openspec", "shared-folder", "notes.md"]);

        Assert.Equal(["notes.md", "openspec", "shared-folder"], offered.Select(link => link.Path));
        Assert.All(offered, link => Assert.True(link.Ignored && !link.Missing));
        Assert.Empty(result.LinksNotMade);
        var made = await LinkReader.ReadAsync(repo.Git.Client, result.Folder, CancellationToken.None);
        Assert.Equal(offered.Select(link => (link.Path, link.Target, link.Kind)), made.Select(link => (link.Path, link.Target, link.Kind)));
        Assert.Equal(OperatingSystem.IsWindows() ? LinkKind.Junction : LinkKind.Folder, made.Single(link => link.Path == "openspec").Kind);
        Assert.Equal(before, RemovalRepo.Snapshot(repo.Shared));
    }

    [Fact]
    public async Task A_link_is_not_made_where_something_is_or_behind_a_link_and_the_worktree_stays()
    {
        using var repo = new RemovalRepo();
        var source = repo.AddWorktree("source");
        repo.Junction(Path.Combine(source, "docs"), repo.Shared);
        repo.Junction(Path.Combine(source, "tools", "extra"), repo.Shared);
        RemovalRepo.Write(repo.Main, "docs/readme.md", "committed");
        // A committed link where the parent of another link would be.
        Directory.CreateSymbolicLink(Path.Combine(repo.Main, "tools"), "src");
        repo.Git.Run("-c", "core.symlinks=true", "add", "-A", "--", "docs", "tools");
        repo.Git.CommitStaged("docs and a link");
        var before = RemovalRepo.Snapshot(repo.Shared);
        var tree = RemovalRepo.Snapshot(Path.Combine(repo.Main, "src"));
        repo.Git.Run("config", "core.symlinks", "true");

        var result = await repo.CreateAsync("blocked", links: ["docs", "tools/extra"]);

        Assert.Equal(CreationOutcome.Created, result.Outcome);
        Assert.Equal(["docs", "tools/extra"], result.LinksNotMade.Select(link => link.Path));
        Assert.Contains("already", result.LinksNotMade[0].Why);
        Assert.Contains("is a link", result.LinksNotMade[1].Why);
        Assert.Equal("committed", File.ReadAllText(Path.Combine(result.Folder, "docs", "readme.md")));
        Assert.Equal(before, RemovalRepo.Snapshot(repo.Shared));
        Assert.Equal(tree, RemovalRepo.Snapshot(Path.Combine(repo.Main, "src")));
    }

    [Fact]
    public async Task Offers_say_when_the_target_is_gone_when_git_does_not_ignore_the_link_and_when_two_worktrees_disagree()
    {
        using var repo = new RemovalRepo();
        var first = repo.AddWorktree("first");
        var second = repo.AddWorktree("second");
        var gone = Path.Combine(repo.Root, "gone");
        Directory.CreateDirectory(gone);
        repo.Junction(Path.Combine(first, "old"), gone);
        repo.Junction(Path.Combine(first, "docs"), repo.Shared);
        repo.Junction(Path.Combine(second, "docs"), Path.Combine(repo.Shared, "deep"));
        // A link into its own worktree is not offered.
        repo.Junction(Path.Combine(second, "inner"), Path.Combine(second, "src"));
        Directory.Delete(gone);

        var offered = await repo.Creation().ReadLinksAsync(CancellationToken.None);

        Assert.Equal(["docs", "docs", "old"], offered.Select(link => link.Path));
        Assert.All(offered, link => Assert.False(link.Ignored));
        Assert.True(offered.Single(link => link.Path == "old").Missing);
    }

    [Fact]
    public async Task The_working_folder_has_its_ignored_and_committed_links_and_none_from_an_ignored_folder()
    {
        using var repo = new RemovalRepo();
        repo.Junction(Path.Combine(repo.Main, "node_modules", "package"), repo.Shared);
        repo.Junction(Path.Combine(repo.Main, "src", "shared"), repo.Shared);
        repo.Git.Run("config", "core.symlinks", "true");
        File.CreateSymbolicLink(Path.Combine(repo.Main, "committed.md"), Path.Combine("src", "code.txt"));
        repo.Git.Run("add", "--", "committed.md");
        repo.Git.CommitStaged("a committed link");

        var links = await LinkReader.ReadAsync(repo.Git.Client, repo.Main, CancellationToken.None);

        Assert.Equal(["committed.md", "src/shared"], links.Select(link => link.Path));
        Assert.True(links[0].Tracked && !links[0].TargetIsFolder);
        Assert.Equal(Path.Combine(repo.Main, "src", "code.txt"), links[0].Target);
        Assert.True(links[1].TargetIsFolder && !links[1].Tracked);
    }

    [Fact]
    public void Saved_links_that_are_not_whole_are_left_out_and_the_rest_is_kept()
    {
        using var folder = new TempFolder();
        var file = folder.File("preferences.json");
        File.WriteAllText(file, """
            {"theme":"dark","worktreeLinks":{"a":[{"path":"docs","target":"t"},{"path":"x"},7,{"path":"","target":"t"}],"b":"no"}}
            """);

        var preferences = new PreferencesStore(file, TimeProvider.System).Current;

        Assert.Equal("dark", preferences.Theme);
        Assert.Equal([new SavedLink("docs", "t")], preferences.WorktreeLinks!["a"]);
        Assert.False(preferences.WorktreeLinks.ContainsKey("b"));
    }
}
