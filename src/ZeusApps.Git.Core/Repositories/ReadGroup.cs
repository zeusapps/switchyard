using System.Runtime.ExceptionServices;

namespace ZeusApps.Git.Repositories;

/// <summary>
/// Git reads that run side by side and succeed or fail together. The first one that fails ends the others (their git processes
/// are killed through the token) and its exception, with git's own message, is the one that comes out. Cancelling the outer token
/// ends every process too.
/// </summary>
internal sealed class ReadGroup(CancellationToken cancellationToken) : IDisposable
{
    private readonly CancellationTokenSource group = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
    private readonly List<Task> tasks = [];

    /// <summary>Starts a read now. Its result is available after <see cref="WaitAsync"/> returned.</summary>
    public Task<T> Add<T>(Func<CancellationToken, Task<T>> start)
    {
        var task = Watch(start(group.Token));
        tasks.Add(task);
        return task;
    }

    /// <summary>Waits for every read. Throws the exception of the read that failed first, or cancels when the outer token did.</summary>
    public async Task WaitAsync()
    {
        try
        {
            await Task.WhenAll(tasks);
        }
        catch
        {
            cancellationToken.ThrowIfCancellationRequested();

            // A read that was ended because another failed is cancelled, not faulted, so the first fault is the cause.
            foreach (var task in tasks)
            {
                if (task.IsFaulted)
                {
                    ExceptionDispatchInfo.Capture(task.Exception!.InnerException!).Throw();
                }
            }

            throw;
        }
    }

    public void Dispose() => group.Dispose();

    private async Task<T> Watch<T>(Task<T> task)
    {
        try
        {
            return await task;
        }
        catch
        {
            await group.CancelAsync();
            throw;
        }
    }
}
