using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class StashWriteTests
{
    private static string ReadFile(GitTestRepo repo, string name) => File.ReadAllText(Path.Combine(repo.Path, name));

    private static GitTestRepo WithChanges()
    {
        var repo = new GitTestRepo();
        repo.Commit("one", "a.txt", content: "a\n");
        repo.Commit("two", "b.txt", content: "b\n");
        repo.WriteFile(".gitignore", "ignored.txt\n");
        repo.Run("add", ".gitignore");
        repo.CommitStaged("ignore");
        repo.WriteFile("a.txt", "modified\n");
        repo.WriteFile("b.txt", "staged\n");
        repo.Run("add", "b.txt");
        repo.WriteFile("fresh.txt", "untracked\n");
        repo.WriteFile("ignored.txt", "ignored\n");
        return repo;
    }

    [Fact]
    public async Task Stash_takes_modified_staged_and_untracked_files_and_leaves_ignored_ones()
    {
        using var repo = WithChanges();
        var open = await ChangeTestSupport.OpenAsync(repo);

        await open.StashAsync(null);

        Assert.Equal(string.Empty, repo.Run("status", "--porcelain"));
        Assert.Equal("a\n", ReadFile(repo, "a.txt"));
        Assert.False(File.Exists(Path.Combine(repo.Path, "fresh.txt")));
        Assert.True(File.Exists(Path.Combine(repo.Path, "ignored.txt")));
        Assert.Single(repo.Run("stash", "list").ReplaceLineEndings("\n").Split('\n'));
    }

    [Fact]
    public async Task Stash_with_a_message_lists_it_and_a_clean_working_tree_is_refused()
    {
        using var repo = WithChanges();
        var open = await ChangeTestSupport.OpenAsync(repo);

        await open.StashAsync("half-done login");
        var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => open.StashAsync(null));

        Assert.Contains("half-done login", repo.Run("stash", "list"));
        Assert.Contains("no changes", refused.Message);
    }

    [Fact]
    public async Task Pop_brings_everything_back_and_removes_the_stash_while_apply_and_an_older_stash_keep_theirs()
    {
        using var repo = WithChanges();
        var open = await ChangeTestSupport.OpenAsync(repo);
        await open.StashAsync("older");
        repo.WriteFile("c.txt", "second stash\n");
        await open.StashAsync("newer");
        var older = repo.Run("rev-parse", "stash@{1}");
        var newest = repo.Run("rev-parse", "stash@{0}");

        await open.StashActionAsync("apply", 1, older);
        Assert.Equal("modified\n", ReadFile(repo, "a.txt"));
        Assert.Equal("untracked\n", ReadFile(repo, "fresh.txt"));
        Assert.Equal(2, repo.Run("stash", "list").ReplaceLineEndings("\n").Split('\n').Length);

        repo.Run("reset", "-q", "--hard");
        repo.Run("clean", "-fdq");
        await open.StashActionAsync("pop", 0, newest);
        Assert.Equal("second stash\n", ReadFile(repo, "c.txt"));
        Assert.Single(repo.Run("stash", "list").ReplaceLineEndings("\n").Split('\n'));
    }

    [Fact]
    public async Task Drop_removes_only_the_chosen_stash()
    {
        using var repo = WithChanges();
        var open = await ChangeTestSupport.OpenAsync(repo);
        await open.StashAsync("keep");
        repo.WriteFile("c.txt", "x\n");
        await open.StashAsync("drop me");

        await open.StashActionAsync("drop", 0, repo.Run("rev-parse", "stash@{0}"));

        var list = repo.Run("stash", "list");
        Assert.Contains("keep", list);
        Assert.DoesNotContain("drop me", list);
    }

    [Fact]
    public async Task A_conflict_on_pop_shows_git_s_message_and_keeps_the_stash()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "a.txt", content: "base\n");
        repo.WriteFile("a.txt", "stashed change\n");
        var open = await ChangeTestSupport.OpenAsync(repo);
        await open.StashAsync(null);
        repo.Commit("other", "a.txt", content: "committed change\n");
        var hash = repo.Run("rev-parse", "stash@{0}");

        var failure = await Assert.ThrowsAsync<GitException>(() => open.StashActionAsync("pop", 0, hash));

        Assert.Contains("a.txt", failure.Message);
        Assert.Equal(hash, repo.Run("rev-parse", "stash@{0}"));
        Assert.Contains("UU", repo.Run("status", "--porcelain"));
    }

    [Fact]
    public async Task A_stash_made_in_between_makes_the_guard_refuse_and_nothing_is_applied()
    {
        using var repo = WithChanges();
        var open = await ChangeTestSupport.OpenAsync(repo);
        await open.StashAsync("first");
        var shown = repo.Run("rev-parse", "stash@{0}");
        repo.WriteFile("terminal.txt", "from a terminal\n");
        repo.Run("stash", "push", "-q", "-u", "-m", "terminal");

        var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => open.StashActionAsync("pop", 0, shown));

        Assert.Equal("The stashes changed; look again.", refused.Message);
        Assert.Equal(2, repo.Run("stash", "list").ReplaceLineEndings("\n").Split('\n').Length);
        Assert.False(File.Exists(Path.Combine(repo.Path, "terminal.txt")));
    }
}
