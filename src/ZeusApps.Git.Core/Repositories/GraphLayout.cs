namespace ZeusApps.Git.Repositories;

/// <summary>One commit as the layout sees it. A stash is a commit without children whose line is dashed.</summary>
public readonly record struct LayoutNode(string Hash, IReadOnlyList<string> Parents, bool IsStash = false);

/// <summary>
/// A line between the row it belongs to and the next row, from a column of this row to a column of the next. A line that
/// ends in a node of the next row has that node's column as <see cref="ToColumn"/>.
/// </summary>
public readonly record struct LayoutLine(int FromColumn, int ToColumn, int Color, bool Dashed);

/// <summary>
/// The node's column and color, and the lines that go down to the next row. <see cref="MissingParent"/> is true when a
/// parent is not in the list (a shallow clone, or a stash whose commit is gone): no line is drawn for it.
/// </summary>
public sealed record LayoutRow(int Column, int Color, IReadOnlyList<LayoutLine> Lines, bool MissingParent);

public sealed record GraphLayoutResult(IReadOnlyList<LayoutRow> Rows, int ColumnCount);

/// <summary>
/// Decision 4: lane assignment, a pure function of the ordered commits. Every commit below all of its children is
/// expected. Each parent that is still waited for owns exactly one column; a second child of the same parent joins that
/// column with a bending line.
/// </summary>
public static class GraphLayout
{
    /// <summary>The number of lane colors before they repeat. The interface maps the index onto its palette.</summary>
    public const int ColorCount = 8;

    private sealed class Lane(string waitingFor, int color, bool dashed)
    {
        public string WaitingFor { get; } = waitingFor;

        public int Color { get; } = color;

        public bool Dashed { get; set; } = dashed;
    }

    public static GraphLayoutResult Compute(IReadOnlyList<LayoutNode> nodes)
    {
        var known = new HashSet<string>(nodes.Count, StringComparer.Ordinal);
        foreach (var node in nodes)
        {
            known.Add(node.Hash);
        }

        var lanes = new List<Lane?>();
        var columnOf = new Dictionary<string, int>(StringComparer.Ordinal);
        var colors = 0;
        var rows = new List<LayoutRow>(nodes.Count);
        var widest = 0;

        foreach (var node in nodes)
        {
            int column;
            int color;
            if (columnOf.Remove(node.Hash, out column))
            {
                color = lanes[column]!.Color;
                lanes[column] = null;
            }
            else
            {
                column = FirstFree(lanes);
                color = colors++ % ColorCount;
                Occupy(lanes, column, null);
            }

            // Lines that only pass this row, taken before the node's own lanes are added.
            var lines = new List<LayoutLine>();
            for (var c = 0; c < lanes.Count; c++)
            {
                if (lanes[c] is { } lane)
                {
                    lines.Add(new LayoutLine(c, c, lane.Color, lane.Dashed));
                }
            }

            var missing = false;
            var first = true;
            foreach (var parent in node.Parents)
            {
                if (!known.Contains(parent))
                {
                    missing = true;
                    first = false;
                    continue;
                }

                if (columnOf.TryGetValue(parent, out var existing))
                {
                    var lane = lanes[existing]!;
                    var dashed = node.IsStash;
                    if (!node.IsStash)
                    {
                        lane.Dashed = false;
                    }

                    lines.Add(new LayoutLine(column, existing, first ? color : lane.Color, dashed));
                }
                else
                {
                    var target = first && lanes.Count > column && lanes[column] is null ? column : FirstFree(lanes);
                    var laneColor = first ? color : colors++ % ColorCount;
                    Occupy(lanes, target, new Lane(parent, laneColor, node.IsStash));
                    columnOf[parent] = target;
                    lines.Add(new LayoutLine(column, target, laneColor, node.IsStash));
                }

                first = false;
            }

            widest = Math.Max(widest, Math.Max(lanes.Count, column + 1));
            rows.Add(new LayoutRow(column, color, lines, missing));
            TrimEnd(lanes);
        }

        return new GraphLayoutResult(rows, widest);
    }

    private static int FirstFree(List<Lane?> lanes)
    {
        var index = lanes.IndexOf(null);
        return index >= 0 ? index : lanes.Count;
    }

    private static void Occupy(List<Lane?> lanes, int column, Lane? lane)
    {
        while (lanes.Count <= column)
        {
            lanes.Add(null);
        }

        lanes[column] = lane;
    }

    private static void TrimEnd(List<Lane?> lanes)
    {
        while (lanes.Count > 0 && lanes[^1] is null)
        {
            lanes.RemoveAt(lanes.Count - 1);
        }
    }
}
