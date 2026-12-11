using ZeusApps.Git.Repositories;
using static ZeusApps.Git.Tests.ChangeTestSupport;

namespace ZeusApps.Git.Tests;

public sealed class FileDiffSizeLimitTests
{
    private static string Text(long bytes)
    {
        // Lines of 1,024 bytes with their newline, and a last line that makes up the rest.
        var line = new string('a', 1023) + "\n";
        var whole = (int)(bytes / line.Length);
        return string.Concat(Enumerable.Repeat(line, whole)) + new string('b', (int)(bytes % line.Length));
    }

    [Fact]
    public async Task A_file_just_under_the_limit_is_read_and_one_just_over_it_is_not()
    {
        using var repo = new GitTestRepo();
        repo.Commit("zero", "other.txt");
        var atLimit = repo.Commit("limit", "limit.txt", content: Text(FileDiffReader.SizeLimit));
        var overLimit = repo.Commit("over", "over.txt", content: Text(FileDiffReader.SizeLimit + 1));

        var under = await DiffAsync(repo, ChangeTarget.ForCommit(atLimit), "limit.txt");
        var over = await DiffAsync(repo, ChangeTarget.ForCommit(overLimit), "over.txt");

        Assert.Equal((FileDiffKind.Text, FileDiffReader.SizeLimit), (under.Kind, under.NewSize));
        Assert.Equal(5120, under.Lines.Count);
        Assert.Equal((FileDiffKind.TooLarge, FileDiffReader.SizeLimit + 1), (over.Kind, over.NewSize));
        Assert.Null(over.OldSize);
        Assert.Empty(over.Lines);
    }

    [Fact]
    public async Task Forcing_reads_a_file_over_the_limit()
    {
        using var repo = new GitTestRepo();
        repo.Commit("zero", "other.txt");
        var commit = repo.Commit("big", "big.txt", content: Text(FileDiffReader.SizeLimit + 1));

        var diff = await DiffAsync(repo, ChangeTarget.ForCommit(commit), "big.txt", force: true);

        Assert.Equal(FileDiffKind.Text, diff.Kind);
        Assert.Equal(5121, diff.Lines.Count);
        Assert.Equal(Text(FileDiffReader.SizeLimit + 1), Rebuild(diff, false));
    }

    [Fact]
    public async Task Either_side_over_the_limit_counts_and_both_sizes_are_given()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "file.txt", content: Text(FileDiffReader.SizeLimit + 10));
        var commit = repo.Commit("two", "file.txt", content: "tiny\n");

        var diff = await DiffAsync(repo, ChangeTarget.ForCommit(commit), "file.txt");

        Assert.Equal((FileDiffKind.TooLarge, FileDiffReader.SizeLimit + 10, 5L), (diff.Kind, diff.OldSize, diff.NewSize));
    }

    [Fact]
    public async Task A_working_tree_file_over_the_limit_is_not_read_until_forced_tracked_or_untracked()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "tracked.txt", content: "small\n");
        repo.WriteFile("tracked.txt", Text(FileDiffReader.SizeLimit + 1));
        repo.WriteFile("untracked.txt", Text(FileDiffReader.SizeLimit + 1));

        var tracked = await DiffAsync(repo, ChangeTarget.Unstaged, "tracked.txt");
        var untracked = await DiffAsync(repo, ChangeTarget.Unstaged, "untracked.txt");
        var forced = await DiffAsync(repo, ChangeTarget.Unstaged, "untracked.txt", force: true);

        Assert.Equal((FileDiffKind.TooLarge, 6L, FileDiffReader.SizeLimit + 1), (tracked.Kind, tracked.OldSize, tracked.NewSize));
        Assert.Equal((FileDiffKind.TooLarge, FileDiffReader.SizeLimit + 1), (untracked.Kind, untracked.NewSize));
        Assert.Equal(5121, forced.Lines.Count);
    }

    [Fact]
    public async Task A_binary_file_over_the_limit_is_described_and_not_called_too_large()
    {
        using var repo = new GitTestRepo();
        repo.Commit("zero", "other.txt");
        var bytes = new byte[FileDiffReader.SizeLimit + 100];
        bytes[10] = 0;
        Array.Fill(bytes, (byte)1, 11, bytes.Length - 11);
        File.WriteAllBytes(Path.Combine(repo.Path, "big.bin"), bytes);
        File.WriteAllBytes(Path.Combine(repo.Path, "untracked.bin"), bytes);
        repo.Run("add", "big.bin");
        var commit = repo.CommitStaged("binary");

        var committed = await DiffAsync(repo, ChangeTarget.ForCommit(commit), "big.bin");
        var untracked = await DiffAsync(repo, ChangeTarget.Unstaged, "untracked.bin");

        Assert.Equal((FileDiffKind.Binary, (long)bytes.Length), (committed.Kind, committed.NewSize));
        Assert.Equal((FileDiffKind.Binary, (long)bytes.Length), (untracked.Kind, untracked.NewSize));
    }
}
