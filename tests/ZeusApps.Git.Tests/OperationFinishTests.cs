using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>Continue, abort and mark resolved with the marker check (decisions 3 and 5 of step 10).</summary>
public sealed class OperationFinishTests
{
    private static async Task<OpenRepository> StartedAsync(GitTestRepo repo, IntegrationKind kind)
    {
        var open = await ChangeTestSupport.OpenAsync(repo);
        var result = await open.IntegrateAsync(IntegrationTestSupport.Request(repo, kind, "feature", "main"));
        Assert.True(result.Conflicts);
        return open;
    }

    private static void Resolve(GitTestRepo repo, string content)
    {
        repo.WriteFile("f.txt", content);
        repo.Run("add", "--", "f.txt");
    }

    [Fact]
    public async Task Continue_finishes_a_merge_with_git_s_prepared_message_and_no_editor()
    {
        using var repo = IntegrationTestSupport.Conflicting();
        var marker = repo.Sibling("editor-ran");
        repo.Run("config", "core.editor", $"touch '{RemoteTestSupport.ForShell(marker)}'");
        var open = await StartedAsync(repo, IntegrationKind.Merge);
        Resolve(repo, "resolved\n");

        var result = await open.ContinueOperationAsync();

        Assert.False(result.Conflicts);
        Assert.Equal(2, IntegrationTestSupport.Parents(repo, "HEAD"));
        Assert.Equal("Merge branch 'feature'", repo.Run("log", "-1", "--format=%B").Trim());
        Assert.Equal("resolved\n", File.ReadAllText(Path.Combine(repo.Path, "f.txt")));
        Assert.Null(await open.ReadOperationAsync());
        Assert.False(File.Exists(marker));
    }

    [Fact]
    public async Task Continue_works_when_the_configured_editor_does_not_exist()
    {
        using var repo = IntegrationTestSupport.Conflicting();
        repo.Run("config", "core.editor", "no-such-editor-program");
        repo.Run("config", "sequence.editor", "no-such-editor-program");
        var open = await StartedAsync(repo, IntegrationKind.Rebase);
        Resolve(repo, "resolved\n");

        var result = await open.ContinueOperationAsync();

        Assert.False(result.Conflicts);
        Assert.Null(await open.ReadOperationAsync());
        Assert.Equal("feature 1", IntegrationTestSupport.Subject(repo, "HEAD"));
    }

    [Fact]
    public async Task Continue_replays_a_rebase_through_two_conflicts_and_ends_on_the_rebased_branch()
    {
        using var repo = IntegrationTestSupport.Conflicting(featureCommits: 2);
        var marker = repo.Sibling("editor-ran");
        repo.Run("config", "core.editor", $"touch '{RemoteTestSupport.ForShell(marker)}'");
        var open = await StartedAsync(repo, IntegrationKind.Rebase);
        Resolve(repo, "resolved one\n");

        var second = await open.ContinueOperationAsync();
        var middle = await open.ReadOperationAsync();
        Resolve(repo, "resolved two\n");
        var last = await open.ContinueOperationAsync();

        Assert.True(second.Conflicts);
        Assert.Equal(1, second.Conflicted);
        Assert.Equal(2, middle!.Step);
        Assert.False(last.Conflicts);
        Assert.Null(await open.ReadOperationAsync());
        Assert.Equal("feature", repo.Run("branch", "--show-current"));
        Assert.Equal(["feature 2", "feature 1", "main change"], repo.Run("log", "-3", "--format=%s").Split('\n').Select(line => line.Trim()));
        Assert.Equal("resolved two\n", File.ReadAllText(Path.Combine(repo.Path, "f.txt")));
        Assert.False(File.Exists(marker));
    }

    [Theory]
    [InlineData(IntegrationKind.Merge)]
    [InlineData(IntegrationKind.Rebase)]
    public async Task Continue_is_refused_while_files_are_conflicted_and_nothing_changes(IntegrationKind kind)
    {
        using var repo = IntegrationTestSupport.Conflicting();
        var open = await StartedAsync(repo, kind);
        var head = repo.Run("rev-parse", "HEAD");

        var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => open.ContinueOperationAsync());

        Assert.Equal("One file is still conflicted.", refused.Message);
        Assert.Equal(head, repo.Run("rev-parse", "HEAD"));
        Assert.NotNull(await open.ReadOperationAsync());
    }

    [Fact]
    public async Task Continue_and_abort_without_an_operation_are_refused()
    {
        using var repo = IntegrationTestSupport.Conflicting();
        var open = await ChangeTestSupport.OpenAsync(repo);

        var cont = await Assert.ThrowsAsync<WriteRefusedException>(() => open.ContinueOperationAsync());
        var abort = await Assert.ThrowsAsync<WriteRefusedException>(() => open.AbortOperationAsync());

        Assert.Equal("No merge or rebase is in progress.", cont.Message);
        Assert.Equal(cont.Message, abort.Message);
    }

    [Theory]
    [InlineData(IntegrationKind.Merge)]
    [InlineData(IntegrationKind.Rebase)]
    public async Task Abort_returns_the_branch_and_its_files_to_where_they_were(IntegrationKind kind)
    {
        using var repo = IntegrationTestSupport.Conflicting();
        var main = repo.Run("rev-parse", "main");
        var feature = repo.Run("rev-parse", "feature");
        var open = await StartedAsync(repo, kind);
        Resolve(repo, "half way\n");

        await open.AbortOperationAsync();

        Assert.Null(await open.ReadOperationAsync());
        Assert.Equal(main, repo.Run("rev-parse", "main"));
        Assert.Equal(feature, repo.Run("rev-parse", "feature"));
        Assert.Equal(kind == IntegrationKind.Merge ? "main" : "feature", repo.Run("branch", "--show-current"));
        Assert.Equal(string.Empty, repo.Run("status", "--porcelain"));
        Assert.Equal(kind == IntegrationKind.Merge ? "main\n" : "feature 1\n", File.ReadAllText(Path.Combine(repo.Path, "f.txt")));
    }

    [Fact]
    public async Task Mark_resolved_stages_a_file_without_markers_and_asks_first_when_markers_remain()
    {
        using var repo = IntegrationTestSupport.Conflicting();
        var open = await StartedAsync(repo, IntegrationKind.Merge);

        var asked = await Assert.ThrowsAsync<WriteRefusedException>(() => open.MarkResolvedAsync("f.txt", force: false));
        var stillConflicted = (await open.ReadOperationAsync())!.Conflicted;
        await open.MarkResolvedAsync("f.txt", force: true);
        var afterForce = (await open.ReadOperationAsync())!.Conflicted;

        Assert.True(asked.Markers);
        Assert.True(asked.MayForce);
        Assert.Equal(1, stillConflicted);
        Assert.Equal(0, afterForce);
    }

    [Theory]
    [InlineData("<<<<<<< HEAD\n")]
    [InlineData("a\n=======\nb\n")]
    [InlineData("a\r\n>>>>>>> feature\r\n")]
    public async Task Each_kind_of_marker_line_is_found_and_text_that_only_looks_similar_is_not(string content)
    {
        using var repo = IntegrationTestSupport.Conflicting();
        var open = await StartedAsync(repo, IntegrationKind.Merge);
        repo.WriteFile("f.txt", content);

        var asked = await Assert.ThrowsAsync<WriteRefusedException>(() => open.MarkResolvedAsync("f.txt", force: false));
        repo.WriteFile("f.txt", "<<<<<<<<< not a marker\n== also not\n    ======= indented\n>>>>>>>x\n");
        await open.MarkResolvedAsync("f.txt", force: false);

        Assert.True(asked.Markers);
        Assert.Equal(0, (await open.ReadOperationAsync())!.Conflicted);
        Assert.Contains("M  f.txt", repo.Run("status", "--porcelain"));
    }

    [Fact]
    public async Task A_conflicted_binary_file_is_not_searched_for_markers()
    {
        using var repo = new GitTestRepo();
        File.WriteAllBytes(Path.Combine(repo.Path, "image.bin"), [0, 1, 2]);
        repo.Run("add", "--", "image.bin");
        repo.CommitStaged("base");
        repo.Run("switch", "-q", "-c", "feature");
        File.WriteAllBytes(Path.Combine(repo.Path, "image.bin"), [0, 1, 3]);
        repo.Run("commit", "-q", "-am", "feature image");
        repo.Run("switch", "-q", "main");
        File.WriteAllBytes(Path.Combine(repo.Path, "image.bin"), [0, 1, 4]);
        repo.Run("commit", "-q", "-am", "main image");
        var open = await StartedAsync(repo, IntegrationKind.Merge);
        // The chosen version holds a line that looks like a marker, but the file is binary.
        File.WriteAllBytes(Path.Combine(repo.Path, "image.bin"), [0, .. "<<<<<<< x\n"u8.ToArray()]);

        await open.MarkResolvedAsync("image.bin", force: false);

        Assert.Equal(0, (await open.ReadOperationAsync())!.Conflicted);
    }

    [Fact]
    public async Task Mark_resolved_refuses_a_file_that_is_not_conflicted_and_a_path_outside_the_repository()
    {
        using var repo = IntegrationTestSupport.Conflicting();
        var open = await StartedAsync(repo, IntegrationKind.Merge);

        var clean = await Assert.ThrowsAsync<WriteRefusedException>(() => open.MarkResolvedAsync("own1.txt", force: true));
        await Assert.ThrowsAsync<ArgumentException>(() => open.MarkResolvedAsync("../outside.txt", force: true));

        Assert.Equal("That file is not conflicted; look again.", clean.Message);
    }
}
