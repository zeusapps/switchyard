namespace ZeusApps.Git.Repositories;

/// <summary>Row indices of the matching commits, sorted, and how many there are. Version names the snapshot they refer to.</summary>
public sealed record SearchResult(long SnapshotVersion, IReadOnlyList<int> Rows)
{
    public int Count => Rows.Count;
}

/// <summary>What the check read, kept so that the history read that follows does not run the same git commands again.</summary>
internal sealed record CheckedOutput(string ReferencesText, HeadState Head, string StashesText);

/// <summary>
/// The cheap checks of decision 6. Two values are equal when nothing the app shows has changed. The raw output that the check
/// came from travels along, and is not part of the comparison.
/// </summary>
public sealed record RepositoryCheck(string References, string Stashes, string Worktrees, StatusCounts Status, string WorkingFiles = "")
{
    public HeadState? Head { get; init; }

    internal CheckedOutput? Output { get; init; }

    /// <summary>True when the status output or the size or modification time of a listed file differs (decision 8 of the diff change).</summary>
    public bool StatusDiffers(RepositoryCheck other) => Status != other.Status || WorkingFiles != other.WorkingFiles;

    public bool Equals(RepositoryCheck? other) =>
        other is not null && References == other.References && Stashes == other.Stashes && Worktrees == other.Worktrees && Status == other.Status
        && WorkingFiles == other.WorkingFiles;

    public override int GetHashCode() => HashCode.Combine(References, Stashes, Worktrees, Status, WorkingFiles);
}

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

    /// <summary>The last good snapshot, or null before the first <see cref="RefreshAsync(CancellationToken)"/> succeeded.</summary>
    public RepositorySnapshot? Snapshot => Volatile.Read(ref snapshot);

    /// <summary>Opens a folder as a repository, or says why not.</summary>
    public static async Task<(OpenRepository? Repository, OpenRepositoryResult Result)> OpenAsync(GitClient git, string folder, CancellationToken cancellationToken = default)
    {
        var result = await RepositoryOpener.OpenAsync(git, folder, cancellationToken);
        return (result.Location is { } location ? new OpenRepository(git, location) : null, result);
    }

    /// <summary>Reads the history again and replaces the snapshot with a new version. On failure the old snapshot stays.</summary>
    public Task<RepositorySnapshot> RefreshAsync(CancellationToken cancellationToken = default) => RefreshAsync(null, cancellationToken);

    /// <summary>
    /// Like <see cref="RefreshAsync(CancellationToken)"/>, with the output of a check that was just made. Its references, HEAD and
    /// stashes are used instead of reading them again.
    /// </summary>
    public async Task<RepositorySnapshot> RefreshAsync(RepositoryCheck? check, CancellationToken cancellationToken = default) =>
        (await ReadAsync(check, cancellationToken)).Snapshot;

    /// <summary>
    /// Reads the history and replaces the snapshot, and returns the check that the read stands on. References, HEAD, stashes and
    /// worktrees are read first (or taken from <paramref name="check"/>), all at once, and finish before the log starts: a change
    /// that happens during the log shows up as a difference at the next check. The remote names and the status are read
    /// beside the log.
    /// </summary>
    public async Task<(RepositorySnapshot Snapshot, RepositoryCheck Check)> ReadAsync(RepositoryCheck? check, CancellationToken cancellationToken = default)
    {
        await refreshing.WaitAsync(cancellationToken);
        try
        {
            var output = check?.Output;
            string? worktrees = null;
            if (output is null)
            {
                using var first = new ReadGroup(cancellationToken);
                var referencesTask = first.Add(token => git.RunCheckedAsync(Location.TopFolder, GitCommands.References, token));
                var headTask = first.Add(token => ReferenceReader.ReadHeadAsync(git, Location, token));
                var stashesTask = first.Add(token => git.RunCheckedAsync(Location.TopFolder, GitCommands.Stashes, token));
                var worktreesTask = first.Add(token => git.RunCheckedAsync(Location.TopFolder, GitCommands.Worktrees, token));
                await first.WaitAsync();
                output = new CheckedOutput((await referencesTask).StandardOutputText, await headTask, (await stashesTask).StandardOutputText);
                worktrees = (await worktreesTask).StandardOutputText;
            }

            var stashes = HistoryReader.ParseStashes(output.StashesText);
            using var second = new ReadGroup(cancellationToken);
            var remotesTask = second.Add(token => git.RunCheckedAsync(Location.TopFolder, GitCommands.Remotes, token));
            var statusTask = check is null
                ? second.Add(token => StatusReader.ReadWithFilesAsync(git, Location, token))
                : Task.FromResult(new StatusRead(check.Status, check.WorkingFiles));
            var historyTask = second.Add(token => HistoryReader.ReadAsync(git, Location, stashes, token));
            await second.WaitAsync();

            var history = await historyTask;
            var references = ReferenceReader.Build(output.ReferencesText, (await remotesTask).StandardOutputText, output.Head);
            var rows = history.Rows.ToArray();
            var layout = GraphLayout.Compute([.. rows.Select(row => new LayoutNode(row.Hash, row.Parents, row.Kind == RowKind.Stash))]);
            var next = new RepositorySnapshot(++version, rows, layout, history.IncludesHead, references, stashes);
            Volatile.Write(ref snapshot, next);
            return (next, check ?? MakeCheck(output, worktrees!, await statusTask));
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

    /// <summary>The files that a change target changed (decision 2 of the diff change). Reading never changes the repository.</summary>
    public Task<ChangeList> ReadChangesAsync(ChangeTarget target, CancellationToken cancellationToken = default) =>
        ChangeReader.ReadAsync(git, Location, target, cancellationToken);

    /// <summary>One file's diff with the whole file as context (decisions 3 and 4 of the diff change).</summary>
    public Task<FileDiff> ReadFileDiffAsync(ChangeTarget target, string path, string? oldPath = null, bool ignoreWhitespace = false, bool force = false, CancellationToken cancellationToken = default) =>
        FileDiffReader.ReadAsync(git, Location, target, path, oldPath, ignoreWhitespace, force, cancellationToken);

    /// <summary>The entries of one folder of the version that a target shows, one level (decision 2 of browsing unchanged files).</summary>
    public Task<IReadOnlyList<FolderEntry>> ListFolderAsync(ChangeTarget target, string? folder, CancellationToken cancellationToken = default) =>
        VersionFiles.ListFolderAsync(git, Location, target, folder, cancellationToken);

    /// <summary>One file of the version that a target shows, read without a diff (decision 3 of browsing unchanged files).</summary>
    public Task<FileDiff> ReadVersionFileAsync(ChangeTarget target, string path, bool force = false, CancellationToken cancellationToken = default) =>
        VersionFiles.ReadAsync(git, Location, target, path, force, cancellationToken);

    /// <summary>
    /// Runs the cheap checks, all at once. Compare with the previous result to decide what to read again. A failing command fails
    /// the whole check with git's message.
    /// </summary>
    public async Task<RepositoryCheck> CheckAsync(CancellationToken cancellationToken = default)
    {
        using var group = new ReadGroup(cancellationToken);
        var references = group.Add(token => git.RunCheckedAsync(Location.TopFolder, GitCommands.References, token));
        var head = group.Add(token => ReferenceReader.ReadHeadAsync(git, Location, token));
        var stashes = group.Add(token => git.RunCheckedAsync(Location.TopFolder, GitCommands.Stashes, token));
        var worktrees = group.Add(token => git.RunCheckedAsync(Location.TopFolder, GitCommands.Worktrees, token));
        var status = group.Add(token => StatusReader.ReadWithFilesAsync(git, Location, token));
        await group.WaitAsync();
        return MakeCheck(
            new CheckedOutput((await references).StandardOutputText, await head, (await stashes).StandardOutputText),
            (await worktrees).StandardOutputText,
            await status);
    }

    private static RepositoryCheck MakeCheck(CheckedOutput output, string worktrees, StatusRead status) =>
        new(output.ReferencesText + "\n" + output.Head.Branch + "\n" + output.Head.Hash, output.StashesText, worktrees, status.Counts, status.Files)
        {
            Head = output.Head,
            Output = output,
        };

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
