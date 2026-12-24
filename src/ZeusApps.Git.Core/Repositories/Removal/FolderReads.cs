namespace ZeusApps.Git.Repositories;

/// <summary>A read was asked for in a worktree that is being removed.</summary>
public sealed class FolderBusyException() : IOException("The worktree is being removed.");

/// <summary>
/// The app's own reads, by the folder they run in, so that a removal can end those of its worktree and wait until they have ended
/// (design decision 2, step 2). Every git command that only reads enters here, and so does every read of an open repository, which
/// covers the working files that it looks at between two git commands.
/// </summary>
internal static class FolderReads
{
    private static readonly Lock Gate = new();
    private static readonly List<Read> Running = [];
    private static readonly List<string> Blocked = [];

    internal sealed class Read : IDisposable
    {
        private readonly TaskCompletionSource ended = new(TaskCreationOptions.RunContinuationsAsynchronously);
        private readonly CancellationTokenSource source;

        public Read(string folder, CancellationToken cancellationToken)
        {
            Folder = folder;
            source = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            Token = source.Token;
        }

        public string Folder { get; }

        /// <summary>The caller's token, which a removal of the folder cancels too.</summary>
        public CancellationToken Token { get; }

        public Task Ended => ended.Task;

        public void Cancel() => source.Cancel();

        public void Dispose()
        {
            lock (Gate)
            {
                if (!Running.Remove(this))
                {
                    return;
                }

                source.Dispose();
            }

            ended.SetResult();
        }
    }

    /// <exception cref="FolderBusyException">The folder is being removed.</exception>
    public static Read Enter(string folder, CancellationToken cancellationToken)
    {
        lock (Gate)
        {
            if (Blocked.Any(blocked => RepositoryPath.IsInside(folder, blocked)))
            {
                throw new FolderBusyException();
            }

            var read = new Read(folder, cancellationToken);
            Running.Add(read);
            return read;
        }
    }

    /// <summary>Runs one read. When a removal of the folder ended it, the caller gets <see cref="FolderBusyException"/>.</summary>
    public static async Task<T> RunAsync<T>(string folder, Func<CancellationToken, Task<T>> read, CancellationToken cancellationToken)
    {
        using var entered = Enter(folder, cancellationToken);
        try
        {
            return await read(entered.Token);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested && entered.Token.IsCancellationRequested)
        {
            throw new FolderBusyException();
        }
    }

    /// <summary>Refuses new reads in the folder and below, ends the running ones and waits for them. Disposing the result lets reads in again.</summary>
    public static async Task<IDisposable> BlockAsync(string folder)
    {
        List<Task> running;
        lock (Gate)
        {
            Blocked.Add(folder);
            var inside = Running.Where(read => RepositoryPath.IsInside(read.Folder, folder)).ToList();
            running = [.. inside.Select(read => read.Ended)];
            foreach (var read in inside)
            {
                read.Cancel();
            }
        }

        await Task.WhenAll(running);
        return new Unblock(folder);
    }

    private sealed class Unblock(string folder) : IDisposable
    {
        private int done;

        public void Dispose()
        {
            if (Interlocked.Exchange(ref done, 1) == 0)
            {
                lock (Gate)
                {
                    Blocked.Remove(folder);
                }
            }
        }
    }
}
