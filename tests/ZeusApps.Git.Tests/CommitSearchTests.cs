using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class CommitSearchTests
{
    private static async Task<(OpenRepository Open, string Alpha, string Beta, string Gamma)> ThreeCommitsAsync(GitTestRepo repo)
    {
        var alpha = repo.Commit("alpha subject", authorName: "Ann Alpha", authorEmail: "ann@alpha.test");
        var beta = repo.Commit("beta subject\n\nthe NeedLe is only in the body", authorName: "Bob Beta", authorEmail: "special.person@beta.test");
        var gamma = repo.Commit("gamma subject", authorName: "Cy Gamma", authorEmail: "cy@gamma.test");
        var (open, _) = await HistoryReaderTests.ReadAsync(repo);
        return (open, alpha, beta, gamma);
    }

    [Fact]
    public async Task The_summary_has_the_full_message_both_signatures_and_the_parents()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        var second = repo.Commit("two\n\nbody line one\nbody line two", at: GitTestRepo.At(30), authorName: "Zoë Łukasz", authorEmail: "zoe@example.com");
        var (open, _) = await HistoryReaderTests.ReadAsync(repo);

        var summary = await open.ReadSummaryAsync(second);

        Assert.Equal(second, summary.Hash);
        Assert.Equal([first], summary.Parents);
        Assert.Equal("two\n\nbody line one\nbody line two", summary.Message);
        Assert.Equal(new Signature("Zoë Łukasz", "zoe@example.com", GitTestRepo.At(30)), summary.Author);
        Assert.Equal(new Signature("Test Committer", "committer@example.com", GitTestRepo.At(30)), summary.Committer);
    }

    [Fact]
    public async Task A_text_that_is_not_a_full_hash_is_refused_before_git_runs()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var (open, _) = await HistoryReaderTests.ReadAsync(repo);

        await Assert.ThrowsAsync<ArgumentException>(() => open.ReadSummaryAsync("--output=evil"));
    }

    [Fact]
    public async Task A_word_only_in_a_body_finds_that_commit_ignoring_case()
    {
        using var repo = new GitTestRepo();
        var (open, _, beta, _) = await ThreeCommitsAsync(repo);

        var result = await open.SearchAsync("needle");

        Assert.Equal([open.Snapshot!.IndexOf(beta)!.Value], result.Rows);
        Assert.Equal(1, result.Count);
        Assert.Equal(open.Snapshot.Version, result.SnapshotVersion);
    }

    [Fact]
    public async Task A_part_of_an_author_email_or_name_finds_their_commits_as_sorted_row_indices()
    {
        using var repo = new GitTestRepo();
        var (open, _, beta, _) = await ThreeCommitsAsync(repo);

        Assert.Equal([open.Snapshot!.IndexOf(beta)!.Value], (await open.SearchAsync("SPECIAL.person")).Rows);
        Assert.Equal([0, 1, 2], (await open.SearchAsync(".test")).Rows);
        Assert.Equal([2], (await open.SearchAsync("ann al")).Rows);
    }

    [Fact]
    public async Task A_hash_prefix_of_four_characters_finds_the_commit_and_a_shorter_one_does_not()
    {
        using var repo = new GitTestRepo();
        var (open, alpha, _, _) = await ThreeCommitsAsync(repo);

        Assert.Equal([open.Snapshot!.IndexOf(alpha)!.Value], (await open.SearchAsync(alpha[..6].ToUpperInvariant())).Rows);
        Assert.Contains(open.Snapshot.IndexOf(alpha)!.Value, (await open.SearchAsync(alpha[..4])).Rows);
        Assert.DoesNotContain(open.Snapshot.IndexOf(alpha)!.Value, (await open.SearchAsync(alpha[..3])).Rows);
    }

    [Fact]
    public async Task A_text_that_matches_nothing_gives_no_rows()
    {
        using var repo = new GitTestRepo();
        var (open, _, _, _) = await ThreeCommitsAsync(repo);

        var result = await open.SearchAsync("zzz-not-there");

        Assert.Empty(result.Rows);
        Assert.Equal(0, result.Count);
    }

    [Fact]
    public async Task A_cancelled_search_throws_instead_of_returning_a_result()
    {
        using var repo = new GitTestRepo();
        var (open, _, _, _) = await ThreeCommitsAsync(repo);
        using var cancelled = new CancellationTokenSource();
        await cancelled.CancelAsync();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => open.SearchAsync("needle", cancelled.Token));
    }
}
