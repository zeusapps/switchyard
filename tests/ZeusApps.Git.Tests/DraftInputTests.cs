using ZeusApps.Git.Drafts;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class DraftInputTests
{
    private static async Task<DraftInput> BuildAsync(GitTestRepo repo, bool amend = false, int budget = DraftInputBuilder.DefaultBudgetBytes, string? general = null, string? perRepository = null)
    {
        var opened = await RepositoryOpener.OpenAsync(repo.Client, repo.Path);
        return await DraftInputBuilder.BuildAsync(repo.Client, opened.Location!, new DraftInputRequest(amend, general, perRepository), budget);
    }

    private static string Lines(string prefix, int count, int width = 60) =>
        string.Concat(Enumerable.Range(0, count).Select(i => $"{prefix}{i} {new string('x', width)}\n"));

    [Fact]
    public async Task Lock_files_are_listed_by_name_and_counts_and_source_files_are_sent_whole()
    {
        using var repo = new GitTestRepo();
        repo.Commit("first", "src/a.cs", content: "one\n");
        repo.WriteFile("src/a.cs", "one\ntwo\n");
        repo.WriteFile("package-lock.json", Lines("l", 30));
        repo.Run("add", "-A");

        var input = await BuildAsync(repo);

        Assert.Contains("package-lock.json (added +30 -0) [listed only: lock file]", input.Text);
        Assert.Contains("src/a.cs (modified +1 -0)", input.Text);
        Assert.Contains("+two", input.Text);
        Assert.DoesNotContain("+l0 ", input.Text);
        Assert.False(input.Partial);
        Assert.Equal(1, input.FilesShown);
        Assert.Equal(1, input.FilesListed);
    }

    [Fact]
    public async Task Generated_minified_and_binary_files_are_listed_only()
    {
        using var repo = new GitTestRepo();
        repo.Commit("first", "keep.txt", content: "k\n");
        repo.WriteFile(".gitattributes", "*.gen.cs linguist-generated\n");
        repo.WriteFile("Model.gen.cs", "generated code\n");
        repo.WriteFile("app.min.js", "var a=1;\n");
        repo.WriteFile("Cargo.lock", "x\n");
        repo.WriteFile("data.bin", "\0\0\0binary");
        repo.WriteFile("real.txt", "real change\n");
        repo.Run("add", "-A");

        var input = await BuildAsync(repo);

        Assert.Contains("Model.gen.cs (added +1 -0) [listed only: generated]", input.Text);
        Assert.Contains("app.min.js (added +1 -0) [listed only: minified]", input.Text);
        Assert.Contains("Cargo.lock (added +1 -0) [listed only: lock file]", input.Text);
        Assert.Contains("data.bin (added) [listed only: binary]", input.Text);
        Assert.Contains("+real change", input.Text);
        Assert.DoesNotContain("+generated code", input.Text);
        Assert.DoesNotContain("+var a=1", input.Text);
    }

    [Fact]
    public async Task A_diff_over_the_budget_sends_the_files_that_fit_and_lists_the_rest_and_says_it_is_partial()
    {
        using var repo = new GitTestRepo();
        repo.Commit("first", "z.txt", content: "z\n");
        repo.WriteFile("a-small.txt", Lines("a", 5));
        repo.WriteFile("b-big.txt", Lines("b", 200));
        repo.WriteFile("c-small.txt", Lines("c", 5));
        repo.WriteFile("d-big.txt", Lines("d", 200));
        repo.Run("add", "-A");

        var input = await BuildAsync(repo, budget: 3_000);

        Assert.True(input.Partial);
        Assert.Contains("The diff is partial", input.Text);
        Assert.Contains("+a0 ", input.Text);
        Assert.Contains("+c0 ", input.Text);
        Assert.DoesNotContain("+b0 ", input.Text);
        Assert.DoesNotContain("+d0 ", input.Text);
        Assert.Contains("b-big.txt (added +200 -0) [not shown: diff too large]", input.Text);
        Assert.Contains("d-big.txt (added +200 -0) [not shown: diff too large]", input.Text);
        Assert.Equal(2, input.FilesShown);
        Assert.InRange(System.Text.Encoding.UTF8.GetByteCount(input.Text), 0, 12_000);
    }

    [Fact]
    public async Task A_400_kB_diff_stays_near_the_budget_and_still_builds()
    {
        using var repo = new GitTestRepo();
        repo.Commit("first", "z.txt", content: "z\n");
        for (var i = 0; i < 8; i++)
        {
            repo.WriteFile($"f{i}.txt", Lines($"f{i}-", 800));
        }

        repo.Run("add", "-A");

        var input = await BuildAsync(repo);

        Assert.True(input.Partial);
        var diffBytes = System.Text.Encoding.UTF8.GetByteCount(input.Text.Split("<staged-diff>")[1]);
        Assert.InRange(diffBytes, 1, 110_000);
    }

    [Fact]
    public async Task The_last_ten_subjects_of_the_current_branch_come_newest_first_and_both_instruction_texts_are_in_order()
    {
        using var repo = new GitTestRepo();
        for (var i = 1; i <= 12; i++)
        {
            repo.Commit($"subject {i}", $"f{i}.txt");
        }

        repo.WriteFile("new.txt", "n\n");
        repo.Run("add", "-A");

        var input = await BuildAsync(repo, general: "Be brief.", perRepository: "Start with the ticket number.");

        var subjects = input.Text.Split("## Recent commit subjects (newest first)")[1].Split("## Staged changes")[0];
        Assert.StartsWith("\n\n- subject 12\n- subject 11\n", subjects);
        Assert.Contains("- subject 3\n", subjects);
        Assert.DoesNotContain("subject 2\n", subjects);
        Assert.True(input.Text.IndexOf("Be brief.", StringComparison.Ordinal) < input.Text.IndexOf("Start with the ticket number.", StringComparison.Ordinal));
        Assert.Contains("## Instructions from the user for this repository", input.Text);
    }

    [Fact]
    public async Task Empty_instructions_leave_out_their_sections_and_a_first_commit_has_no_subjects()
    {
        using var repo = new GitTestRepo();
        repo.WriteFile("a.txt", "a\n");
        repo.Run("add", "-A");

        var input = await BuildAsync(repo, general: "  ", perRepository: null);

        Assert.DoesNotContain("Instructions from the user", input.Text);
        Assert.Contains("(none yet)", input.Text);
        Assert.Contains("+a", input.Text);
    }

    [Fact]
    public async Task Amend_describes_the_last_commit_together_with_the_staged_changes()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base", "base.txt");
        repo.Commit("the commit", "last.txt", content: "last\n");
        repo.WriteFile("staged.txt", "staged\n");
        repo.Run("add", "-A");

        var input = await BuildAsync(repo, amend: true);

        Assert.Contains("last.txt (added", input.Text);
        Assert.Contains("staged.txt (added", input.Text);
        Assert.DoesNotContain("base.txt (", input.Text);
        Assert.Contains("replaces the last commit's message", input.Text);
    }

    [Fact]
    public async Task Amending_the_root_commit_describes_everything_in_the_index()
    {
        using var repo = new GitTestRepo();
        repo.Commit("root", "root.txt", content: "root\n");

        var input = await BuildAsync(repo, amend: true);

        Assert.Contains("root.txt (added +1 -0)", input.Text);
    }

    [Fact]
    public async Task Nothing_staged_and_nothing_to_amend_are_refused_with_a_message()
    {
        using var repo = new GitTestRepo();
        repo.WriteFile("a.txt", "a\n");

        var nothingStaged = await Assert.ThrowsAsync<DraftException>(() => BuildAsync(repo));
        var noCommit = await Assert.ThrowsAsync<DraftException>(() => BuildAsync(repo, amend: true));

        Assert.Equal(DraftFailureKind.NothingToDraft, nothingStaged.Kind);
        Assert.Equal("Nothing is staged.", nothingStaged.Message);
        Assert.Equal("There is no commit to amend.", noCommit.Message);
    }

    [Fact]
    public async Task A_draft_leaves_the_files_and_the_index_as_they_were()
    {
        using var repo = new GitTestRepo();
        repo.Commit("first", "a.txt", content: "a\n");
        repo.WriteFile("a.txt", "changed\n");
        repo.Run("add", "-A");
        repo.WriteFile("loose.txt", "x\n");
        var before = repo.Run("status", "--porcelain=v2") + repo.Run("ls-files", "-s");

        await BuildAsync(repo);

        Assert.Equal(before, repo.Run("status", "--porcelain=v2") + repo.Run("ls-files", "-s"));
    }
}
