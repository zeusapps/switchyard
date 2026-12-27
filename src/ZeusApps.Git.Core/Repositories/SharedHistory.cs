using System.Security.Cryptography;
using System.Text;

namespace ZeusApps.Git.Repositories;

/// <summary>
/// The part of a snapshot that is the same for every worktree of a repository that reads the same commits: the rows, their layout,
/// the lookup by hash and the stashes. It never changes, and it lives only as long as a snapshot points to it. Nothing of one
/// worktree, above all its HEAD, is part of it.
/// </summary>
internal sealed class SharedHistory
{
    private readonly Dictionary<string, int> indexByHash;

    public SharedHistory(GraphRow[] rows, GraphLayoutResult layout, IReadOnlyList<StashEntry> stashes)
    {
        Rows = rows;
        LayoutRows = [.. layout.Rows];
        Layout = layout;
        Stashes = stashes;
        indexByHash = new Dictionary<string, int>(rows.Length, StringComparer.Ordinal);
        for (var i = 0; i < rows.Length; i++)
        {
            indexByHash.TryAdd(rows[i].Hash, i);
        }
    }

    public GraphRow[] Rows { get; }

    public LayoutRow[] LayoutRows { get; }

    public GraphLayoutResult Layout { get; }

    public IReadOnlyList<StashEntry> Stashes { get; }

    public int? IndexOf(string hash) => indexByHash.TryGetValue(hash, out var index) ? index : null;

    public bool HasOtherCommitsThan(SharedHistory other) =>
        this != other && (indexByHash.Count != other.indexByHash.Count || indexByHash.Keys.Any(hash => !other.indexByHash.ContainsKey(hash)));
}

/// <summary>
/// The histories of one repository (the key of <see cref="WriteQueue"/>), shared by everything that reads it. Two askers get the same
/// <see cref="SharedHistory"/> when the input of their read is equal: the object names given to the log, in order, and the stashes.
/// Only one read runs for an input at a time. A history that no snapshot points to is not kept, and neither is a failed read.
/// </summary>
internal sealed class SharedHistories
{
    private static readonly Dictionary<string, SharedHistories> Repositories = new(RepositoryPath.Comparer);

    private readonly Lock gate = new();
    private readonly Dictionary<string, WeakReference<SharedHistory>> newest = [];
    private readonly Dictionary<string, Flight> reading = [];

    public static SharedHistories For(string key)
    {
        lock (Repositories)
        {
            if (!Repositories.TryGetValue(key, out var histories))
            {
                Repositories[key] = histories = new SharedHistories();
            }

            return histories;
        }
    }

    /// <summary>
    /// The history for an input: one that is in use, else the result of the read that is running, else of a new read.
    /// <paramref name="read"/> runs git in <paramref name="folder"/>. Its token is cancelled only when every asker that waits for
    /// it was cancelled. When it fails because its folder is removed, the askers of other folders read again, each from its own.
    /// </summary>
    public async Task<SharedHistory> GetAsync(byte[]? logInput, string stashesText, string folder, Func<CancellationToken, Task<SharedHistory>> read, CancellationToken cancellationToken)
    {
        var key = Convert.ToHexString(SHA256.HashData([.. logInput ?? [], 0, .. Encoding.UTF8.GetBytes(stashesText)]));
        while (true)
        {
            cancellationToken.ThrowIfCancellationRequested();
            Flight? flight;
            lock (gate)
            {
                Prune();
                if (newest.TryGetValue(key, out var kept) && kept.TryGetTarget(out var history))
                {
                    return history;
                }

                if (!reading.TryGetValue(key, out flight))
                {
                    reading[key] = flight = new Flight(folder);
                    var started = flight;
                    flight.Result = Task.Run(() => RunAsync(key, started, read), CancellationToken.None);
                }

                flight.Waiters++;
            }

            try
            {
                return await flight.Result.WaitAsync(cancellationToken);
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
            {
                if (Leave(key, flight))
                {
                    // Nobody waits any more. Git has ended when this returns.
                    await flight.Source.CancelAsync();
                    await ((Task)flight.Result).ConfigureAwait(ConfigureAwaitOptions.SuppressThrowing);
                }

                throw;
            }
            catch (Exception e) when (!RepositoryPath.AreSame(flight.Folder, folder) && (e is FolderBusyException || !Directory.Exists(flight.Folder)))
            {
                // The folder that git ran in went away. This asker's own folder can still be read.
            }
        }
    }

    private async Task<SharedHistory> RunAsync(string key, Flight flight, Func<CancellationToken, Task<SharedHistory>> read)
    {
        try
        {
            var history = await read(flight.Source.Token);
            lock (gate)
            {
                newest[key] = new WeakReference<SharedHistory>(history);
            }

            return history;
        }
        finally
        {
            lock (gate)
            {
                Remove(key, flight);
            }
        }
    }

    /// <summary>One asker stops waiting. True when it was the last one of a read that still runs, which then has to be ended.</summary>
    private bool Leave(string key, Flight flight)
    {
        lock (gate)
        {
            if (--flight.Waiters > 0 || flight.Result.IsCompleted)
            {
                return false;
            }

            // A new asker starts a new read and does not join the one that is ending.
            Remove(key, flight);
            return true;
        }
    }

    private void Remove(string key, Flight flight)
    {
        if (reading.GetValueOrDefault(key) == flight)
        {
            reading.Remove(key);
        }
    }

    private void Prune()
    {
        foreach (var (key, kept) in newest)
        {
            if (!kept.TryGetTarget(out _))
            {
                newest.Remove(key);
            }
        }
    }

    private sealed class Flight(string folder)
    {
        public string Folder { get; } = folder;

        // Not disposed: it has no timer and no link to another token, and a late cancel must not fail.
        public CancellationTokenSource Source { get; } = new();

        public Task<SharedHistory> Result { get; set; } = null!;

        public int Waiters { get; set; }
    }
}
