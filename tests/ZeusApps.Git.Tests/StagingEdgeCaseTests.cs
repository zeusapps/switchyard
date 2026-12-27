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
        var files = new List<(string Base, string Work, string Ending)>();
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

            // One ending for the whole file, LF or CRLF; the property is the same for both.
            var ending = random.Next(3) == 0 ? "\r\n" : "\n";
            var baseText = string.Join(ending, baseLines) + (random.Next(4) == 0 ? ending : string.Empty);
            var workText = string.Join(ending, work) + (work.Count > 0 && random.Next(3) == 0 ? ending : string.Empty);
            if (baseText != workText)
            {
                files.Add((baseText, workText, ending));
            }
        }

        // Each file and action has a repository of its own, so they are checked side by side.
        var counts = await Task.WhenAll(
            from file in files
            from action in new[] { LineAction.Stage, LineAction.Unstage, LineAction.Discard }
            select Task.Run(() => CheckChoicesAsync(file.Base, file.Work, file.Ending, action)));

        var checkedChoices = counts.Sum(count => count.Checked);
        var refusedChoices = counts.Sum(count => count.Refused);
        Assert.True(checkedChoices > 20, $"only {checkedChoices} accepted choices were checked");
        Assert.True(refusedChoices > 0, "no refusal was exercised");
    }

    /// <summary>Applies every choice of the changed lines of one file with one action, and returns how many were accepted and refused.</summary>
    private static async Task<(int Checked, int Refused)> CheckChoicesAsync(string baseText, string workText, string ending, LineAction action)
    {
        var checkedChoices = 0;
        var refusedChoices = 0;
        using var repo = new GitTestRepo();
        repo.Commit("one", "f.txt", content: baseText);
        Write(repo, "f.txt", workText);
        var open = await ChangeTestSupport.OpenAsync(repo);
        var shown = await open.ReadFileDiffAsync(ChangeTarget.Unstaged, "f.txt");
        var changed = Changed(shown);
        if (changed.Length is 0 or > 4)
        {
            return (0, 0);
        }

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
            var kept = KeptInPairOrder(diff, action, chosenSet);
            var flagged = FlaggedLines(diff);
            var mustRefuse = kept.Select((index, position) => (index, position)).Any(item => flagged.Contains(item.index) && item.position < kept.Count - 1);
            var expected = string.Concat(kept.Select((index, position) => diff.Lines[index] + (flagged.Contains(index) && position == kept.Count - 1 ? string.Empty : ending)));

            try
            {
                await ApplyAsync(open, action, diff, chosen);
            }
            catch (WriteRefusedException)
            {
                Assert.True(mustRefuse, $"{action} {string.Join(",", chosen)} of base '{baseText.Replace("\r", "<").Replace("\n", "|")}' work '{workText.Replace("\r", "<").Replace("\n", "|")}' was refused although a result can be written");
                refusedChoices++;
                Assert.Equal(before, action == LineAction.Discard ? Worktree(repo, "f.txt") : Index(repo, "f.txt"));
                continue;
            }

            Assert.False(mustRefuse, $"{action} {string.Join(",", chosen)} of base '{baseText.Replace("\r", "<").Replace("\n", "|")}' work '{workText.Replace("\r", "<").Replace("\n", "|")}' joined a line without a final newline to the next");
            var after = action == LineAction.Discard ? Worktree(repo, "f.txt") : Index(repo, "f.txt");
            Assert.True(
                expected == after,
                $"{action} {string.Join(",", chosen)} of base '{baseText.Replace("\r", "<").Replace("\n", "|")}' work '{workText.Replace("\r", "<").Replace("\n", "|")}': expected '{expected.Replace("\r", "<").Replace("\n", "|")}', got '{after.Replace("\r", "<").Replace("\n", "|")}'");
            checkedChoices++;
        }

        return (checkedChoices, refusedChoices);
    }

    /// <summary>
    /// The lines of the result in the order of the patch: context, then the removed and the added lines of a block taken in turns
    /// (decision 4). Stage keeps the unchosen removed lines and the chosen added ones; unstage and discard keep the chosen removed
    /// lines and the unchosen added ones.
    /// </summary>
    private static List<int> KeptInPairOrder(FileDiff diff, LineAction action, HashSet<int> chosen)
    {
        var kept = new List<int>();
        var i = 0;
        while (i < diff.Kinds.Length)
        {
            if (diff.Kinds[i] == ' ')
            {
                kept.Add(i++);
                continue;
            }

            var removed = new List<int>();
            var added = new List<int>();
            while (i < diff.Kinds.Length && diff.Kinds[i] != ' ')
            {
                (diff.Kinds[i] == '-' ? removed : added).Add(i);
                i++;
            }

            for (var k = 0; k < Math.Max(removed.Count, added.Count); k++)
            {
                if (k < removed.Count && chosen.Contains(removed[k]) == (action != LineAction.Stage))
                {
                    kept.Add(removed[k]);
                }

                if (k < added.Count && chosen.Contains(added[k]) == (action == LineAction.Stage))
                {
                    kept.Add(added[k]);
                }
            }
        }

        return kept;
    }

    /// <summary>The lines that git marks with "no newline at end of file": the last line of a side whose flag is set.</summary>
    private static HashSet<int> FlaggedLines(FileDiff diff)
    {
        var flagged = new HashSet<int>();
        if (diff.OldNoFinalNewline)
        {
            flagged.Add(diff.Kinds.LastIndexOfAny([' ', '-']));
        }

        if (diff.NewNoFinalNewline)
        {
            flagged.Add(diff.Kinds.LastIndexOfAny([' ', '+']));
        }

        return flagged;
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

    // --- ANALYSIS-022 -------------------------------------------------------------------------------------------------------

    [Fact]
    public async Task A_configured_suppressBlankEmpty_does_not_cut_the_diff_at_a_blank_context_line()
    {
        using var repo = new GitTestRepo();
        repo.Run("config", "diff.suppressBlankEmpty", "true");
        repo.Commit("one", "f.txt", content: "a\n\nb\n\nc\n");
        Write(repo, "f.txt", "a\n\nb\n\nC\n");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var shown = await open.ReadFileDiffAsync(ChangeTarget.Unstaged, "f.txt");

        Assert.Equal("    -+", shown.Kinds);
        await ApplyAsync(open, LineAction.Stage, shown, Changed(shown));
        Assert.Equal("a\n\nb\n\nC\n", Index(repo, "f.txt"));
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
