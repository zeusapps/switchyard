namespace ZeusApps.Git.Desktop;

/// <summary>
/// The window, as far as the rest of the app needs it. Only this project references the window library, so replacing it
/// changes only the implementation of this interface.
/// </summary>
public interface IWindowHost
{
    /// <summary>Opens the window at the address and returns when it has been closed. Call it on the main thread.</summary>
    void Run(string startUrl);

    /// <summary>Closes the window. May be called from any thread.</summary>
    void Close();

    /// <summary>Restores the window if it is minimized and brings it in front of other programs. May be called from any thread; does nothing while there is no window.</summary>
    void BringToFront();

    /// <summary>Shows the system folder dialog and returns the chosen folder, or null when the user cancels.</summary>
    Task<string?> PickFolderAsync(string title, CancellationToken cancellationToken = default);
}
