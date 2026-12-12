using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class RepositoryReadersTests
{
    private static async Task<RepositoryLocation> LocateAsync(GitTestRepo repo)
    {
        var result = await RepositoryOpener.OpenAsync(repo.Client, repo.Path);
        return result.Location!;
    }

    /// <summary>An origin that the repository tracks, with one commit pushed.</summary>
    private static string AddOrigin(GitTestRepo repo)
    {
        var origin = repo.Sibling("origin.git");
        repo.RunIn(repo.Path, "init", "-q", "--bare", "-b", "main", origin);
        repo.Run("remote", "add", "origin", origin);
        repo.Run("push", "-q", "-u", "origin", "main");
        return origin;
    }

    [Fact]
    public async Task Ahead_and_behind_counts_come_with_the_branch()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var origin = AddOrigin(repo);
        var other = repo.Sibling("other");
        repo.RunIn(repo.Path, "clone", "-q", origin, other);
        File.WriteAllText(Path.Combine(other, "theirs.txt"), "x\n");
        repo.RunIn(other, "add", "theirs.txt");
        repo.RunIn(other, "commit", "-q", "-m", "theirs");
        repo.RunIn(other, "push", "-q", "origin", "main");
        repo.Run("fetch", "-q");
        repo.Commit("mine", "mine.txt");
        repo.Commit("mine too", "mine2.txt");

        var references = await ReferenceReader.ReadAsync(repo.Client, await LocateAsync(repo));

        var main = references.References.Single(r => r is { Kind: ReferenceKind.LocalBranch, Name: "main" });
        Assert.Equal(("origin/main", 2, 1, false, true), (main.Upstream, main.Ahead, main.Behind, main.UpstreamGone, main.IsHead));
        Assert.Equal(["origin"], references.Remotes);
        Assert.Contains(references.References, r => r is { Kind: ReferenceKind.RemoteBranch, Name: "origin/main" });
    }

    [Fact]
    public async Task A_lost_upstream_is_marked_gone()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var origin = AddOrigin(repo);
        repo.Run("checkout", "-q", "-b", "topic");
        repo.Run("push", "-q", "-u", "origin", "topic");
        repo.RunIn(origin, "branch", "-q", "-D", "topic");
        repo.Run("fetch", "-q", "--prune");

        var references = await ReferenceReader.ReadAsync(repo.Client, await LocateAsync(repo));

        var topic = references.References.Single(r => r is { Kind: ReferenceKind.LocalBranch, Name: "topic" });
        Assert.True(topic.UpstreamGone);
        Assert.Equal((0, 0), (topic.Ahead, topic.Behind));
    }

    [Fact]
    public async Task An_annotated_tag_points_at_its_commit_like_a_lightweight_one()
    {
        using var repo = new GitTestRepo();
        var commit = repo.Commit("one");
        repo.Run("tag", "-a", "v1", "-m", "release");
        repo.Run("tag", "light");

        var references = await ReferenceReader.ReadAsync(repo.Client, await LocateAsync(repo));

        var tags = references.References.Where(r => r.Kind == ReferenceKind.Tag).ToDictionary(r => r.Name, r => r.TargetHash);
        Assert.Equal(new Dictionary<string, string> { ["v1"] = commit, ["light"] = commit }, tags);
        Assert.NotEqual(commit, repo.Run("rev-parse", "v1"));
    }

    [Fact]
    public async Task Stashes_come_with_their_base_commit_newest_first()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        repo.WriteFile("file.txt", "a\n");
        repo.Stash("old", GitTestRepo.At(5));
        var second = repo.Commit("two");
        repo.WriteFile("file.txt", "b\n");
        repo.Stash("new", GitTestRepo.At(6));

        var stashes = await HistoryReader.ReadStashesAsync(repo.Client, await LocateAsync(repo));

        Assert.Equal([("stash@{0}", second), ("stash@{1}", first)], stashes.Select(s => (s.Name, s.BaseHash!)));
        Assert.EndsWith("new", stashes[0].Message);
        Assert.EndsWith("old", stashes[1].Message);
        Assert.Equal(GitTestRepo.At(6), stashes[0].Time);
    }

    [Fact]
    public async Task A_worktree_whose_folder_was_deleted_is_marked_missing()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var kept = repo.Sibling("kept");
        var gone = repo.Sibling("gone");
        repo.Run("worktree", "add", "-q", kept, "-b", "kept");
        repo.Run("worktree", "add", "-q", gone, "-b", "gone");
        Directory.Delete(gone, recursive: true);

        var worktrees = await WorktreeReader.ReadAsync(repo.Client, await LocateAsync(repo));

        Assert.Equal(3, worktrees.Count);
        var main = worktrees.Single(w => w.IsCurrent);
        Assert.Equal(("main", false), (main.Branch, main.Missing));
        Assert.True(RepositoryPath.AreSame(GitTestRepo.Real(repo.Path), main.Path));
        Assert.Equal(("kept", false), (worktrees.Single(w => w.Branch == "kept").Branch, worktrees.Single(w => w.Branch == "kept").Missing));
        Assert.True(worktrees.Single(w => w.Branch == "gone").Missing);
    }

    [Fact]
    public async Task Status_counts_staged_modified_deleted_renamed_and_untracked_files()
    {
        using var repo = new GitTestRepo();
        foreach (var name in new[] { "a.txt", "b.txt", "c.txt", "d.txt", "e.txt" })
        {
            repo.Commit("add " + name, name);
        }

        repo.WriteFile("a.txt", "edited, not staged\n");
        repo.WriteFile("d.txt", "edited and staged\n");
        repo.Run("add", "d.txt");
        File.Delete(Path.Combine(repo.Path, "b.txt"));
        repo.Run("mv", "c.txt", "renamed.txt");
        repo.WriteFile("new-staged.txt", "x\n");
        repo.Run("add", "new-staged.txt");
        repo.WriteFile("untracked.txt", "x\n");
        repo.WriteFile("folder/also-untracked.txt", "x\n");

        var status = await StatusReader.ReadAsync(repo.Client, await LocateAsync(repo));

        Assert.Equal(new StatusCounts(Modified: 3, Added: 3, Deleted: 1), status);
        Assert.True(status.HasChanges);
    }

    [Fact]
    public async Task An_untracked_file_with_a_one_character_name_is_counted()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.WriteFile("z", "x\n");

        var status = await StatusReader.ReadAsync(repo.Client, await LocateAsync(repo));

        Assert.Equal(new StatusCounts(Modified: 0, Added: 1, Deleted: 0), status);
    }

    [Fact]
    public async Task A_clean_working_tree_has_no_changes()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");

        var status = await StatusReader.ReadAsync(repo.Client, await LocateAsync(repo));

        Assert.False(status.HasChanges);
    }

    [Fact]
    public async Task The_cheap_check_differs_after_each_kind_of_change_and_not_after_an_ignored_file()
    {
        using var repo = new GitTestRepo();
        repo.WriteFile(".gitignore", "*.log\n");
        repo.Run("add", ".gitignore");
        repo.CommitStaged("one");
        var (open, _) = await HistoryReaderTests.ReadAsync(repo);
        var before = await open.CheckAsync();

        repo.WriteFile("noise.log", "x\n");
        Assert.Equal(before, await open.CheckAsync());

        repo.WriteFile("untracked.txt", "x\n");
        var afterFile = await open.CheckAsync();
        Assert.NotEqual(before.Status, afterFile.Status);
        Assert.Equal(before.References, afterFile.References);

        repo.Run("branch", "other");
        var afterBranch = await open.CheckAsync();
        Assert.NotEqual(afterFile.References, afterBranch.References);

        repo.Run("stash", "push", "-q", "-u", "-m", "x");
        Assert.NotEqual(afterBranch.Stashes, (await open.CheckAsync()).Stashes);
    }

    [Fact]
    public async Task The_cheap_check_differs_when_an_already_modified_file_is_staged_without_changing_counts_or_attributes()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "work.txt", content: "committed\n");
        repo.WriteFile("work.txt", "edited\n");
        var file = new FileInfo(Path.Combine(repo.Path, "work.txt"));
        var attributes = (file.Length, file.LastWriteTimeUtc);
        var (open, _) = await HistoryReaderTests.ReadAsync(repo);
        var before = await open.CheckAsync();

        repo.Run("add", "work.txt");
        var after = await open.CheckAsync();

        Assert.Equal(before.Status, after.Status);
        file.Refresh();
        Assert.Equal(attributes, (file.Length, file.LastWriteTimeUtc));
        Assert.NotEqual(before.WorkingFiles, after.WorkingFiles);
        Assert.True(before.StatusDiffers(after));
    }
}
