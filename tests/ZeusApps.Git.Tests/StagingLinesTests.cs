using System.Text;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class StagingLinesTests
{
    private static readonly Encoding Utf8 = new UTF8Encoding(false);

    private static async Task<FileDiff> ShownAsync(OpenRepository open, ChangeTarget target, string path) =>
        await open.ReadFileDiffAsync(target, path);

    /// <summary>The indexes of the changed lines that the picker accepts, given a kind and a text.</summary>
    private static int[] Pick(FileDiff diff, Func<char, string, bool> accept) =>
        [.. Enumerable.Range(0, diff.Kinds.Length).Where(i => diff.Kinds[i] != ' ' && accept(diff.Kinds[i], diff.Lines[i]))];

    private static async Task ApplyAsync(OpenRepository open, LineAction action, FileDiff shown, int[] lines, string? oldPath = null) =>
        await open.ApplyLinesAsync(action, shown.Path, oldPath, PatchGuard.Hash(shown)!, lines);

    private static async Task<string> IndexAsync(GitTestRepo repo, string path) =>
        (await repo.Client.RunAsync(repo.Path, ["show", ":" + path])).StandardOutputText;

    private static string Worktree(GitTestRepo repo, string path) => Utf8.GetString(File.ReadAllBytes(Path.Combine(repo.Path, path)));

    private static void Write(GitTestRepo repo, string path, string content) => File.WriteAllBytes(Path.Combine(repo.Path, path), Utf8.GetBytes(content));

    private static string Numbered(int count, Func<int, string> text) => string.Concat(Enumerable.Range(1, count).Select(i => text(i) + "\n"));

    [Fact]
    public async Task One_hunk_of_two_is_staged_and_the_other_stays_unstaged()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "f.txt", content: Numbered(20, i => "line " + i));
        Write(repo, "f.txt", Numbered(20, i => i == 2 ? "second" : i == 19 ? "nineteenth" : "line " + i));
        var open = await ChangeTestSupport.OpenAsync(repo);
        var shown = await ShownAsync(open, ChangeTarget.Unstaged, "f.txt");

        await ApplyAsync(open, LineAction.Stage, shown, Pick(shown, (_, text) => text is "line 19" or "nineteenth"));

        Assert.Equal(Numbered(20, i => i == 19 ? "nineteenth" : "line " + i), await IndexAsync(repo, "f.txt"));
        var unstaged = await ShownAsync(open, ChangeTarget.Unstaged, "f.txt");
        Assert.Equal(["line 2", "second"], Pick(unstaged, (_, _) => true).Select(i => unstaged.Lines[i]));
        Assert.Equal(Numbered(20, i => i == 2 ? "second" : i == 19 ? "nineteenth" : "line " + i), Worktree(repo, "f.txt"));
    }

    [Fact]
    public async Task Chosen_lines_of_a_replacement_stage_only_that_pair()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "f.txt", content: "a\nb\nc\n");
        Write(repo, "f.txt", "A\nB\nC\n");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var shown = await ShownAsync(open, ChangeTarget.Unstaged, "f.txt");

        await ApplyAsync(open, LineAction.Stage, shown, Pick(shown, (_, text) => text is "a" or "A"));

        Assert.Equal("A\nb\nc\n", await IndexAsync(repo, "f.txt"));
        Assert.Equal("A\nB\nC\n", Worktree(repo, "f.txt"));
    }

    [Fact]
    public async Task Unstaging_one_line_leaves_it_in_the_working_tree_and_the_rest_staged()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "f.txt", content: "a\nb\n");
        Write(repo, "f.txt", "a\nnew 1\nb\nnew 2\n");
        repo.Run("add", "--", "f.txt");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var shown = await ShownAsync(open, ChangeTarget.Staged, "f.txt");

        await ApplyAsync(open, LineAction.Unstage, shown, Pick(shown, (_, text) => text == "new 2"));

        Assert.Equal("a\nnew 1\nb\n", await IndexAsync(repo, "f.txt"));
        Assert.Equal("a\nnew 1\nb\nnew 2\n", Worktree(repo, "f.txt"));
        var unstaged = await ShownAsync(open, ChangeTarget.Unstaged, "f.txt");
        Assert.Equal(["new 2"], Pick(unstaged, (_, _) => true).Select(i => unstaged.Lines[i]));
    }

    [Fact]
    public async Task Unstaging_a_removed_line_brings_the_line_back_in_the_index_only()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "f.txt", content: "a\nb\nc\nd\n");
        Write(repo, "f.txt", "a\nc\n");
        repo.Run("add", "--", "f.txt");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var shown = await ShownAsync(open, ChangeTarget.Staged, "f.txt");

        await ApplyAsync(open, LineAction.Unstage, shown, Pick(shown, (_, text) => text == "d"));

        Assert.Equal("a\nc\nd\n", await IndexAsync(repo, "f.txt"));
        Assert.Equal("a\nc\n", Worktree(repo, "f.txt"));
    }

    [Fact]
    public async Task Discarding_two_lines_removes_only_them_from_the_working_tree()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "f.txt", content: "a\nb\nc\n");
        Write(repo, "f.txt", "a\nx\nb\ny\nz\nc\nB\n");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var shown = await ShownAsync(open, ChangeTarget.Unstaged, "f.txt");

        await ApplyAsync(open, LineAction.Discard, shown, Pick(shown, (_, text) => text is "x" or "z"));

        Assert.Equal("a\nb\ny\nc\nB\n", Worktree(repo, "f.txt"));
        Assert.Equal("a\nb\nc\n", await IndexAsync(repo, "f.txt"));
    }

    [Fact]
    public async Task Discarding_a_removed_line_puts_it_back_in_the_working_tree()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "f.txt", content: "a\nb\nc\n");
        Write(repo, "f.txt", "a\nC\n");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var shown = await ShownAsync(open, ChangeTarget.Unstaged, "f.txt");

        await ApplyAsync(open, LineAction.Discard, shown, Pick(shown, (_, text) => text == "b"));

        Assert.Equal("a\nb\nC\n", Worktree(repo, "f.txt"));
    }

    [Fact]
    public async Task A_file_that_changed_since_it_was_shown_is_refused_and_nothing_is_written()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "f.txt", content: "a\nb\n");
        Write(repo, "f.txt", "a\nB\n");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var shown = await ShownAsync(open, ChangeTarget.Unstaged, "f.txt");
        Write(repo, "f.txt", "a\nB\nextra\n");

        var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => ApplyAsync(open, LineAction.Stage, shown, Pick(shown, (_, _) => true)));

        Assert.Equal("The file changed; look again.", refused.Message);
        Assert.Equal("a\nb\n", await IndexAsync(repo, "f.txt"));
        Assert.Equal("a\nB\nextra\n", Worktree(repo, "f.txt"));
    }

    [Fact]
    public async Task A_file_with_no_changes_left_is_refused_as_changed()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "f.txt", content: "a\nb\n");
        Write(repo, "f.txt", "a\nB\n");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var shown = await ShownAsync(open, ChangeTarget.Unstaged, "f.txt");
        Write(repo, "f.txt", "a\nb\n");

        await Assert.ThrowsAsync<WriteRefusedException>(() => ApplyAsync(open, LineAction.Stage, shown, Pick(shown, (_, _) => true)));
    }

    [Fact]
    public async Task A_line_number_that_is_not_a_changed_line_is_refused()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "f.txt", content: "a\nb\n");
        Write(repo, "f.txt", "a\nB\n");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var shown = await ShownAsync(open, ChangeTarget.Unstaged, "f.txt");
        var context = shown.Kinds.IndexOf(' ');

        await Assert.ThrowsAsync<WriteRefusedException>(() => ApplyAsync(open, LineAction.Stage, shown, [context]));
        await Assert.ThrowsAsync<WriteRefusedException>(() => ApplyAsync(open, LineAction.Stage, shown, [99]));
        await Assert.ThrowsAsync<WriteRefusedException>(() => ApplyAsync(open, LineAction.Stage, shown, []));
    }

    [Fact]
    public async Task Line_endings_are_kept_for_crlf_and_for_a_file_with_mixed_endings()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "crlf.txt", content: "a\r\nb\r\nc\r\n");
        repo.Commit("two", "mixed.txt", content: "a\r\nb\nc\r\nd\n");
        Write(repo, "crlf.txt", "A\r\nb\r\nC\r\n");
        Write(repo, "mixed.txt", "a\r\nB\nc\r\nD\n");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var crlf = await ShownAsync(open, ChangeTarget.Unstaged, "crlf.txt");
        await ApplyAsync(open, LineAction.Stage, crlf, Pick(crlf, (_, text) => text is "a" or "A"));
        var mixed = await ShownAsync(open, ChangeTarget.Unstaged, "mixed.txt");
        await ApplyAsync(open, LineAction.Stage, mixed, Pick(mixed, (_, text) => text is "b" or "B"));

        Assert.Equal("A\r\nb\r\nc\r\n", await IndexAsync(repo, "crlf.txt"));
        Assert.Equal("a\r\nB\nc\r\nd\n", await IndexAsync(repo, "mixed.txt"));
        Assert.Equal("A\r\nb\r\nC\r\n", Worktree(repo, "crlf.txt"));
    }

    [Fact]
    public async Task A_missing_final_newline_stays_missing_where_it_was()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "f.txt", content: "a\nb\nc");
        Write(repo, "f.txt", "A\nb\nC");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var shown = await ShownAsync(open, ChangeTarget.Unstaged, "f.txt");

        await ApplyAsync(open, LineAction.Stage, shown, Pick(shown, (_, text) => text is "a" or "A"));
        Assert.Equal("A\nb\nc", await IndexAsync(repo, "f.txt"));

        var rest = await ShownAsync(open, ChangeTarget.Unstaged, "f.txt");
        await ApplyAsync(open, LineAction.Stage, rest, Pick(rest, (_, _) => true));
        Assert.Equal("A\nb\nC", await IndexAsync(repo, "f.txt"));
        Assert.Equal(string.Empty, repo.Run("diff", "--name-only"));
    }

    [Fact]
    public async Task A_final_newline_that_is_added_can_be_unstaged_with_its_line()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "f.txt", content: "a\nb");
        Write(repo, "f.txt", "a\nb\n");
        repo.Run("add", "--", "f.txt");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var shown = await ShownAsync(open, ChangeTarget.Staged, "f.txt");

        await ApplyAsync(open, LineAction.Unstage, shown, Pick(shown, (_, _) => true));

        Assert.Equal("a\nb", await IndexAsync(repo, "f.txt"));
    }

    [Fact]
    public async Task Non_ASCII_text_and_bytes_that_are_not_UTF8_survive_staging_unchanged()
    {
        using var repo = new GitTestRepo();
        var latin = new byte[] { (byte)'k', 0xE9, (byte)'\n', (byte)'x', (byte)'\n' };
        File.WriteAllBytes(Path.Combine(repo.Path, "l.txt"), latin);
        repo.Run("add", "--", "l.txt");
        repo.CommitStaged("latin");
        repo.Commit("two", "u.txt", content: "caf\u00e9\n\u4e2d\u6587\n");
        File.WriteAllBytes(Path.Combine(repo.Path, "l.txt"), [(byte)'k', 0xE9, (byte)'\n', (byte)'y', (byte)'\n']);
        Write(repo, "u.txt", "caf\u00e9\n\u65e5\u672c\n");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var u = await ShownAsync(open, ChangeTarget.Unstaged, "u.txt");
        await ApplyAsync(open, LineAction.Stage, u, Pick(u, (_, _) => true));
        var l = await ShownAsync(open, ChangeTarget.Unstaged, "l.txt");
        await ApplyAsync(open, LineAction.Stage, l, Pick(l, (_, _) => true));

        Assert.Equal("caf\u00e9\n\u65e5\u672c\n", await IndexAsync(repo, "u.txt"));
        var staged = await repo.Client.RunAsync(repo.Path, ["cat-file", "blob", ":l.txt"]);
        Assert.Equal(new byte[] { (byte)'k', 0xE9, (byte)'\n', (byte)'y', (byte)'\n' }, staged.StandardOutput);
    }

    [Fact]
    public async Task A_file_that_is_new_in_the_index_can_give_back_some_of_its_added_lines()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        Write(repo, "new.txt", "a\nb\nc\n");
        repo.Run("add", "--", "new.txt");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var shown = await ShownAsync(open, ChangeTarget.Staged, "new.txt");

        await ApplyAsync(open, LineAction.Unstage, shown, Pick(shown, (_, text) => text == "b"));

        Assert.Equal("a\nc\n", await IndexAsync(repo, "new.txt"));
        Assert.Equal("a\nb\nc\n", Worktree(repo, "new.txt"));
        Assert.Equal("A\tnew.txt", repo.Run("diff", "--cached", "--name-status"));
    }

    [Fact]
    public async Task All_added_lines_of_a_new_file_take_it_out_of_the_index_again_even_before_the_first_commit()
    {
        using var repo = new GitTestRepo();
        Write(repo, "new.txt", "a\nb\n");
        repo.Run("add", "--", "new.txt");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var shown = await ShownAsync(open, ChangeTarget.Staged, "new.txt");

        await ApplyAsync(open, LineAction.Unstage, shown, Pick(shown, (_, _) => true));

        Assert.Equal(string.Empty, repo.Run("ls-files"));
        Assert.Equal("a\nb\n", Worktree(repo, "new.txt"));
    }

    [Fact]
    public async Task Some_lines_of_a_deleted_file_are_refused_and_all_of_them_stage_the_deletion()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "f.txt", content: "a\nb\n");
        File.Delete(Path.Combine(repo.Path, "f.txt"));
        var open = await ChangeTestSupport.OpenAsync(repo);
        var shown = await ShownAsync(open, ChangeTarget.Unstaged, "f.txt");

        await Assert.ThrowsAsync<WriteRefusedException>(() => ApplyAsync(open, LineAction.Stage, shown, Pick(shown, (_, text) => text == "a")));
        await ApplyAsync(open, LineAction.Stage, shown, Pick(shown, (_, _) => true));

        Assert.Equal("D\tf.txt", repo.Run("diff", "--cached", "--name-status"));
    }

    [Fact]
    public async Task Lines_of_a_renamed_or_an_untracked_file_are_refused()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "old.txt", content: "one\ntwo\nthree\nfour\n");
        File.Move(Path.Combine(repo.Path, "old.txt"), Path.Combine(repo.Path, "new.txt"));
        Write(repo, "new.txt", "one\ntwo\nthree\nfour\nfive\n");
        repo.Run("add", "--", "old.txt", "new.txt");
        Write(repo, "fresh.txt", "x\n");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var renamed = await open.ReadFileDiffAsync(ChangeTarget.Staged, "new.txt", "old.txt");
        var fresh = await ShownAsync(open, ChangeTarget.Unstaged, "fresh.txt");

        await Assert.ThrowsAsync<WriteRefusedException>(() => ApplyAsync(open, LineAction.Unstage, renamed, Pick(renamed, (_, _) => true), "old.txt"));
        await Assert.ThrowsAsync<WriteRefusedException>(() => ApplyAsync(open, LineAction.Stage, fresh, Pick(fresh, (_, _) => true)));
    }

    [Fact]
    public async Task A_name_with_spaces_and_non_ASCII_characters_can_be_staged_by_lines()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "my caf\u00e9 file.txt", content: "a\nb\n");
        Write(repo, "my caf\u00e9 file.txt", "A\nB\n");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var shown = await ShownAsync(open, ChangeTarget.Unstaged, "my caf\u00e9 file.txt");

        await ApplyAsync(open, LineAction.Stage, shown, Pick(shown, (_, text) => text is "b" or "B"));

        Assert.Equal("a\nB\n", await IndexAsync(repo, "my caf\u00e9 file.txt"));
    }
}
