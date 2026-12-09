using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class HistoryReaderTests
{
    internal static async Task<(OpenRepository Open, RepositorySnapshot Snapshot)> ReadAsync(GitTestRepo repo, string? folder = null)
    {
        var (open, result) = await OpenRepository.OpenAsync(repo.Client, folder ?? repo.Path);
        Assert.True(result.Opened, result.Message);
        return (open!, await open!.RefreshAsync());
    }

    private static string[] Hashes(RepositorySnapshot snapshot) => [.. snapshot.Rows.Select(row => row.Hash)];

    [Fact]
    public async Task Merges_list_every_parent_and_every_commit_comes_below_its_children()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("first");
        repo.Run("checkout", "-q", "-b", "feature");
        var side = repo.Commit("side", "side.txt");
        repo.Run("checkout", "-q", "main");
        var main = repo.Commit("main work", "main.txt");
        var merge = repo.Merge("feature", "merge feature");

        var (_, snapshot) = await ReadAsync(repo);

        Assert.Equal([merge, main, side, first], Hashes(snapshot));
        Assert.Equal([main, side], snapshot.Rows[0].Parents);
        Assert.Equal(["main", "feature"], snapshot.References.References.Where(r => r.Kind == ReferenceKind.LocalBranch).Select(r => r.Name).OrderByDescending(n => n));
        Assert.Equal(0, snapshot.HeadRow);
    }

    [Fact]
    public async Task A_row_has_the_fields_of_its_commit_with_a_one_line_body_preview()
    {
        using var repo = new GitTestRepo();
        var hash = repo.Commit("the subject\n\nfirst line\nsecond line", at: GitTestRepo.At(5));

        var (_, snapshot) = await ReadAsync(repo);

        var row = Assert.Single(snapshot.Rows);
        Assert.Equal((RowKind.Commit, hash, "Test Author", "author@example.com"), (row.Kind, row.Hash, row.AuthorName, row.AuthorEmail));
        Assert.Equal(GitTestRepo.At(5), row.AuthorTime);
        Assert.Equal(GitTestRepo.At(5), row.CommitterTime);
        Assert.Equal("the subject", row.Subject);
        Assert.Equal("first line second line", row.BodyPreview);
        Assert.Empty(row.Parents);
    }

    [Fact]
    public async Task A_detached_head_commit_is_included_and_head_names_no_branch()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.Run("checkout", "-q", "--detach");
        var loose = repo.Commit("only on head", "loose.txt");

        var (_, snapshot) = await ReadAsync(repo);

        Assert.Equal(loose, snapshot.Rows[0].Hash);
        Assert.Null(snapshot.References.Head.Branch);
        Assert.Equal(loose, snapshot.References.Head.Hash);
        Assert.Equal(0, snapshot.HeadRow);
    }

    [Fact]
    public async Task A_repository_without_commits_has_no_rows()
    {
        using var repo = new GitTestRepo();

        var (_, snapshot) = await ReadAsync(repo);

        Assert.Empty(snapshot.Rows);
        Assert.False(snapshot.IncludesHead);
        Assert.Null(snapshot.HeadRow);
        Assert.Equal(1, snapshot.Version);
    }

    [Fact]
    public async Task A_new_branch_without_commits_still_shows_the_other_branches()
    {
        using var repo = new GitTestRepo();
        var hash = repo.Commit("one");
        repo.Run("checkout", "-q", "--orphan", "fresh");

        var (_, snapshot) = await ReadAsync(repo);

        Assert.Equal([hash], Hashes(snapshot));
        Assert.False(snapshot.IncludesHead);
    }

    [Fact]
    public async Task A_shallow_clone_shows_its_oldest_commit_without_parents()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.Commit("two");
        var top = repo.Commit("three");
        var clone = repo.Sibling("shallow");
        repo.RunIn(repo.Sibling(string.Empty), "clone", "-q", "--depth", "2", new Uri(repo.Path).AbsoluteUri, clone);

        var (_, snapshot) = await ReadAsync(repo, clone);

        Assert.Equal(2, snapshot.RowCount);
        Assert.Equal(top, snapshot.Rows[0].Hash);
        Assert.Empty(snapshot.Rows[1].Parents);
        Assert.False(snapshot.Layout.Rows[1].MissingParent);
    }

    [Fact]
    public async Task Non_ASCII_names_and_subjects_are_read_as_UTF8()
    {
        using var repo = new GitTestRepo();
        repo.Commit("Größe 日本語 ✓ 😀", authorName: "Zoë Łukasz", authorEmail: "zoë@example.com");

        var (_, snapshot) = await ReadAsync(repo);

        var row = snapshot.Rows[0];
        Assert.Equal("Größe 日本語 ✓ 😀", row.Subject);
        Assert.Equal("Zoë Łukasz", row.AuthorName);
        Assert.Equal("zoë@example.com", row.AuthorEmail);
    }

    [Fact]
    public async Task A_long_body_is_cut_to_the_preview_length_in_the_backend()
    {
        using var repo = new GitTestRepo();
        repo.Commit("subject\n\n" + new string('x', 500));

        var (_, snapshot) = await ReadAsync(repo);

        Assert.Equal(new string('x', HistoryReader.BodyPreviewLength), snapshot.Rows[0].BodyPreview);
    }

    [Fact]
    public async Task Notes_and_commits_only_reachable_from_them_are_left_out()
    {
        using var repo = new GitTestRepo();
        var hash = repo.Commit("one");
        repo.Run("notes", "add", "-m", "a private note", hash);

        var (_, snapshot) = await ReadAsync(repo);

        Assert.Equal([hash], Hashes(snapshot));
        Assert.DoesNotContain("note", snapshot.Rows[0].BodyPreview);
    }

    [Fact]
    public async Task A_stash_is_a_row_above_its_commit_with_only_that_commit_as_parent()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        repo.WriteFile("file.txt", "changed\n");
        var stash = repo.Stash("wip one", GitTestRepo.At(10));

        var (_, snapshot) = await ReadAsync(repo);

        Assert.Equal([stash, first], Hashes(snapshot));
        var row = snapshot.Rows[0];
        Assert.Equal((RowKind.Stash, "stash@{0}", "wip one"), (row.Kind, row.StashName, row.Subject[^"wip one".Length..]));
        Assert.Equal([first], row.Parents);
    }

    [Fact]
    public async Task Several_stashes_are_ordered_by_time_among_the_commits()
    {
        using var repo = new GitTestRepo();
        var c1 = repo.Commit("one");
        repo.WriteFile("file.txt", "first stash\n");
        var older = repo.Stash("older", GitTestRepo.At(1.5));
        repo.WriteFile("file.txt", "second stash\n");
        var newer = repo.Stash("newer", GitTestRepo.At(2.5));
        var c2 = repo.Commit("two");
        var c3 = repo.Commit("three");

        var (_, snapshot) = await ReadAsync(repo);

        Assert.Equal([c3, newer, c2, older, c1], Hashes(snapshot));
    }

    [Fact]
    public async Task A_stash_with_untracked_files_hides_its_extra_commits()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        repo.WriteFile("file.txt", "changed\n");
        repo.WriteFile("new.txt", "untracked\n");
        var stash = repo.Stash("with untracked", GitTestRepo.At(10), untracked: true);
        var index = repo.Run("rev-parse", "stash@{0}^2");
        var untracked = repo.Run("rev-parse", "stash@{0}^3");

        var (_, snapshot) = await ReadAsync(repo);

        Assert.Equal([stash, first], Hashes(snapshot));
        Assert.DoesNotContain(index, Hashes(snapshot));
        Assert.DoesNotContain(untracked, Hashes(snapshot));
        Assert.Equal([first], snapshot.Rows[0].Parents);
    }

    [Fact]
    public async Task A_stash_older_than_its_commit_still_goes_above_that_commit()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        var based = repo.Commit("two");
        repo.WriteFile("file.txt", "changed\n");
        var stash = repo.Stash("clock behind", GitTestRepo.At(-60));

        var (_, snapshot) = await ReadAsync(repo);

        Assert.Equal([stash, based, first], Hashes(snapshot));
    }
}
