namespace ZeusApps.Git.Repositories;

/// <summary>Row indices of the matching commits, sorted, and how many there are. Version names the snapshot they refer to.</summary>
public sealed record SearchResult(long SnapshotVersion, IReadOnlyList<int> Rows)
{
    public int Count => Rows.Count;
}

/// <summary>The cheap checks of decision 6. Two values are equal when nothing the app shows has changed.</summary>
public sealed record RepositoryCheck(string References, string Stashes, string Worktrees, StatusCounts Status);

/// <summary>
/// One open repository: its identity, and the snapshot of its history (decision 1 and 3). Reading never changes the
/// repository. A failed refresh keeps the last snapshot.
/// </summary>
public sealed class OpenRepository(GitClient git, RepositoryLocation location)
{
    public const int MinimumHashPrefix = 4;

    private readonly SemaphoreSlim refreshing = new(1, 1);
    private RepositorySnapshot? snapshot;
    private long version;

    public RepositoryLocation Location { get; } = location;

    /// <summary>The last good snapshot, or null before the first <see cref="RefreshAsync"/> succeeded.</summary>
    public RepositorySnapshot? Snapshot => Volatile.Read(ref snapshot);

    /// <summary>Opens a folder as a repository, or says why not.</summary>
    public static async Task<(OpenRepository? Repository, OpenRepositoryResult Result)> OpenAsync(GitClient git, string folder, CancellationToken cancellationToken = default)
    {
        var result = await RepositoryOpener.OpenAsync(git, folder, cancellationToken);
        return (result.Location is { } location ? new OpenRepository(git, location) : null, result);
    }

    /// <summary>Reads the history again and replaces the snapshot with a new version. On failure the old snapshot stays.</summary>
    public async Task<RepositorySnapshot> RefreshAsync(CancellationToken cancellationToken = default)
    {
        await refreshing.WaitAsync(cancellationToken);
        try
        {
            var stashes = await HistoryReader.ReadStashesAsync(git, Location, cancellationToken);
            var references = await ReferenceReader.ReadAsync(git, Location, cancellationToken);
            var history = await HistoryReader.ReadAsync(git, Location, stashes, cancellationToken);
            var rows = history.Rows.ToArray();
            var layout = GraphLayout.Compute([.. rows.Select(row => new LayoutNode(row.Hash, row.Parents, row.Kind == RowKind.Stash))]);
            var next = new RepositorySnapshot(++version, rows, layout, history.IncludesHead, references, stashes);
            Volatile.Write(ref snapshot, next);
            return next;
        }
        finally
        {
            refreshing.Release();
        }
    }

    public Task<IReadOnlyList<WorktreeEntry>> ReadWorktreesAsync(CancellationToken cancellationToken = default) =>
        WorktreeReader.ReadAsync(git, Location, cancellationToken);

    public Task<StatusCounts> ReadStatusAsync(CancellationToken cancellationToken = default) =>
        StatusReader.ReadAsync(git, Location, cancellationToken);

    public Task<CommitSummary> ReadSummaryAsync(string hash, CancellationToken cancellationToken = default) =>
        CommitSummaryReader.ReadAsync(git, Location, hash, cancellationToken);

    /// <summary>Runs the four cheap checks. Compare with the previous result to decide what to read again.</summary>
    public async Task<RepositoryCheck> CheckAsync(CancellationToken cancellationToken = default)
    {
        var references = await git.RunCheckedAsync(Location.TopFolder, GitCommands.References, cancellationToken);
        var head = await ReferenceReader.ReadHeadAsync(git, Location, cancellationToken);
        var stashes = await git.RunCheckedAsync(Location.TopFolder, GitCommands.Stashes, cancellationToken);
        var worktrees = await git.RunCheckedAsync(Location.TopFolder, GitCommands.Worktrees, cancellationToken);
        return new RepositoryCheck(
            references.StandardOutputText + "\n" + head.Branch + "\n" + head.Hash,
            stashes.StandardOutputText,
            worktrees.StandardOutputText,
            await ReadStatusAsync(cancellationToken));
    }

    /// <summary>
    /// Decision 8: the full message through git, author name, author email and a hash prefix of at least four characters
    /// in memory. Stash rows match on their message. Cancelling ends the git process.
    /// </summary>
    public async Task<SearchResult> SearchAsync(string text, CancellationToken cancellationToken = default)
    {
        var current = Snapshot ?? throw new InvalidOperationException("The repository has not been read yet.");
        text = text.Trim();
        if (text.Length == 0)
        {
            return new SearchResult(current.Version, []);
        }

        var matches = new SortedSet<int>();
        var rows = current.Rows;
        var prefix = text.Length >= MinimumHashPrefix && text.All(char.IsAsciiHexDigit) ? text.ToLowerInvariant() : null;
        for (var i = 0; i < rows.Count; i++)
        {
            var row = rows[i];
            if (row.Kind == RowKind.Stash
                    ? row.Subject.Contains(text, StringComparison.OrdinalIgnoreCase)
                    : row.AuthorName.Contains(text, StringComparison.OrdinalIgnoreCase) || row.AuthorEmail.Contains(text, StringComparison.OrdinalIgnoreCase))
            {
                matches.Add(i);
            }
            else if (prefix is not null && row.Hash.StartsWith(prefix, StringComparison.Ordinal))
            {
                matches.Add(i);
            }
        }

        var result = await git.RunCheckedAsync(Location.TopFolder, GitCommands.MessageSearch(current.IncludesHead, text), cancellationToken);
        foreach (var hash in result.StandardOutputText.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (current.IndexOf(hash) is { } index)
            {
                matches.Add(index);
            }
        }

        return new SearchResult(current.Version, [.. matches]);
    }
}
