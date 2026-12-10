using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class GraphLayoutTests
{
    /// <summary>"A:B,C" is commit A with parents B and C; "*S:A" is a stash row.</summary>
    private static GraphLayoutResult Layout(params string[] spec) =>
        GraphLayout.Compute([.. spec.Select(line =>
        {
            var stash = line.StartsWith('*');
            var parts = line.TrimStart('*').Split(':');
            return new LayoutNode(parts[0], parts[1].Split(',', StringSplitOptions.RemoveEmptyEntries), stash);
        })]);

    private static LayoutLine Line(int from, int to, int color, bool dashed = false) => new(from, to, color, dashed);

    [Fact]
    public void A_straight_line_stays_in_one_column_and_one_color()
    {
        var layout = Layout("A:B", "B:C", "C:");

        Assert.All(layout.Rows, row => Assert.Equal((0, 0), (row.Column, row.Color)));
        Assert.Equal([Line(0, 0, 0)], layout.Rows[0].Lines);
        Assert.Equal([Line(0, 0, 0)], layout.Rows[1].Lines);
        Assert.Empty(layout.Rows[2].Lines);
        Assert.Equal(1, layout.ColumnCount);
    }

    [Fact]
    public void A_branch_and_a_merge_use_two_columns()
    {
        var layout = Layout("M:A,B", "A:R", "B:R", "R:");

        Assert.Equal([Line(0, 0, 0), Line(0, 1, 1)], layout.Rows[0].Lines);
        Assert.Equal((0, 0), (layout.Rows[1].Column, layout.Rows[1].Color));
        Assert.Equal([Line(1, 1, 1), Line(0, 0, 0)], layout.Rows[1].Lines);
        Assert.Equal((1, 1), (layout.Rows[2].Column, layout.Rows[2].Color));
        Assert.Equal([Line(0, 0, 0), Line(1, 0, 1)], layout.Rows[2].Lines);
        Assert.Equal(0, layout.Rows[3].Column);
        Assert.Equal(2, layout.ColumnCount);
    }

    [Fact]
    public void An_octopus_merge_has_a_line_to_every_parent_in_its_own_column()
    {
        var layout = Layout("O:A,B,C", "A:R", "B:R", "C:R", "R:");

        Assert.Equal([Line(0, 0, 0), Line(0, 1, 1), Line(0, 2, 2)], layout.Rows[0].Lines);
        Assert.Equal([0, 1, 2, 0], layout.Rows.Skip(1).Select(row => row.Column));
        Assert.Equal(3, layout.ColumnCount);
    }

    [Fact]
    public void A_line_to_a_parent_that_already_has_a_column_crosses_the_columns_between()
    {
        var layout = Layout("A:R", "B:S", "C:R", "R:", "S:");

        // C starts in column 2 and bends to column 0 across column 1, which B's line still uses.
        Assert.Equal(2, layout.Rows[2].Column);
        Assert.Equal([Line(0, 0, 0), Line(1, 1, 1), Line(2, 0, 2)], layout.Rows[2].Lines);
    }

    [Fact]
    public void A_parent_outside_the_list_ends_the_line_and_is_marked()
    {
        var layout = Layout("A:X", "B:");

        Assert.True(layout.Rows[0].MissingParent);
        Assert.Empty(layout.Rows[0].Lines);
        Assert.False(layout.Rows[1].MissingParent);
        Assert.Equal(0, layout.Rows[1].Column);
    }

    [Fact]
    public void Several_tips_get_their_own_columns_and_colors()
    {
        var layout = Layout("A:R", "B:R", "R:");

        Assert.Equal([(0, 0), (1, 1)], layout.Rows.Take(2).Select(row => (row.Column, row.Color)));
        Assert.Equal(Line(1, 0, 1), layout.Rows[1].Lines[^1]);
    }

    [Fact]
    public void The_first_parent_of_a_merge_keeps_the_merge_commits_column()
    {
        var layout = Layout("X:P", "M:A,B", "A:", "B:", "P:");

        Assert.Equal(1, layout.Rows[1].Column);
        Assert.Equal([Line(0, 0, 0), Line(1, 1, layout.Rows[1].Color), Line(1, 2, 2)], layout.Rows[1].Lines);
        Assert.Equal(1, layout.Rows[2].Column);
        Assert.Equal(layout.Rows[1].Color, layout.Rows[2].Color);
    }

    [Fact]
    public void A_line_keeps_its_color_and_the_same_input_gives_the_same_colors()
    {
        string[] spec = ["M:A,B", "A:C", "B:C", "C:D", "D:"];

        var first = Layout(spec);
        var second = Layout(spec);

        Assert.Equal(first.Rows.Select(row => row.Color), second.Rows.Select(row => row.Color));
        Assert.Equal(first.Rows.SelectMany(row => row.Lines), second.Rows.SelectMany(row => row.Lines));
        // The first-parent chain M, A, C, D keeps color 0, and the merge parent B has its own.
        Assert.Equal([0, 0, 1, 0, 0], first.Rows.Select(row => row.Color));
        Assert.Equal(1, first.Rows[0].Lines[1].Color);
    }

    [Fact]
    public void A_column_that_was_freed_is_reused_by_the_next_tip()
    {
        var layout = Layout("A:R", "B:R", "C:S", "R:", "S:");

        Assert.Equal([0, 1, 1], layout.Rows.Take(3).Select(row => row.Column));
        Assert.Equal(2, layout.ColumnCount);
    }

    [Fact]
    public void A_stash_row_has_a_dashed_line_to_its_commit_and_the_commits_own_line_is_solid()
    {
        var layout = Layout("*S:A", "A:B", "B:");

        Assert.Equal([Line(0, 0, 0, dashed: true)], layout.Rows[0].Lines);
        Assert.Equal([Line(0, 0, 0)], layout.Rows[1].Lines);
    }

    [Fact]
    public void A_stash_beside_a_branch_joins_the_commits_column_with_a_dashed_line()
    {
        var layout = Layout("C:A", "*S:A", "A:");

        Assert.Equal(1, layout.Rows[1].Column);
        Assert.Equal([Line(0, 0, 0), Line(1, 0, layout.Rows[1].Color, dashed: true)], layout.Rows[1].Lines);
    }

    [Fact]
    public void A_line_packs_into_one_int_and_reads_back_with_its_color_and_dashing()
    {
        var line = new LayoutLine(190, 3, 7, dashed: true);

        Assert.Equal((190, 3, 7, true), (line.FromColumn, line.ToColumn, line.Color, line.Dashed));
        Assert.True(line.Packed > 0);
        Assert.Equal(line, new LayoutLine(line.Packed));
        Assert.NotEqual(line, new LayoutLine(190, 3, 7, dashed: false));
    }

    [Fact]
    public void A_column_beyond_the_packed_range_is_clamped_to_the_last_column()
    {
        var line = new LayoutLine(LayoutLine.MaxColumn + 5, 2, 1, false);

        Assert.Equal((LayoutLine.MaxColumn, 2, 1), (line.FromColumn, line.ToColumn, line.Color));
    }

    [Fact]
    public void A_stash_whose_commit_is_missing_ends_its_line_without_an_error()
    {
        var layout = Layout("*S:A", "B:");

        Assert.True(layout.Rows[0].MissingParent);
        Assert.Empty(layout.Rows[0].Lines);
    }
}
