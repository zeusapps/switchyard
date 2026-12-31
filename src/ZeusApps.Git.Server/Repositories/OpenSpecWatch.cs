using System.ComponentModel;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Server.Repositories;

/// <summary>
/// Remembers that a file event touched the OpenSpec folder of one tab, so that the tab's next notice says so. No state is compared.
/// The tab's own watch sees the checkout, also where git ignores it. It does not see behind a link, so the target of a linked
/// OpenSpec folder gets a watch of its own. It only listens. <see cref="Follow"/> moves it to the folder that holds now.
/// </summary>
internal sealed class OpenSpecWatch(Func<string, IChangeSource> watchFolder, Action changed) : IDisposable
{
    private readonly Lock gate = new();
    private volatile string? place;
    private IChangeSource? target;
    private string? targetFolder;
    private bool lost;
    private bool disposed;
    private int touched;

    /// <summary>Looks at the place again: at most two folder entries are read, and a link.</summary>
    public void Follow(RepositoryLocation location, string? setting)
    {
        var relative = setting ?? OpenSpecPlace.Default;
        var root = OpenSpecFiles.Find(location.TopFolder, relative);
        var folder = root is { Linked: true } ? root.Folder : null;
        lock (gate)
        {
            if (disposed)
            {
                return;
            }

            place = OpenSpecPlace.IsValid(relative) ? RepositoryPath.Normalize(Path.Combine(location.TopFolder, relative)) : null;
            if (!lost && string.Equals(folder, targetFolder, StringComparison.Ordinal))
            {
                return;
            }

            target?.Dispose();
            target = null;
            targetFolder = null;
            lost = false;
            if (folder is null)
            {
                return;
            }

            try
            {
                target = watchFolder(folder);
                targetFolder = folder;
                // Everything that this watch sees is below the target, whatever form of the path the system reports.
                target.Changed += path =>
                {
                    // Lost events can mean that the folder went: the next look starts a new watch.
                    if (path is null)
                    {
                        lock (gate)
                        {
                            lost = true;
                        }
                    }

                    Touch();
                    changed();
                };
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException or ArgumentException or Win32Exception)
            {
                // The mode works without following the disk.
            }
        }
    }

    /// <summary>An event of the tab's own watch. A folder above the place counts too: a rename of it takes the OpenSpec folder along.</summary>
    public void Saw(string? path)
    {
        if (path is null || (place is { } folder && IsAtOrAbove(RepositoryPath.Normalize(path), folder)))
        {
            Touch();
        }
    }

    /// <summary>Whether an event touched the folder since the last call.</summary>
    public bool Take() => Interlocked.Exchange(ref touched, 0) == 1;

    public void Dispose()
    {
        lock (gate)
        {
            disposed = true;
            target?.Dispose();
            target = null;
        }
    }

    private static bool IsAtOrAbove(string path, string folder) => WatchRoots.IsInside(path, folder) || WatchRoots.IsInside(folder, path);

    private void Touch() => Interlocked.Exchange(ref touched, 1);
}
