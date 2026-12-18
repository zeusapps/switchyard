using System.Collections.Concurrent;

namespace ZeusApps.Git.Repositories;

/// <summary>
/// Decision 1: the queue that every write of a repository goes through, shared by all open tabs whose git common folder is the
/// same, so that the worktrees of one repository never write at the same time. The registry keeps one queue for each common
/// folder for the rest of the run.
/// </summary>
public sealed class WriteQueue
{
    private static readonly ConcurrentDictionary<string, WriteQueue> Registry = new(RepositoryPath.Comparer);

    private readonly SemaphoreSlim gate = new(1, 1);

    /// <summary>The queue for a common folder (already normalised by <see cref="RepositoryLocation.Key"/>).</summary>
    public static WriteQueue For(string key) => Registry.GetOrAdd(key, _ => new WriteQueue());

    public Task WaitAsync(CancellationToken cancellationToken) => gate.WaitAsync(cancellationToken);

    public void Release() => gate.Release();
}
