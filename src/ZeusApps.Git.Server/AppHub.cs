using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Logging;

namespace ZeusApps.Git.Server;

/// <summary>The live connection. The interface says when it is ready; the backend pushes the tab list and change notices.</summary>
public sealed class AppHub(ClientReadiness readiness, ILogger<AppHub> log, Repositories.RepositoryManager repositories) : Hub
{
    /// <summary>A new connection (also after a reconnect) gets the current tab list at once.</summary>
    public override async Task OnConnectedAsync()
    {
        await repositories.SendTabsToAsync(Clients.Caller);
        await base.OnConnectedAsync();
    }

    /// <summary>The interface has shown the "folder could not be opened" message for this folder, so it is not sent again.</summary>
    public void ConfirmOpenFailed(string path) => repositories.ConfirmOpenFailure(path);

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
