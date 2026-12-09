namespace ZeusApps.Git.Desktop;

public static class SmokeTest
{
    public const int Passed = 0;
    public const int Failed = 1;
    public static readonly TimeSpan Timeout = TimeSpan.FromSeconds(30);

    /// <summary>Waits for the interface to report ready. Returns 0 when it did, and 1 when the time ran out.</summary>
    public static async Task<int> WaitAsync(Task interfaceReady, TimeSpan timeout, TimeProvider timeProvider)
    {
        try
        {
            await interfaceReady.WaitAsync(timeout, timeProvider);
            return Passed;
        }
        catch (TimeoutException)
        {
            return Failed;
        }
    }
}
