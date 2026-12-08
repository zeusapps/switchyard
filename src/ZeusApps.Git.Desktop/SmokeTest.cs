namespace ZeusApps.Git.Desktop;

public static class SmokeTest
{
    public const int Passed = 0;
    public const int Failed = 1;

    /// <summary>Waits for the interface to report ready. Returns 0 when it did, and 1 when the time ran out.</summary>
    public static async Task<int> WaitAsync(Task interfaceReady, TimeSpan timeout, TimeProvider timeProvider)
    {
        using var cancelDelay = new CancellationTokenSource();
        var expired = Task.Delay(timeout, timeProvider, cancelDelay.Token);
        var first = await Task.WhenAny(interfaceReady, expired);
        await cancelDelay.CancelAsync();
        return first == interfaceReady ? Passed : Failed;
    }
}
