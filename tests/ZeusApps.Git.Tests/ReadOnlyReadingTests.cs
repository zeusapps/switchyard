using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class ReadOnlyReadingTests
{
    private static Dictionary<string, (long Length, DateTime Modified)> Fingerprint(string folder) =>
        Directory.EnumerateFiles(folder, "*", SearchOption.AllDirectories)
            .Select(path => new FileInfo(path))
            .ToDictionary(file => file.FullName, file => (file.Length, file.LastWriteTimeUtc));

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
