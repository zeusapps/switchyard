using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Logging;

namespace ZeusApps.Git.Server;

/// <summary>The live connection. Step 1 only needs the interface to say that it has started; later steps add change notices.</summary>
public sealed class AppHub(ClientReadiness readiness, ILogger<AppHub> log) : Hub
{
    public void Ready()
    {
        readiness.Report();
        log.LogInformation(LogLines.InterfaceReady);
    }

    /// <summary>The window received a key press. The macOS check in CI reads this line from the log.</summary>
    public void InputSeen() => log.LogInformation(LogLines.InputReceived);
}

/// <summary>Log lines that scripts wait for. scripts/macos-window-check.ps1 repeats this text, so change both together.</summary>
public static class LogLines
{
    public const string ConnectTokenAccepted = "A connect token was accepted";
    public const string InterfaceReady = "The interface is ready";
    public const string InputReceived = "The interface received input";
}
