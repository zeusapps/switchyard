namespace ZeusApps.Git.Repositories;

/// <summary>
/// Everything the graph needs, read at one moment and never changed afterwards (decision 3). The interface asks for rows by
/// index range and quotes <see cref="Version"/>, so it can tell that its cached pages are stale.
/// </summary>
public sealed class RepositorySnapshot
{
    private readonly Dictionary<string, int> indexByHash;
    private readonly GraphRow[] rowArray;
    private readonly LayoutRow[] layoutArray;

    internal RepositorySnapshot(
        long version,
        GraphRow[] rows,
        GraphLayoutResult layout,
        bool includesHead,
        ReferenceSet references,
        IReadOnlyList<StashEntry> stashes)
    {
        Version = version;
        rowArray = rows;
        layoutArray = [.. layout.Rows];
        Rows = rows;
        Layout = layout;
        IncludesHead = includesHead;
        References = references;
        Stashes = stashes;
        indexByHash = new Dictionary<string, int>(rows.Length, StringComparer.Ordinal);
        for (var i = 0; i < rows.Length; i++)
        {
            indexByHash.TryAdd(rows[i].Hash, i);
        }
    }

    public long Version { get; }

    public IReadOnlyList<GraphRow> Rows { get; }

    public GraphLayoutResult Layout { get; }

    /// <summary>False when HEAD had no commit yet and was left out of the history read.</summary>
    public bool IncludesHead { get; }

    public ReferenceSet References { get; }

    public IReadOnlyList<StashEntry> Stashes { get; }

    public int RowCount => Rows.Count;

    /// <summary>The row of the checked-out commit, where the uncommitted changes row connects. Null before the first commit.</summary>
    public int? HeadRow => References.Head.Hash is { } hash ? IndexOf(hash) : null;

    /// <summary>The lane of the checked-out commit's row in the usual layout. With uncommitted changes the interface moves the lanes above that row to the right of it.</summary>
    public int? HeadColumn => HeadRow is { } row ? Layout.Rows[row].Column : null;

    /// <summary>The row index of a commit or stash hash, or null when it is not in the graph.</summary>
    public int? IndexOf(string hash) => indexByHash.TryGetValue(hash, out var index) ? index : null;

    /// <summary>Whether the history contains different commits or stashes, regardless of labels and row order.</summary>
    public bool HistoryDiffers(RepositorySnapshot other) =>
        indexByHash.Count != other.indexByHash.Count || indexByHash.Keys.Any(hash => !other.indexByHash.ContainsKey(hash));

    /// <summary>Rows and their layout from <paramref name="start"/>, as many as exist up to <paramref name="count"/>.</summary>
    public (IReadOnlyList<GraphRow> Rows, IReadOnlyList<LayoutRow> Layout) GetPage(int start, int count)
    {
        start = Math.Clamp(start, 0, RowCount);
        count = Math.Clamp(count, 0, RowCount - start);
        return (new ArraySegment<GraphRow>(rowArray, start, count), new ArraySegment<LayoutRow>(layoutArray, start, count));
    }
}
