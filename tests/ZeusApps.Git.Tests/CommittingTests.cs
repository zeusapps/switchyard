using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class CommittingTests
{
    /// <summary>The message exactly as the commit object stores it.</summary>
    private static async Task<string> MessageOfHeadAsync(GitTestRepo repo)
    {
        var commit = (await repo.Client.RunAsync(repo.Path, ["cat-file", "commit", "HEAD"])).StandardOutputText;
        return commit[(commit.IndexOf("\n\n", StringComparison.Ordinal) + 2)..];
    }

    private static void WriteHook(GitTestRepo repo, string name, string script)
    {
        var file = Path.Combine(repo.Path, ".git", "hooks", name);
        Directory.CreateDirectory(Path.GetDirectoryName(file)!);
        File.WriteAllText(file, "#!/bin/sh\n" + script + "\n");
        if (!OperatingSystem.IsWindows())
        {
            File.SetUnixFileMode(file, UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute);
        }
    }

    /// <summary>A client whose git has no author identity and is told not to guess one.</summary>
    private static GitClient ClientWithoutIdentity(GitTestRepo repo) => new(
        repo.Client.GitPath,
        environment: new Dictionary<string, string>
        {
            ["GIT_CONFIG_GLOBAL"] = repo.Sibling("empty.gitconfig"),
            ["GIT_CONFIG_NOSYSTEM"] = "1",
            ["GIT_CONFIG_COUNT"] = "1",
            ["GIT_CONFIG_KEY_0"] = "user.useConfigOnly",
            ["GIT_CONFIG_VALUE_0"] = "true",
        });

    [Fact]
    public async Task A_commit_holds_the_staged_files_only_and_leaves_the_rest_unstaged()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "a.txt", content: "a\n");
        repo.WriteFile("a.txt", "a2\n");
        repo.WriteFile("b.txt", "b\n");
        repo.WriteFile("c.txt", "c\n");
        repo.Run("add", "--", "a.txt", "b.txt");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var hash = await open.CommitAsync("Fix the parser", amend: false);

        Assert.Equal(repo.Run("rev-parse", "HEAD"), hash);
        Assert.Equal("Fix the parser\n", await MessageOfHeadAsync(repo));
        Assert.Equal("a.txt\nb.txt", repo.Run("show", "--name-only", "--format=", "HEAD").ReplaceLineEndings("\n"));
        Assert.Equal("c.txt", repo.Run("ls-files", "--others", "--exclude-standard"));
    }

    [Fact]
    public async Task The_first_commit_of_an_empty_repository_works()
    {
        using var repo = new GitTestRepo();
        repo.WriteFile("a.txt", "a\n");
        repo.Run("add", "--", "a.txt");
        var open = await ChangeTestSupport.OpenAsync(repo);

        await open.CommitAsync("First", amend: false);

        Assert.Equal("First\n", await MessageOfHeadAsync(repo));
    }

    [Fact]
    public async Task The_message_reaches_git_as_typed_with_quotes_a_leading_dash_paragraphs_and_non_ASCII_text()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.WriteFile("a.txt", "a\n");
        repo.Run("add", "--", "a.txt");
        var open = await ChangeTestSupport.OpenAsync(repo);
        const string message = "-n \"quoted\" and 'single' $HOME `tick` %s \\ \u00e9\u4e2d\ud83d\ude00\n\nSecond paragraph.\n#123 is not a comment line\n\n- a list item\n";

        await open.CommitAsync(message, amend: false);

        Assert.Equal(message, await MessageOfHeadAsync(repo));
    }

    [Fact]
    public async Task A_failing_pre_commit_hook_shows_its_message_and_commits_nothing()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        repo.WriteFile("a.txt", "a\n");
        repo.Run("add", "--", "a.txt");
        WriteHook(repo, "pre-commit", "echo 'the hook says no' >&2\nexit 1");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var failure = await Assert.ThrowsAsync<GitException>(() => open.CommitAsync("Try", amend: false));

        Assert.Contains("the hook says no", failure.Message);
        Assert.Equal(first, repo.Run("rev-parse", "HEAD"));
        Assert.Equal("a.txt", repo.Run("diff", "--cached", "--name-only"));
    }

    [Fact]
    public async Task A_hook_runs_with_standard_input_closed_and_does_not_block_the_commit()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.WriteFile("a.txt", "a\n");
        repo.Run("add", "--", "a.txt");
        WriteHook(repo, "pre-commit", "cat > /dev/null\nexit 0");
        var open = await ChangeTestSupport.OpenAsync(repo);

        await open.CommitAsync("Hooked", amend: false);

        Assert.Equal("Hooked\n", await MessageOfHeadAsync(repo));
    }

    [Fact]
    public async Task A_missing_author_identity_shows_git_s_message_and_commits_nothing()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.WriteFile("a.txt", "a\n");
        repo.Run("add", "--", "a.txt");
        var (open, result) = await OpenRepository.OpenAsync(ClientWithoutIdentity(repo), repo.Path);
        Assert.True(result.Opened, result.Message);

        var failure = await Assert.ThrowsAsync<GitException>(() => open!.CommitAsync("Try", amend: false));

        Assert.Contains("identity", failure.Message, StringComparison.OrdinalIgnoreCase);
        Assert.Equal("one\n", await MessageOfHeadAsync(repo));
    }

    [Fact]
    public async Task Amending_without_staged_changes_replaces_only_the_message()
    {
        using var repo = new GitTestRepo();
        repo.Commit("zero", "z.txt");
        repo.Commit("old message", "a.txt");
        var tree = repo.Run("rev-parse", "HEAD^{tree}");
        var parent = repo.Run("rev-parse", "HEAD~1");
        var open = await ChangeTestSupport.OpenAsync(repo);

        await open.CommitAsync("new message", amend: true);

        Assert.Equal("new message\n", await MessageOfHeadAsync(repo));
        Assert.Equal(tree, repo.Run("rev-parse", "HEAD^{tree}"));
        Assert.Equal(parent, repo.Run("rev-parse", "HEAD~1"));
        Assert.Equal("2", repo.Run("rev-list", "--count", "HEAD"));
    }

    [Fact]
    public async Task Amending_with_staged_changes_adds_them_to_the_last_commit()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "a.txt");
        repo.WriteFile("b.txt", "b\n");
        repo.Run("add", "--", "b.txt");
        var open = await ChangeTestSupport.OpenAsync(repo);

        await open.CommitAsync("one again", amend: true);

        Assert.Equal("a.txt\nb.txt", repo.Run("show", "--name-only", "--format=", "HEAD").ReplaceLineEndings("\n"));
        Assert.Equal("1", repo.Run("rev-list", "--count", "HEAD"));
    }

    [Fact]
    public async Task Committing_needs_a_message_and_something_staged_but_amending_does_not_need_staged_changes()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var open = await ChangeTestSupport.OpenAsync(repo);

        await Assert.ThrowsAsync<WriteRefusedException>(() => open.CommitAsync("nothing staged", amend: false));
        repo.WriteFile("a.txt", "a\n");
        repo.Run("add", "--", "a.txt");
        await Assert.ThrowsAsync<WriteRefusedException>(() => open.CommitAsync("  \n", amend: false));
        Assert.Equal("one\n", await MessageOfHeadAsync(repo));
    }

    [Fact]
    public async Task Amending_is_refused_before_the_first_commit_and_while_head_is_detached()
    {
        using var repo = new GitTestRepo();
        var open = await ChangeTestSupport.OpenAsync(repo);
        await Assert.ThrowsAsync<WriteRefusedException>(() => open.CommitAsync("x", amend: true));

        repo.Commit("one");
        repo.Commit("two");
        repo.Run("checkout", "-q", "--detach", "HEAD~1");

        var state = await open.ReadCommitStateAsync();
        Assert.True(state.Detached);
        await Assert.ThrowsAsync<WriteRefusedException>(() => open.CommitAsync("x", amend: true));
    }

    [Fact]
    public async Task The_pushed_check_names_the_remote_branches_that_contain_head_and_a_rewritten_head_is_not_pushed()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var bare = repo.Sibling("remote.git");
        repo.RunIn(repo.Path, "init", "-q", "--bare", bare);
        repo.Run("remote", "add", "origin", bare);
        var open = await ChangeTestSupport.OpenAsync(repo);
        Assert.Empty(await open.ReadPushedAsync());

        repo.Run("push", "-q", "-u", "origin", "main");
        Assert.Equal(["origin/main"], await open.ReadPushedAsync());

        await open.CommitAsync("rewritten", amend: true);
        Assert.Empty(await open.ReadPushedAsync());
    }

    [Fact]
    public async Task The_pushed_check_is_empty_before_the_first_commit()
    {
        using var repo = new GitTestRepo();
        var open = await ChangeTestSupport.OpenAsync(repo);

        Assert.Empty(await open.ReadPushedAsync());
    }

    [Fact]
    public async Task A_commit_during_a_merge_is_refused_and_the_prepared_message_comes_without_git_s_comments()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base", "a.txt", content: "a\n");
        repo.Run("checkout", "-q", "-b", "other");
        repo.Commit("on other", "b.txt");
        repo.Run("checkout", "-q", "main");
        repo.Commit("on main", "c.txt");
        repo.Run("merge", "--no-commit", "--no-ff", "other");
        File.WriteAllText(Path.Combine(repo.Path, ".git", "MERGE_MSG"), "Merge branch 'other'\n\n# Conflicts:\n#\ta.txt\n");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var state = await open.ReadCommitStateAsync();
        var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => open.CommitAsync("Merge", amend: false));

        Assert.Equal("merge", state.InProgress);
        Assert.Equal("Merge branch 'other'", state.PreparedMessage);
        Assert.Contains("merge", refused.Message);
        Assert.Equal("on main\n", await MessageOfHeadAsync(repo));
    }

    [Theory]
    [InlineData("CHERRY_PICK_HEAD", "cherry-pick")]
    [InlineData("REVERT_HEAD", "revert")]
    [InlineData("rebase-merge/", "rebase")]
    [InlineData("rebase-apply/", "rebase")]
    public async Task A_cherry_pick_a_revert_and_a_rebase_in_progress_are_recognized_and_refuse_a_commit(string marker, string name)
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.WriteFile("a.txt", "a\n");
        repo.Run("add", "--", "a.txt");
        var git = Path.Combine(repo.Path, ".git", marker.TrimEnd('/'));
        if (marker.EndsWith('/'))
        {
            Directory.CreateDirectory(git);
        }
        else
        {
            File.WriteAllText(git, repo.Run("rev-parse", "HEAD") + "\n");
        }

        var open = await ChangeTestSupport.OpenAsync(repo);

        Assert.Equal(name, (await open.ReadCommitStateAsync()).InProgress);
        await Assert.ThrowsAsync<WriteRefusedException>(() => open.CommitAsync("x", amend: false));
    }

    [Fact]
    public async Task A_squash_prepares_a_message_and_is_not_in_progress()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base", "a.txt", content: "a\n");
        repo.Run("checkout", "-q", "-b", "other");
        repo.Commit("squash me", "b.txt");
        repo.Run("checkout", "-q", "main");
        repo.Run("merge", "--squash", "other");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var state = await open.ReadCommitStateAsync();
        await open.CommitAsync(state.PreparedMessage!, amend: false);

        Assert.Null(state.InProgress);
        Assert.StartsWith("Squashed commit of the following:", state.PreparedMessage);
        Assert.Contains("squash me", await MessageOfHeadAsync(repo));
    }

    [Fact]
    public async Task The_state_has_the_last_message_and_no_prepared_one_in_a_plain_repository()
    {
        using var repo = new GitTestRepo();
        repo.Commit("subject line\n\nbody text");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var state = await open.ReadCommitStateAsync();

        Assert.Equal((null, true, false, null), (state.InProgress, state.HasCommit, state.Detached, state.PreparedMessage));
        Assert.Equal("subject line\n\nbody text", state.LastMessage);
    }
}
