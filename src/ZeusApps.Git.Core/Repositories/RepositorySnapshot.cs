namespace ZeusApps.Git.Repositories;

/// <summary>
/// Everything the graph needs, read at one moment and never changed afterwards (decision 3). The interface asks for rows by
/// index range and quotes <see cref="Version"/>, so it can tell that its cached pages are stale. The rows, their layout and the
/// stashes can be shared with the other worktrees of the repository; the version, the references with their HEAD and
/// <see cref="IncludesHead"/> are this worktree's own.
/// </summary>
public sealed class RepositorySnapshot
{
    internal RepositorySnapshot(long version, SharedHistory history, bool includesHead, ReferenceSet references)
    {
        Version = version;
        History = history;
        IncludesHead = includesHead;
        References = references;
    }

    internal SharedHistory History { get; }

    public long Version { get; }

    public IReadOnlyList<GraphRow> Rows => History.Rows;

    public GraphLayoutResult Layout => History.Layout;

    /// <summary>False when HEAD had no commit yet and was left out of the history read.</summary>
    public bool IncludesHead { get; }

    public ReferenceSet References { get; }

    public IReadOnlyList<StashEntry> Stashes => History.Stashes;

    public int RowCount => Rows.Count;

    /// <summary>The row of the checked-out commit, where the uncommitted changes row connects. Null before the first commit.</summary>
    public int? HeadRow => References.Head.Hash is { } hash ? IndexOf(hash) : null;

    /// <summary>The lane of the checked-out commit's row in the usual layout. With uncommitted changes the interface moves the lanes above that row to the right of it.</summary>
    public int? HeadColumn => HeadRow is { } row ? Layout.Rows[row].Column : null;

    /// <summary>The row index of a commit or stash hash, or null when it is not in the graph.</summary>
    public int? IndexOf(string hash) => History.IndexOf(hash);

    /// <summary>Whether the history contains different commits or stashes, regardless of labels and row order.</summary>
    public bool HistoryDiffers(RepositorySnapshot other) => History.HasOtherCommitsThan(other.History);

    /// <summary>Rows and their layout from <paramref name="start"/>, as many as exist up to <paramref name="count"/>.</summary>
    public (IReadOnlyList<GraphRow> Rows, IReadOnlyList<LayoutRow> Layout) GetPage(int start, int count)
    {
        start = Math.Clamp(start, 0, RowCount);
        count = Math.Clamp(count, 0, RowCount - start);
        return (new ArraySegment<GraphRow>(History.Rows, start, count), new ArraySegment<LayoutRow>(History.LayoutRows, start, count));
    }
}
