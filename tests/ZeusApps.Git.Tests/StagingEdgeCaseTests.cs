using System.Text;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>
/// Edge cases of the writes found in the review of the first milestone: files without a final newline, mode changes, path
/// prefixes in the user's configuration, unstaging before the first commit, a signature check in the log, and nested repositories.
/// </summary>
public sealed class StagingEdgeCaseTests
{
    private static readonly Encoding Utf8 = new UTF8Encoding(false);

    private static void Write(GitTestRepo repo, string path, string content) => File.WriteAllBytes(Path.Combine(repo.Path, path), Utf8.GetBytes(content));

    private static string Worktree(GitTestRepo repo, string path) => Utf8.GetString(File.ReadAllBytes(Path.Combine(repo.Path, path)));

    private static string Index(GitTestRepo repo, string path) => RunRaw(repo, ["show", ":" + path]);

    /// <summary>Git's standard output as it is, without trimming.</summary>
    private static string RunRaw(GitTestRepo repo, string[] arguments) => repo.Client.RunAsync(repo.Path, arguments).GetAwaiter().GetResult().StandardOutputText;

    private static int[] Changed(FileDiff diff, Func<char, string, bool>? accept = null) =>
        [.. Enumerable.Range(0, diff.Kinds.Length).Where(i => diff.Kinds[i] != ' ' && (accept?.Invoke(diff.Kinds[i], diff.Lines[i]) ?? true))];

    private static async Task ApplyAsync(OpenRepository open, LineAction action, FileDiff shown, int[] lines) =>
        await open.ApplyLinesAsync(action, shown.Path, null, PatchGuard.Hash(shown)!, lines);

    // --- ANALYSIS-001 and QA-001: a line without a final newline must not be joined to the next one -----------------------

    [Fact]
    public async Task Staging_only_an_added_line_after_a_last_line_without_newline_is_refused_and_the_index_stays()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "f.txt", content: "a\nb");
        Write(repo, "f.txt", "a\nb\nc\n");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var shown = await open.ReadFileDiffAsync(ChangeTarget.Unstaged, "f.txt");

        var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => ApplyAsync(open, LineAction.Stage, shown, Changed(shown, (_, text) => text == "c")));

        Assert.Contains("chosen too", refused.Message);
        Assert.Equal("a\nb", Index(repo, "f.txt"));
        Assert.Equal("a\nb\nc\n", Worktree(repo, "f.txt"));

        await ApplyAsync(open, LineAction.Stage, shown, Changed(shown));
        Assert.Equal("a\nb\nc\n", Index(repo, "f.txt"));
    }

    [Fact]
    public async Task Discarding_an_edit_but_keeping_the_added_line_after_a_last_line_without_newline_is_refused_and_the_file_stays()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "f.txt", content: "a\nb");
        Write(repo, "f.txt", "a\nB\nc\n");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var shown = await open.ReadFileDiffAsync(ChangeTarget.Unstaged, "f.txt");

        await Assert.ThrowsAsync<WriteRefusedException>(() => ApplyAsync(open, LineAction.Discard, shown, Changed(shown, (_, text) => text is "b" or "B")));

        Assert.Equal("a\nB\nc\n", Worktree(repo, "f.txt"));

        await ApplyAsync(open, LineAction.Discard, shown, Changed(shown));
        Assert.Equal("a\nb", Worktree(repo, "f.txt"));
    }

    [Fact]
    public async Task Unstaging_an_edit_but_keeping_the_added_line_after_a_last_line_without_newline_is_refused_and_the_index_stays()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "f.txt", content: "a\nb");
        Write(repo, "f.txt", "a\nB\nc\n");
        repo.Run("add", "--", "f.txt");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var shown = await open.ReadFileDiffAsync(ChangeTarget.Staged, "f.txt");

        await Assert.ThrowsAsync<WriteRefusedException>(() => ApplyAsync(open, LineAction.Unstage, shown, Changed(shown, (_, text) => text is "b" or "B")));

        Assert.Equal("a\nB\nc\n", Index(repo, "f.txt"));

        await ApplyAsync(open, LineAction.Unstage, shown, Changed(shown));
        Assert.Equal("a\nb", Index(repo, "f.txt"));
    }

    [Fact]
    public async Task A_line_added_after_a_last_line_without_newline_is_refused_in_all_three_actions_and_valid_when_chosen_whole()
    {
        // QA-001: a\nb\nc without a final newline, then a line d is added.
        using var repo = new GitTestRepo();
        repo.Commit("one", "f.txt", content: "a\nb\nc");
        Write(repo, "f.txt", "a\nb\nc\nd");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var shown = await open.ReadFileDiffAsync(ChangeTarget.Unstaged, "f.txt");

        await Assert.ThrowsAsync<WriteRefusedException>(() => ApplyAsync(open, LineAction.Stage, shown, Changed(shown, (_, text) => text == "d")));
        Assert.Equal("a\nb\nc", Index(repo, "f.txt"));
        await Assert.ThrowsAsync<WriteRefusedException>(() => ApplyAsync(open, LineAction.Discard, shown, Changed(shown, (_, text) => text == "c")));
        Assert.Equal("a\nb\nc\nd", Worktree(repo, "f.txt"));

        await ApplyAsync(open, LineAction.Stage, shown, Changed(shown));
        Assert.Equal("a\nb\nc\nd", Index(repo, "f.txt"));
        var staged = await open.ReadFileDiffAsync(ChangeTarget.Staged, "f.txt");
        await Assert.ThrowsAsync<WriteRefusedException>(() => ApplyAsync(open, LineAction.Unstage, staged, Changed(staged, (_, text) => text == "c")));
        Assert.Equal("a\nb\nc\nd", Index(repo, "f.txt"));
        await ApplyAsync(open, LineAction.Unstage, staged, Changed(staged));
        Assert.Equal("a\nb\nc", Index(repo, "f.txt"));
    }

    [Fact]
    public async Task Every_accepted_choice_on_a_file_without_a_final_newline_gives_exactly_the_expected_lines_and_every_refusal_changes_nothing()
    {
        var random = new Random(20260418);
        var checkedChoices = 0;
        var refusedChoices = 0;
        for (var round = 0; round < 6; round++)
        {
            var baseLines = Enumerable.Range(0, random.Next(2, 5)).Select(i => "l" + i).ToList();
            var work = new List<string>();
            foreach (var line in baseLines)
            {
                switch (random.Next(4))
                {
                    case 0:
                        break;
                    case 1:
                        work.Add(line.ToUpperInvariant());
                        break;
                    default:
                        work.Add(line);
                        break;
                }
            }

            if (random.Next(2) == 0)
            {
                work.Add("new");
            }

            var baseText = string.Join("\n", baseLines) + (random.Next(4) == 0 ? "\n" : string.Empty);
            var workText = string.Join("\n", work) + (work.Count > 0 && random.Next(3) == 0 ? "\n" : string.Empty);
            if (baseText == workText)
            {
                continue;
            }

            using var repo = new GitTestRepo();
            repo.Commit("one", "f.txt", content: baseText);
            Write(repo, "f.txt", workText);
            var open = await ChangeTestSupport.OpenAsync(repo);
            var shown = await open.ReadFileDiffAsync(ChangeTarget.Unstaged, "f.txt");
            var changed = Changed(shown);
            if (changed.Length is 0 or > 4)
            {
                continue;
            }

            foreach (var action in new[] { LineAction.Stage, LineAction.Unstage, LineAction.Discard })
            {
                for (var mask = 1; mask < 1 << changed.Length; mask++)
                {
                    var chosen = Enumerable.Range(0, changed.Length).Where(k => (mask & (1 << k)) != 0).Select(k => changed[k]).ToArray();
                    var chosenSet = chosen.ToHashSet();

                    // The state before: stage and unstage start from the index at HEAD (unstage after adding everything), discard from the file.
                    Write(repo, "f.txt", workText);
                    repo.Run("reset", "-q");
                    if (action == LineAction.Unstage)
                    {
                        repo.Run("add", "--", "f.txt");
                    }

                    var target = action == LineAction.Unstage ? ChangeTarget.Staged : ChangeTarget.Unstaged;
                    var diff = await open.ReadFileDiffAsync(target, "f.txt");
                    var before = action == LineAction.Discard ? Worktree(repo, "f.txt") : Index(repo, "f.txt");
                    var expected = Enumerable.Range(0, diff.Kinds.Length)
                        .Where(i => diff.Kinds[i] == ' ' || (diff.Kinds[i] == '-' ? chosenSet.Contains(i) == (action != LineAction.Stage) : chosenSet.Contains(i) == (action == LineAction.Stage)))
                        .Select(i => diff.Lines[i])
                        .Order(StringComparer.Ordinal)
                        .ToList();

                    try
                    {
                        await ApplyAsync(open, action, diff, chosen);
                    }
                    catch (WriteRefusedException)
                    {
                        refusedChoices++;
                        Assert.Equal(before, action == LineAction.Discard ? Worktree(repo, "f.txt") : Index(repo, "f.txt"));
                        continue;
                    }

                    var after = action == LineAction.Discard ? Worktree(repo, "f.txt") : Index(repo, "f.txt");
                    var actual = after.Split('\n', StringSplitOptions.RemoveEmptyEntries).Order(StringComparer.Ordinal).ToList();
                    Assert.True(
                        expected.SequenceEqual(actual),
                        $"{action} {string.Join(",", chosen)} of base '{baseText.Replace("\n", "|")}' work '{workText.Replace("\n", "|")}': expected [{string.Join(",", expected)}], got '{after.Replace("\n", "|")}'");
                    checkedChoices++;
                }
            }
        }

        Assert.True(checkedChoices > 20, $"only {checkedChoices} accepted choices were checked");
        Assert.True(refusedChoices > 0, "no refusal was exercised");
    }

    [Fact]
    public void The_builder_refuses_a_diff_that_it_numbers_differently_from_the_parser()
    {
        var diff = Utf8.GetBytes("diff --git a/f.txt b/f.txt\n--- a/f.txt\n+++ b/f.txt\n@@ -1,2 +1,2 @@\n a\n-b\n+B\n");

        Assert.NotEmpty(PatchBuilder.Build(diff, ChangeKind.Modified, [1], PatchDirection.Forward, 3));
        Assert.Throws<WriteRefusedException>(() => PatchBuilder.Build(diff, ChangeKind.Modified, [1], PatchDirection.Forward, 4));
    }

    // --- ANALYSIS-002 -------------------------------------------------------------------------------------------------------

    [Fact]
    public async Task Unstaging_one_line_keeps_a_staged_mode_change()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "f.sh", content: "a\nb\n");
        Write(repo, "f.sh", "a\nb\nc\nd\n");
        repo.Run("add", "--", "f.sh");
        repo.Run("update-index", "--chmod=+x", "--", "f.sh");
        Assert.StartsWith("100755", repo.Run("ls-files", "-s", "--", "f.sh"));
        var open = await ChangeTestSupport.OpenAsync(repo);
        var shown = await open.ReadFileDiffAsync(ChangeTarget.Staged, "f.sh");

        await ApplyAsync(open, LineAction.Unstage, shown, Changed(shown, (_, text) => text == "d"));

        Assert.Equal("a\nb\nc\n", Index(repo, "f.sh"));
        Assert.StartsWith("100755", repo.Run("ls-files", "-s", "--", "f.sh"));
    }

    // --- ANALYSIS-003 -------------------------------------------------------------------------------------------------------

    [Fact]
    public async Task A_configured_noprefix_does_not_move_a_line_patch_to_another_path()
    {
        using var repo = new GitTestRepo();
        repo.Run("config", "diff.noprefix", "true");
        repo.Commit("one", "x.txt", content: "top\n");
        repo.Commit("two", "dir/x.txt", content: "a\nb\n");
        Write(repo, "dir/x.txt", "a\nb\nc\n");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var shown = await open.ReadFileDiffAsync(ChangeTarget.Unstaged, "dir/x.txt");

        await ApplyAsync(open, LineAction.Stage, shown, Changed(shown));

        Assert.Equal("a\nb\nc\n", Index(repo, "dir/x.txt"));
        Assert.Equal("top\n", Index(repo, "x.txt"));
        Assert.Equal("top\n", Worktree(repo, "x.txt"));
        Assert.Equal("M\tdir/x.txt", repo.Run("diff", "--cached", "--name-status"));
    }

    // --- ANALYSIS-004 -------------------------------------------------------------------------------------------------------

    [Fact]
    public async Task Before_the_first_commit_a_file_staged_and_then_edited_is_unstaged_with_its_edit_kept()
    {
        using var repo = new GitTestRepo();
        repo.WriteFile("a.txt", "one\n");
        var open = await ChangeTestSupport.OpenAsync(repo);
        await open.StageAsync(["a.txt"]);
        repo.WriteFile("a.txt", "one\ntwo\n");

        await open.UnstageAsync(["a.txt"]);

        Assert.Equal(string.Empty, repo.Run("diff", "--cached", "--name-status"));
        Assert.Equal("a.txt", repo.Run("ls-files", "--others", "--exclude-standard"));
        Assert.Equal("one\ntwo\n", Worktree(repo, "a.txt"));
    }

    [Fact]
    public async Task Before_the_first_commit_several_staged_paths_are_unstaged_together()
    {
        using var repo = new GitTestRepo();
        repo.WriteFile("a.txt", "a\n");
        repo.WriteFile("b.txt", "b\n");
        var open = await ChangeTestSupport.OpenAsync(repo);
        await open.StageAsync(["a.txt", "b.txt"]);

        await open.UnstageAsync(["a.txt", "b.txt"]);

        Assert.Equal(string.Empty, repo.Run("ls-files"));
        Assert.Equal("a\nb\n", Worktree(repo, "a.txt") + Worktree(repo, "b.txt").Replace("a\n", string.Empty));
    }

    // --- ANALYSIS-005 -------------------------------------------------------------------------------------------------------

    [Fact]
    public async Task A_signature_check_in_the_log_does_not_leak_into_the_last_message()
    {
        using var repo = new GitTestRepo();
        var keys = Path.Combine(Path.GetDirectoryName(repo.Path)!, "key");
        try
        {
            repo.RunProgram("ssh-keygen", "-q", "-t", "ed25519", "-N", string.Empty, "-f", keys);
        }
        catch (Exception e) when (e is InvalidOperationException or System.ComponentModel.Win32Exception)
        {
            // Without ssh-keygen no signed commit can be made here; the test then proves nothing (reported as a limitation).
            return;
        }

        repo.Run("config", "gpg.format", "ssh");
        repo.Run("config", "user.signingkey", keys + ".pub");
        repo.Run("config", "log.showSignature", "true");
        repo.WriteFile("f.txt", "x\n");
        repo.Run("add", "--", "f.txt");
        repo.Run("commit", "-q", "-S", "-m", "signed subject");
        Assert.Contains("signature", RunRaw(repo, ["log", "-1", "--format=%B"]), StringComparison.OrdinalIgnoreCase);
        var open = await ChangeTestSupport.OpenAsync(repo);

        var state = await open.ReadCommitStateAsync();

        Assert.Equal("signed subject", state.LastMessage);
    }

    // --- ANALYSIS-006 -------------------------------------------------------------------------------------------------------

    [Fact]
    public async Task A_nested_repository_in_a_discard_is_refused_before_anything_changes()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "tracked.txt", content: "old\n");
        repo.WriteFile("tracked.txt", "changed\n");
        repo.WriteFile("loose.txt", "x\n");
        var nested = Path.Combine(repo.Path, "nested");
        Directory.CreateDirectory(nested);
        repo.RunIn(nested, "init", "-q");
        repo.RunIn(nested, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-q", "--allow-empty", "-m", "inner");
        var open = await ChangeTestSupport.OpenAsync(repo);

        await Assert.ThrowsAsync<ArgumentException>(() => open.DiscardAsync(["tracked.txt", "loose.txt", "nested"]));

        Assert.Equal("changed\n", Worktree(repo, "tracked.txt"));
        Assert.True(File.Exists(Path.Combine(repo.Path, "loose.txt")));
        Assert.True(Directory.Exists(Path.Combine(nested, ".git")));
    }
}
