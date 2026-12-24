using ZeusApps.Git.Server.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class TabGroupsTests
{
    private static readonly string Root = Path.Combine(Path.GetTempPath(), "tabs");

    private static string At(params string[] parts) => Path.Combine([Root, .. parts]);

    /// <summary>A tab of the repository whose main worktree is <c>project</c>.</summary>
    private static TabPlace Of(string path, string project = "Project") => new(path, new TabRepository(At(project, ".git"), At(project)));

    private static TabPlace MainTab(string project = "Project") => Of(At(project), project);

    private static TabPlace Worktree(string folder, string project = "Project") => Of(At(project + "-worktrees", folder), project);

    private static string[] Names(params TabPlace[] tabs) => [.. TabGroups.Label(tabs).Select(label => label.ShortName)];

    [Fact]
    public void The_main_worktree_and_two_others_are_one_group_named_by_the_main_folder()
    {
        var labels = TabGroups.Label([MainTab(), Worktree("ABC-101"), Worktree("ABC-117")]);

        Assert.Equal(["Main", "ABC-101", "ABC-117"], labels.Select(label => label.ShortName));
        Assert.All(labels, label => Assert.Equal("Project", label.GroupName));
        Assert.Single(labels.Select(label => label.Group).Distinct());
        Assert.Equal([true, false, false], labels.Select(label => label.IsMain));
    }

    [Fact]
    public void A_single_worktree_is_a_group_and_a_single_main_worktree_is_a_plain_tab()
    {
        var alone = Assert.Single(TabGroups.Label([Worktree("ABC-101")]));
        var main = Assert.Single(TabGroups.Label([MainTab()]));

        Assert.Equal(("Project", "ABC-101"), (alone.GroupName, alone.ShortName));
        Assert.Equal(new TabLabel(null, null, "Project", true), main);
    }

    [Fact]
    public void Separate_repositories_in_folders_with_similar_names_are_not_grouped()
    {
        var labels = TabGroups.Label([MainTab(), MainTab("Project-2"), new TabPlace(At("Project-3"), null)]);

        Assert.All(labels, label => Assert.Null(label.Group));
        Assert.Equal(["Project", "Project-2", "Project-3"], labels.Select(label => label.ShortName));
    }

    [Theory]
    [InlineData("Project-fix", "fix")]
    [InlineData("project_fix", "fix")]
    [InlineData("Project.fix", "fix")]
    [InlineData("ABC-101", "ABC-101")]
    [InlineData("Project2", "Project2")]
    [InlineData("Project-", "Project-")]
    public void A_worktree_is_named_by_its_folder_without_the_project_name_and_its_separator(string folder, string name) =>
        Assert.Equal(["Main", name], Names(MainTab(), Worktree(folder)));

    [Fact]
    public void Names_that_are_the_same_show_the_folder_and_then_the_parent_folder_too()
    {
        Assert.Equal(["Project-fix", "Fix"], Names(Worktree("Project-fix"), Worktree("Fix")));
        Assert.Equal(["a/fix", "b/fix"], Names(Of(At("a", "fix")), Of(At("b", "fix"))));
        Assert.Equal(["Project", "Main"], Names(MainTab(), Worktree("Main")));
    }

    [Fact]
    public void A_bare_repository_is_named_without_its_ending_and_has_no_main_tab()
    {
        static TabPlace Linked(string bare) => new(At("trees", "one"), new TabRepository(bare, bare));

        Assert.Equal("Project", Assert.Single(TabGroups.Label([Linked(At("Project.git"))])).GroupName);
        Assert.Equal("Project", Assert.Single(TabGroups.Label([Linked(At("Project", ".git"))])).GroupName);
        Assert.False(Assert.Single(TabGroups.Label([Linked(At("Project.git"))])).IsMain);
    }

    [Fact]
    public void A_group_stands_where_its_first_tab_stood_with_main_first_and_the_others_in_their_order()
    {
        var other = MainTab("Other");
        var plain = new TabPlace(At("plain"), null);
        var first = Worktree("first");
        var second = Worktree("second");

        var ordered = TabGroups.Order([other, second, plain, first, MainTab()], place => place);

        Assert.Equal([other, MainTab(), second, first, plain], ordered);
    }

    [Fact]
    public void A_worktree_that_is_added_last_goes_to_the_end_of_its_group()
    {
        var opened = Worktree("new");

        var ordered = TabGroups.Order([MainTab(), Worktree("old"), MainTab("Other"), opened], place => place);

        Assert.Equal([MainTab(), Worktree("old"), opened, MainTab("Other")], ordered);
    }

    [Fact]
    public void A_whole_group_that_was_moved_stays_where_it_was_put()
    {
        TabPlace[] moved = [MainTab("Other"), MainTab(), Worktree("one")];

        Assert.Equal(moved, TabGroups.Order(moved, place => place));
    }

    [Fact]
    public void Given_names_are_shown_unchanged_and_take_no_part_in_the_comparison_of_equal_names()
    {
        var labels = TabGroups.Label(
        [
            MainTab() with { GivenProjectName = "Shop" },
            Worktree("one") with { GivenName = "fix", GivenProjectName = "Shop" },
            Worktree("Project-fix") with { GivenProjectName = "Shop" },
        ]);

        Assert.Equal(["Main", "fix", "fix"], labels.Select(label => label.ShortName));
        Assert.Equal([false, true, false], labels.Select(label => label.Renamed));
        Assert.All(labels, label => Assert.Equal("Shop", label.GroupName));
    }
}
