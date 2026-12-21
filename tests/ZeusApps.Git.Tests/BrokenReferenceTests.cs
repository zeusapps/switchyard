using ZeusApps.Git.Repositories;


namespace ZeusApps.Git.Tests;

/// <summary>Reading past refs that git cannot read (step 8a1): which refs are named, and that the history and the search work without them.</summary>
public sealed class BrokenReferenceTests
{
    public static TheoryData<RefDamage, bool> Cases => new()
    {
        { RefDamage.NulBytes, false },
        { RefDamage.TextGarbage, false },
        { RefDamage.MissingObject, false },
        { RefDamage.NulBytes, true },
        { RefDamage.TextGarbage, true },
        { RefDamage.MissingObject, true },
    };

    private static async Task<RepositorySnapshot> ReadAsync(GitTestRepo repo) => (await HistoryReaderTests.ReadAsync(repo)).Snapshot;

    [Fact]
    public async Task A_repository_without_broken_refs_has_an_empty_list()
    {
        using var repo = new GitTestRepo();
        repo.AddRefsOfEveryKind();

        var snapshot = await ReadAsync(repo);

        Assert.Empty(snapshot.References.BrokenReferences);
    }

    [Theory]
    [MemberData(nameof(Cases))]
    public async Task A_broken_remote_head_is_named_and_left_out_and_everything_else_is_read(RefDamage damage, bool packed)
    {
        using var repo = new GitTestRepo();
        var commits = repo.AddRefsOfEveryKind();
        repo.Break("refs/remotes/origin/HEAD", damage, packed);

        var snapshot = await ReadAsync(repo);

        var broken = Assert.Single(snapshot.References.BrokenReferences);
        Assert.Equal(new BrokenReference("refs/remotes/origin/HEAD", BrokenReferenceKind.RemoteHead, "origin", true), broken);
        Assert.DoesNotContain(snapshot.References.References, reference => reference.Name == "origin/HEAD");
        Assert.Equal(["annotated", "feature", "light", "main", "origin/feature", "origin/main"], snapshot.References.References.Select(r => r.Name).Order(StringComparer.Ordinal));
        Assert.Equal(commits.Order(), snapshot.Rows.Where(row => row.Kind == RowKind.Commit).Select(row => row.Hash).Order());
        Assert.Single(snapshot.Rows, row => row.Kind == RowKind.Stash);
    }

    [Theory]
    [MemberData(nameof(Cases))]
    public async Task A_broken_local_branch_remote_branch_or_tag_is_named_without_repair(RefDamage damage, bool packed)
    {
        using var repo = new GitTestRepo();
        repo.AddRefsOfEveryKind();
        repo.Break("refs/heads/old", damage, packed);
        repo.Break("refs/remotes/origin/gone", damage, packed);
        repo.Break("refs/tags/bad", damage, packed);

        var snapshot = await ReadAsync(repo);

        Assert.Equal(
            [
                new BrokenReference("refs/heads/old", BrokenReferenceKind.LocalBranch, null, false),
                new BrokenReference("refs/remotes/origin/gone", BrokenReferenceKind.RemoteBranch, "origin", false),
                new BrokenReference("refs/tags/bad", BrokenReferenceKind.Tag, null, false),
            ],
            snapshot.References.BrokenReferences);
        Assert.Equal(["annotated", "light"], snapshot.References.References.Where(r => r.Kind == ReferenceKind.Tag).Select(r => r.Name).Order());
        Assert.Equal(4, snapshot.Rows.Count(row => row.Kind == RowKind.Commit));
    }

    [Fact]
    public async Task A_remote_head_of_a_remote_that_is_not_configured_cannot_be_repaired()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.Break("refs/remotes/upstream/HEAD", RefDamage.NulBytes);

        var snapshot = await ReadAsync(repo);

        Assert.Equal(new BrokenReference("refs/remotes/upstream/HEAD", BrokenReferenceKind.RemoteHead, "upstream", false), Assert.Single(snapshot.References.BrokenReferences));
    }

    [Fact]
    public void A_loose_ref_is_broken_by_its_content_alone_so_a_ref_written_during_a_read_is_never_named()
    {
        using var repo = new GitTestRepo();
        var commit = repo.Commit("one");
        var heads = System.IO.Path.Combine(repo.Path, ".git", "refs", "heads");
        File.WriteAllText(System.IO.Path.Combine(heads, "written-just-now"), commit + "\n");
        File.WriteAllText(System.IO.Path.Combine(heads, "symbolic"), "ref: refs/heads/main\n");
        File.WriteAllText(System.IO.Path.Combine(heads, "garbage"), "this is not a ref\n");
        File.WriteAllText(System.IO.Path.Combine(heads, "half"), commit[..20]);
        File.WriteAllBytes(System.IO.Path.Combine(heads, "zeros"), new byte[30]);
        File.WriteAllText(System.IO.Path.Combine(heads, "other.lock"), string.Empty);

        var names = ReferenceStore.LooseBrokenNames(System.IO.Path.Combine(repo.Path, ".git")).Order(StringComparer.Ordinal);

        Assert.Equal(["refs/heads/garbage", "refs/heads/half", "refs/heads/zeros"], names);
    }

    [Fact]
    public async Task A_dangling_symbolic_ref_is_not_damage()
    {
        using var repo = new GitTestRepo();
        repo.AddRefsOfEveryKind();
        File.WriteAllText(System.IO.Path.Combine(repo.Path, ".git", "refs", "remotes", "origin", "HEAD"), "ref: refs/remotes/origin/nope\n");

        var snapshot = await ReadAsync(repo);

        Assert.Empty(snapshot.References.BrokenReferences);
        Assert.Equal(4, snapshot.Rows.Count(row => row.Kind == RowKind.Commit));
    }

    [Theory]
    [MemberData(nameof(Cases))]
    public async Task The_search_finds_commits_on_the_other_refs_past_a_broken_ref(RefDamage damage, bool packed)
    {
        using var repo = new GitTestRepo();
        repo.AddRefsOfEveryKind();
        repo.Break("refs/remotes/origin/HEAD", damage, packed);
        var (open, _) = await HistoryReaderTests.ReadAsync(repo);

        var result = await open.SearchAsync("side");

        Assert.Single(result.Rows);
    }

    [Fact]
    public async Task The_check_changes_when_a_ref_breaks_and_when_it_is_fixed()
    {
        using var repo = new GitTestRepo();
        repo.AddRefsOfEveryKind();
        var (open, _) = await HistoryReaderTests.ReadAsync(repo);
        var before = await open.CheckAsync();

        repo.Break("refs/remotes/origin/HEAD", RefDamage.NulBytes);
        var broken = await open.CheckAsync();
        File.Delete(System.IO.Path.Combine(repo.Path, ".git", "refs", "remotes", "origin", "HEAD"));
        var fixedAgain = await open.CheckAsync();

        Assert.NotEqual(before, broken);
        Assert.Equal(before, fixedAgain);
    }

    [Fact]
    public async Task A_ref_store_that_git_cannot_read_at_all_fails_with_git_s_message()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.Run("pack-refs", "--all");
        File.AppendAllText(System.IO.Path.Combine(repo.Path, ".git", "packed-refs"), "not a line of packed refs\n");
        var (open, result) = await OpenRepository.OpenAsync(repo.Client, repo.Path);
        Assert.True(result.Opened);

        var failure = await Assert.ThrowsAsync<GitException>(() => open!.RefreshAsync());

        Assert.False(string.IsNullOrWhiteSpace(failure.Message));
    }

    [Fact]
    public async Task The_history_has_the_same_commits_in_the_same_order_as_the_branches_remotes_tags_command()
    {
        using var repo = new GitTestRepo();
        repo.AddRefsOfEveryKind();
        repo.Run("switch", "-q", "--detach", "feature");
        repo.Commit("detached", "detached.txt", at: GitTestRepo.At(2));
        repo.Run("update-ref", "refs/remotes/origin/HEAD", repo.Run("rev-parse", "main"));
        var expected = repo.Run("log", "--branches", "--remotes", "--tags", "HEAD", "--date-order", "--format=%H", "--").Split('\n');

        var snapshot = await ReadAsync(repo);

        Assert.Equal(expected, snapshot.Rows.Where(row => row.Kind == RowKind.Commit).Select(row => row.Hash));
    }

    [Fact]
    public async Task An_unborn_head_with_branches_and_a_repository_without_commits_still_read()
    {
        using var empty = new GitTestRepo();
        var none = await ReadAsync(empty);
        Assert.Empty(none.Rows);
        Assert.False(none.IncludesHead);

        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.Run("switch", "-q", "--orphan", "fresh");
        var snapshot = await ReadAsync(repo);
        Assert.Single(snapshot.Rows);
        Assert.False(snapshot.IncludesHead);
    }
}
