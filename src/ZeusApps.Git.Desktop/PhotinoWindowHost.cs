using System.Drawing;
using Microsoft.Extensions.Logging;
using Photino.NET;

namespace ZeusApps.Git.Desktop;

/// <summary>The window, made with Photino. It remembers the window's size, position and state in the preferences.</summary>
public sealed class PhotinoWindowHost(PreferencesStore preferences, string webViewFolder, ILogger log) : IWindowHost
{
    private readonly NormalBoundsTracker tracker = new();
    private PhotinoWindow? window;

#if DEBUG
    /// <summary>Shows the hand-trial panel instead of the app's page. Debug builds only.</summary>
    public bool TrialHostFeatures { get; init; }
#endif

    public void Run(string startUrl)
    {
        // Before any window library call: the library would download and run an installer when the runtime is missing.
        WebViewRuntime.Require();
        Directory.CreateDirectory(webViewFolder);
        var saved = preferences.Current.Window;
        var physicalPixels = OperatingSystem.IsWindows();

        // Without a window there are no screens to ask, so the first placement is only an estimate that is corrected once the window exists.
        var estimate = WindowPlacementRules.Resolve(saved, [], physicalPixels);
        var created = new PhotinoWindow()
            // The library's own log lines would print the connect address, which holds the token.
            .SetLogVerbosity(0)
            .SetTitle(AppInfo.DisplayName)
            .SetTemporaryFilesPath(webViewFolder)
            // The page of this app needs neither; a page opened from repository content must not get them either.
            .SetIgnoreCertificateErrorsEnabled(false)
            .SetGrantBrowserPermissions(false)
            .SetSize(estimate.Bounds.Width, estimate.Bounds.Height)
            .SetMinSize(estimate.MinimumWidth, estimate.MinimumHeight)
            .RegisterSizeChangedHandler((_, _) => Observe())
            .RegisterLocationChangedHandler((_, _) => Observe())
            .RegisterWindowClosingHandler((_, _) => Save());
#if DEBUG
        if (TrialHostFeatures)
        {
            ZeusApps.Git.Desktop.TrialHostFeatures.Show(created, this);
        }
        else
#endif
        {
            created.Load(startUrl);
        }

        window = created;

        // The screens can be asked only once the native window exists, which is when the library calls this handler.
        created.RegisterWindowCreatedHandler((_, _) => Place(created, saved, physicalPixels));
        created.WaitForClose();
        log.LogInformation("Window closed");
    }

    public void Close() => window?.Invoke(() => window.Close());

    public async Task<string?> PickFolderAsync(string title, CancellationToken cancellationToken = default)
    {
        var current = window ?? throw new InvalidOperationException("The window is not open.");
        var chosen = await current.ShowOpenFolderAsync(title, null, false).WaitAsync(cancellationToken);
        return chosen?.FirstOrDefault(folder => !string.IsNullOrEmpty(folder));
    }

    private void Place(PhotinoWindow created, SavedWindow? saved, bool physicalPixels)
    {
        log.LogInformation("Window created");
        var placement = WindowPlacementRules.Resolve(saved, Screens(created), physicalPixels);

        // The position first: moving to a screen with another scale makes the window component rescale the size.
        created.SetLocation(new Point(placement.Bounds.X, placement.Bounds.Y));
        created.SetSize(placement.Bounds.Width, placement.Bounds.Height);
        created.SetMinSize(placement.MinimumWidth, placement.MinimumHeight);
        tracker.Observe(placement.Bounds, maximizedOrMinimized: false);
        if (placement.Maximized)
        {
            created.SetMaximized(true);
        }
    }

    private void Observe()
    {
        if (window is not { } current)
        {
            return;
        }

        var location = current.Location;
        var size = current.Size;
        tracker.Observe(new Bounds(location.X, location.Y, size.Width, size.Height), current.Maximized || current.Minimized || current.FullScreen);
    }

    /// <summary>Saves the placement. Returns false: closing is never cancelled.</summary>
    private bool Save()
    {
        try
        {
            if (window is { } closing && tracker.Snapshot(closing.Maximized, Screens(closing)) is { } snapshot)
            {
                preferences.Update(current => current with { Window = snapshot });
            }
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            log.LogWarning(e, "The window placement could not be saved");
        }

        return false;
    }

    private static List<Screen> Screens(PhotinoWindow source)
    {
        var main = source.MainMonitor;
        return [.. source.Monitors.Select(monitor => new Screen(
            ToBounds(monitor.WorkArea),
            monitor.Scale > 0 ? monitor.Scale : 1.0,
            monitor.MonitorArea == main.MonitorArea))];
    }

    private static Bounds ToBounds(Rectangle area) => new(area.X, area.Y, area.Width, area.Height);
}
