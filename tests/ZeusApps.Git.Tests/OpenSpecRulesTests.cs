using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>The pure rules of the OpenSpec mode: the task count, the change of a worktree, the status of a ledger and the check of a place.</summary>
public sealed class OpenSpecRulesTests
{
    [Fact]
    public void Tasks_are_counted_with_the_heading_of_the_first_open_one()
    {
        var text = "# Tasks\r\n\r\n## 1. Reader\r\n- [x] a\r\n- [x] b\r\n- [x] c\r\n- [x] d\r\n## 2. Mode\r\n- [x] e\r\n- [x] f\r\n- [x] g\r\n## 3. Reviews\r\n- [ ] h\r\n- [ ] i\r\n- [ ] j\r\n## 4. Proof\r\n- [ ] k\r\n- [ ] l\r\n";

        Assert.Equal(new TaskProgress(7, 12, "3. Reviews"), OpenSpecRules.Progress(text));
        Assert.Equal(new TaskProgress(12, 12, null), OpenSpecRules.Progress(text.Replace("[ ]", "[x]")));
        Assert.Equal(TaskProgress.None, OpenSpecRules.Progress("## 1. Later\nNo list yet.\n- not a task\n-[ ] no space\n"));
    }

    [Fact]
    public void Every_form_of_a_checkbox_counts_indented_or_not() =>
        Assert.Equal(new TaskProgress(4, 6, null), OpenSpecRules.Progress("- [x] a\n  - [X] b\n\t* [x] c\n    - [ ] d\n* [X] e\n* [ ] f\n"));

    [Fact]
    public void A_byte_order_mark_at_the_start_of_a_tasks_file_hides_no_heading_and_no_task()
    {
        Assert.Equal(new TaskProgress(0, 1, "1. First"), OpenSpecRules.Progress("\uFEFF## 1. First\r\n- [ ] a\r\n"));
        Assert.Equal(new TaskProgress(1, 2, null), OpenSpecRules.Progress("\uFEFF- [ ] a\n- [x] b\n"));
    }

    [Theory]
    [InlineData("DEP-123", null, "dep-123", "dep-123")]
    [InlineData("repo", "feature/DEP-123-add-openspec-support", "dep-123", "dep-123", "dep-12")]
    [InlineData("repo", "bugfix/DEP-123-fix-tree-scroll", "dep-123", "dep-123")]
    [InlineData("repo", "change/zoom-images", "zoom-images", "zoom-images")]
    [InlineData("repo", "feature/DEP-123-followup-texts", "dep-123-followup", "dep-123", "dep-123-followup")]
    [InlineData("zoom", "feature/DEP-123-texts", "zoom", "dep-123", "zoom")]
    [InlineData("repo", "release_v2.DEP-123", "dep-123", "dep-123")]
    [InlineData("repo", "feature/DEP-123", null, "dep-12")]
    [InlineData("repo", "main", null, "dep-123")]
    [InlineData("repo", null, null, "dep-123")]
    // By a ticket: a longer name of the change, without case, from the folder before the branch.
    [InlineData("repo", "feature/DEP-123", "dep-123-add-support", "dep-123-add-support", "other")]
    [InlineData("repo", "feature/dep-123", "add_DEP-123.support", "add_DEP-123.support")]
    [InlineData("DEP-123-review", null, "dep-123-add-support", "dep-123-add-support")]
    [InlineData("DEP-124-review", "feature/DEP-123", "dep-124-texts", "dep-123-server", "dep-124-texts")]
    [InlineData("DEP-125", "feature/DEP-123", "dep-123-server", "dep-123-server", "dep-124-texts")]
    // Several changes hold the ticket: none, also when the branch has a ticket of one change.
    [InlineData("repo", "feature/DEP-123", null, "dep-123-server", "dep-123-texts")]
    [InlineData("DEP-124", "feature/DEP-123", null, "dep-123-server", "dep-124-server", "dep-124-texts")]
    // A ticket is a whole part: no part of a number, of a word or of a name without one.
    [InlineData("repo", "feature/DEP-12", null, "dep-123-add-support")]
    [InlineData("repo", "feature/DEP-123", null, "dep-1234-a", "xdep-123-b", "dep-123b")]
    [InlineData("repo", "feature/search", null, "repo-texts", "search-box")]
    // A name that the branch holds still counts before a ticket of the folder.
    [InlineData("DEP-124", "change/zoom-images", "zoom-images", "dep-124-texts", "zoom-images")]
    public void The_change_of_a_worktree_is_found_by_the_folder_and_then_by_the_branch_and_a_ticket(
        string folder, string? branch, string? expected, params string[] changes) =>
        Assert.Equal(expected, OpenSpecRules.ChangeOfWorktree(folder, branch, changes));

    [Fact]
    public void The_status_is_the_stage_and_what_waits_from_the_section_Now_of_a_ledger_of_format_1()
    {
        const string ledger = "Ledger format: 1\n\n# Ledger\n\n## Now\n\n- Updated (UTC): 2026-01-01\n- Stage: Gate A\n- Waiting for the user: the approval of the plan\n\n## User decisions\n\n- Stage: not this one\n";

        Assert.Equal(new LedgerStatus("Gate A", "the approval of the plan"), OpenSpecRules.Status(ledger));
        Assert.Equal(new LedgerStatus("Gate A", "the approval of the plan"), OpenSpecRules.Status('\uFEFF' + ledger.Replace("\n", "\r\n")));
        Assert.Null(OpenSpecRules.Status(ledger.Replace("Ledger format: 1", "Ledger format: 2")));
        Assert.Null(OpenSpecRules.Status("# Ledger\nLedger format: 1\n## Now\n- Stage: Gate A\n"));
        Assert.Null(OpenSpecRules.Status("Ledger format: 1\n## Now\n- Next: go on\n## Later\n- Stage: Gate A\n"));
    }

    [Fact]
    public void A_place_is_a_path_of_plain_names_inside_the_checkout()
    {
        foreach (var place in new[] { "openspec", "docs/openspec", "a b/.plans" })
        {
            Assert.Equal((place, null), OpenSpecPlace.Parse($" {place} "));
        }

        foreach (var refused in new[] { "../plans", "docs/../../plans", "./plans", "/plans", "C:/plans", "C:plans", "docs//openspec", "docs/", ".git/x", "docs/.GIT", "a*b" })
        {
            var (place, problem) = OpenSpecPlace.Parse(refused);

            Assert.Null(place);
            Assert.False(string.IsNullOrEmpty(problem), refused);
            Assert.False(OpenSpecPlace.IsValid(refused), refused);
        }

        if (OperatingSystem.IsWindows())
        {
            Assert.Equal(("docs/openspec", null), OpenSpecPlace.Parse(@"docs\openspec"));
            Assert.NotNull(OpenSpecPlace.Parse(@"\\host\share").Problem);
        }

        Assert.Equal((null, null), OpenSpecPlace.Parse("  "));
        Assert.Equal((null, null), OpenSpecPlace.Parse(null));
    }
}
