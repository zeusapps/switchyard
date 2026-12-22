using System.Drawing;
using System.Runtime.Versioning;
using Microsoft.Extensions.Logging;
using Photino.NET;

namespace ZeusApps.Git.Desktop;

/// <summary>The window, made with Photino. It remembers the window's size, position and state in the preferences.</summary>
public sealed class PhotinoWindowHost(PreferencesStore preferences, string webViewFolder, bool development, ILogger log) : IWindowHost
{
    // A development build has its own drawing, with a badge. Both ship with every build.
    private readonly string iconName = development ? "switchyard-dev" : "switchyard";
    private readonly NormalBoundsTracker tracker = new();
    private volatile PhotinoWindow? window;

    public void Run(string startUrl)
    {
        // Before any window library call: the library would download and run an installer when the runtime is missing.
        WebViewRuntime.Require();
        Directory.CreateDirectory(webViewFolder);
        var saved = preferences.Current.Window;
        var physicalPixels = OperatingSystem.IsWindows();

        // Without a window there are no screens to ask, so the first placement is only an estimate that is corrected once the window exists.
        var estimate = WindowPlacementRules.Resolve(saved, [], physicalPixels);
        var created = NewWindow(development)
            // The library's own log lines would print the connect address, which holds the token.
            .SetLogVerbosity(0)
            .SetTitle(AppInfo.Title(development))
            .SetTemporaryFilesPath(webViewFolder)
            // The page of this app needs neither; a page opened from repository content must not get them either.
            .SetIgnoreCertificateErrorsEnabled(false)
            .SetGrantBrowserPermissions(false)
            .SetSize(estimate.Bounds.Width, estimate.Bounds.Height)
            .SetMinSize(estimate.MinimumWidth, estimate.MinimumHeight)
            .RegisterSizeChangedHandler((_, _) => Observe())
            .RegisterLocationChangedHandler((_, _) => Observe())
            .RegisterWindowClosingHandler((_, _) => Save());
        // The icon of the program file does not reach the title bar, the taskbar or the Dock on its own. The two systems take it at
        // different moments: the library sets the Windows icon when it creates the window, and it resets the Dock icon while creating
        // the window, so macOS sets it only once the window exists.
        if (OperatingSystem.IsWindows())
        {
            ApplyWindowsIcon(created);
        }

        created.Load(startUrl);

        // The screens can be asked only once the native window exists, which is when the library calls this handler. Until then, and
        // after the message loop ends, there is no native window, and calling Invoke on it would crash or hang.
        created.RegisterWindowCreatedHandler((_, _) =>
        {
            window = created;
            if (OperatingSystem.IsMacOS())
            {
                ApplyMacIcon();
                ApplyMacMenu();
            }

            Place(created, saved, physicalPixels);
        });
        created.WaitForClose();
        window = null;
        log.LogInformation("Window closed");
    }

    /// <summary>
    /// The window before its settings. By default the library registers the app for toast notifications when it creates the window:
    /// on Windows it takes the title as the process's application user model ID and creates or changes a shortcut of that name in the
    /// user's Start menu, and the taskbar then shows that shortcut's icon. The app sends no notifications, so a development build turns
    /// this off and the taskbar shows its window's badged icon. A release keeps it: its ID connects the window with the launcher's
    /// shortcut and pinned button. It must be set before the native window exists.
    /// </summary>
    internal static PhotinoWindow NewWindow(bool development) => new PhotinoWindow().SetNotificationsEnabled(!development);

    // The library takes the icon as a file and sets it when it creates the window. A missing file leaves the default icon.
    [SupportedOSPlatform("windows")]
    private void ApplyWindowsIcon(PhotinoWindow window)
    {
        var icon = Path.Combine(AppContext.BaseDirectory, iconName + ".ico");
        if (File.Exists(icon))
        {
            window.SetIconFile(icon);
        }
    }

    // The library's macOS build has no window icon, so the app sets the Dock icon itself, on the window's thread. A missing file or a
    // failed call leaves the default icon and is logged: the window is still placed.
    [SupportedOSPlatform("macos")]
    private void ApplyMacIcon()
    {
        var icon = Path.Combine(AppContext.BaseDirectory, iconName + ".png");
        if (!File.Exists(icon))
        {
            return;
        }

        try
        {
            WindowActivation.SetApplicationIcon(icon);
        }
        catch (Exception e)
        {
            log.LogWarning(e, "The Dock icon could not be set");
        }
    }

    // The window library builds its menu bar from the process name; this one names the app and has an Edit menu. A failure leaves the library's menu.
    [SupportedOSPlatform("macos")]
    private void ApplyMacMenu()
    {
        try
        {
            WindowActivation.InstallMacMenu();
        }
        catch (Exception e)
        {
            log.LogWarning(e, "The menu bar could not be set");
        }
    }

    public void Close()
    {
        var current = window;
        current?.Invoke(current.Close);
    }

    public void BringToFront()
    {
        var current = window;
        current?.Invoke(() =>
        {
            if (current.Minimized)
            {
                current.SetMinimized(false);
            }

            // The window handle exists only on Windows: the library throws when it is read on macOS.
            if (OperatingSystem.IsWindows())
            {
                WindowActivation.BringWindow(current.WindowHandle);
            }
            else if (OperatingSystem.IsMacOS())
            {
                WindowActivation.ActivateApp();
            }
        });
    }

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
