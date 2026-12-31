using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Server.Repositories;

/// <summary>
/// Tells that something under a repository may have changed. The path is null when the source lost events (overflow or
/// error), so everything has to be checked.
/// </summary>
public interface IChangeSource : IDisposable
{
    event Action<string?>? Changed;
}

/// <summary>Which folders a tab watches (decision 6): its working tree, its git folder and the shared common folder.</summary>
public static class WatchRoots
{
    /// <summary>The folders to watch, without any folder that lies inside another one in the list.</summary>
    public static IReadOnlyList<string> For(RepositoryLocation location)
    {
        var roots = new List<string>();
        foreach (var candidate in new[] { location.TopFolder, location.GitFolder, location.CommonFolder })
        {
            var path = RepositoryPath.Normalize(candidate);
            if (roots.Any(root => IsInside(path, root)))
            {
                continue;
            }

            roots.RemoveAll(root => IsInside(root, path));
            roots.Add(path);
        }

        return roots;
    }

    /// <summary>True when the path is the folder or lies below it. Both are compared in the file system's case rule.</summary>
    internal static bool IsInside(string path, string folder)
    {
        path = RepositoryPath.Normalize(path);
        folder = RepositoryPath.Normalize(folder);
        return RepositoryPath.Comparer.Equals(path, folder)
            || (path.Length > folder.Length && path[folder.Length] == Path.DirectorySeparatorChar && RepositoryPath.Comparer.Equals(path[..folder.Length], folder));
    }
}

/// <summary>
/// Drops events that always come with another change that is seen anyway: everything under the object folders, and lock files.
/// </summary>
public static class ChangeFilter
{
    public static bool IsRelevant(RepositoryLocation location, string path)
    {
        var full = RepositoryPath.Normalize(path);
        var inGitFolder = WatchRoots.IsInside(full, location.GitFolder) || WatchRoots.IsInside(full, location.CommonFolder);

        // A lock file of git always comes with a reference or index change that is seen anyway. A tracked file such as
        // Cargo.lock or yarn.lock in the working tree is an ordinary change.
        if (inGitFolder && full.EndsWith(".lock", StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        return !WatchRoots.IsInside(full, Path.Combine(location.GitFolder, "objects"))
            && !WatchRoots.IsInside(full, Path.Combine(location.CommonFolder, "objects"));
    }
}

/// <summary>
/// Collects events until nothing has happened for the quiet time, or until the longest wait has passed since the first event.
/// Time comes from the injected provider, so tests move it by hand.
/// </summary>
public sealed class Debouncer : IDisposable
{
    private readonly TimeProvider time;
    private readonly TimeSpan quiet;
    private readonly TimeSpan longest;
    private readonly Action settled;
    private readonly ITimer timer;
    private readonly Lock gate = new();
    private DateTimeOffset? first;
    private bool disposed;

    public Debouncer(TimeProvider time, TimeSpan quiet, TimeSpan longest, Action settled)
    {
        this.time = time;
        this.quiet = quiet;
        this.longest = longest;
        this.settled = settled;
        timer = time.CreateTimer(_ => Fire(), null, Timeout.InfiniteTimeSpan, Timeout.InfiniteTimeSpan);
    }

    public void Notify()
    {
        lock (gate)
        {
            if (disposed)
            {
                return;
            }

            var now = time.GetUtcNow();
            first ??= now;
            var wait = first.Value + longest - now;
            timer.Change(wait < quiet ? (wait < TimeSpan.Zero ? TimeSpan.Zero : wait) : quiet, Timeout.InfiniteTimeSpan);
        }
    }

    private void Fire()
    {
        lock (gate)
        {
            if (disposed || first is null)
            {
                return;
            }

            first = null;
        }

        settled();
    }

    public void Dispose()
    {
        lock (gate)
        {
            disposed = true;
        }

        timer.Dispose();
    }
}

/// <summary>Watches the folders of <see cref="WatchRoots"/> with the operating system's file watcher.</summary>
public sealed class FileSystemChangeSource : IChangeSource
{
    private readonly List<FileSystemWatcher> watchers = [];

    public FileSystemChangeSource(RepositoryLocation location)
        : this(WatchRoots.For(location))
    {
    }

    /// <summary>Watches these folders with everything below them. One that is not there is left out.</summary>
    public FileSystemChangeSource(IEnumerable<string> roots)
    {
        foreach (var root in roots)
        {
            if (!Directory.Exists(root))
            {
                continue;
            }

            var watcher = new FileSystemWatcher(root)
            {
                IncludeSubdirectories = true,
                InternalBufferSize = 64 * 1024,
                NotifyFilter = NotifyFilters.FileName | NotifyFilters.DirectoryName | NotifyFilters.LastWrite | NotifyFilters.Size,
            };
            watcher.Created += (_, e) => Changed?.Invoke(e.FullPath);
            watcher.Changed += (_, e) => Changed?.Invoke(e.FullPath);
            watcher.Deleted += (_, e) => Changed?.Invoke(e.FullPath);
            watcher.Renamed += (_, e) =>
            {
                Changed?.Invoke(e.OldFullPath);
                Changed?.Invoke(e.FullPath);
            };
            watcher.Error += (_, _) => Changed?.Invoke(null);
            watcher.EnableRaisingEvents = true;
            watchers.Add(watcher);
        }
    }

    public event Action<string?>? Changed;

    public void Dispose()
    {
        foreach (var watcher in watchers)
        {
            watcher.EnableRaisingEvents = false;
            watcher.Dispose();
        }
    }
}
