namespace ZeusApps.Git.Server;

/// <summary>Set when the interface has reported over the live connection that it is ready.</summary>
public sealed class ClientReadiness
{
    private readonly TaskCompletionSource ready = new(TaskCreationOptions.RunContinuationsAsynchronously);

    public Task WhenReady => ready.Task;

    public void Report() => ready.TrySetResult();
}
