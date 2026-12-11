using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class ReadOnlyReadingTests
{
    private static Dictionary<string, (long Length, DateTime Modified)> Fingerprint(string folder) =>
        Directory.EnumerateFiles(folder, "*", SearchOption.AllDirectories)
            .Select(path => new FileInfo(path))
            .ToDictionary(file => file.FullName, file => (file.Length, file.LastWriteTimeUtc));

    private static string IndexHash(string folder) => Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(File.ReadAllBytes(Path.Combine(folder, ".git", "index"))));

    [Fact]
    public async Task Listing_and_diffing_every_target_leaves_the_working_tree_the_index_and_the_git_folder_unchanged()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "tracked.txt", content: "a\nb\nc\n");
        repo.Commit("two", "other.txt", content: "x\n");
        var first = repo.Run("rev-parse", "HEAD~1");
        repo.Run("checkout", "-q", "-b", "side");
        repo.Commit("side", "side.txt");
        repo.Run("checkout", "-q", "main");
        repo.Commit("main", "main.txt");
        var merge = repo.Merge("side", "merge");
        repo.WriteFile("tracked.txt", "a\nB\nc\n");
        repo.WriteFile("untracked.txt", "u\n");
        repo.Run("stash", "push", "-q", "-u", "-m", "wip");
        var stash = repo.Run("rev-parse", "stash@{0}");
        repo.WriteFile("tracked.txt", "a\nstaged\nc\n");
        repo.Run("add", "tracked.txt");
        repo.WriteFile("tracked.txt", "a\nstaged\nunstaged\n");
        repo.WriteFile("other.txt", "x\ny\n");
        repo.WriteFile("fresh.txt", "new\n");

        // A file whose content is the same but whose time is newer: git would like to refresh the index for it.
        var untouched = Path.Combine(repo.Path, "main.txt");
        File.SetLastWriteTimeUtc(untouched, File.GetLastWriteTimeUtc(untouched).AddMinutes(10));
        var before = Fingerprint(repo.Path);
        var indexBefore = IndexHash(repo.Path);
        var head = repo.Run("rev-parse", "HEAD");
        var (open, _) = await HistoryReaderTests.ReadAsync(repo);

        var targets = new[]
        {
            ChangeTarget.ForCommit(head),
            ChangeTarget.ForCommit(first),
            ChangeTarget.ForCommit(merge),
            ChangeTarget.ForStash(stash),
            ChangeTarget.Unstaged,
            ChangeTarget.Staged,
            ChangeTarget.ForCompare(first, head),
            ChangeTarget.ForCompare(first, head, sinceSplit: true),
        };
        foreach (var target in targets)
        {
            var list = await open.ReadChangesAsync(target);
            foreach (var file in list.Files)
            {
                await open.ReadFileDiffAsync(target, file.Path, file.OldPath);
                await open.ReadFileDiffAsync(target, file.Path, file.OldPath, ignoreWhitespace: true, force: true);
            }

            Assert.True(indexBefore == IndexHash(repo.Path), $"The index changed after reading {target}.");
        }

        Assert.Equal(before, Fingerprint(repo.Path));
        Assert.Equal(indexBefore, IndexHash(repo.Path));
    }

    [Fact]
    public async Task Opening_a_repository_and_running_every_reader_changes_no_file()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.Run("tag", "-a", "v1", "-m", "release");
        var origin = repo.Sibling("origin.git");
        repo.RunIn(repo.Path, "init", "-q", "--bare", "-b", "main", origin);
        repo.Run("remote", "add", "origin", origin);
        repo.Run("push", "-q", "-u", "origin", "main");
        repo.Run("worktree", "add", "-q", repo.Sibling("linked"), "-b", "linked");
        repo.Commit("two\n\nbody", "tracked.txt");
        repo.WriteFile("tracked.txt", "changed\n");
        repo.WriteFile("untracked.txt", "x\n");
        repo.Run("stash", "push", "-q", "-m", "wip");
        repo.WriteFile("tracked.txt", "changed again\n");
        var before = Fingerprint(repo.Path);

        var (open, _) = await HistoryReaderTests.ReadAsync(repo);
        var head = open.Snapshot!.Rows.First(row => row.Kind == RowKind.Commit).Hash;
        await open.CheckAsync();
        await open.ReadStatusAsync();
        await open.ReadWorktreesAsync();
        await open.ReadSummaryAsync(head);
        await open.SearchAsync("body");
        await open.RefreshAsync();

        Assert.Equal(before, Fingerprint(repo.Path));
    }
}
