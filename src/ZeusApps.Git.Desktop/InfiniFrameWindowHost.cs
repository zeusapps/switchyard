using System.Drawing;
using InfiniFrame;
using Microsoft.Extensions.Logging;

namespace ZeusApps.Git.Desktop;

/// <summary>The window, made with InfiniFrame. It remembers the window's size, position and state in the preferences.</summary>
public sealed class InfiniFrameWindowHost(PreferencesStore preferences, string webViewFolder, ILogger log) : IWindowHost
{
    private readonly NormalBoundsTracker tracker = new();
    private IInfiniFrameWindow? window;

    public void Run(string startUrl)
    {
        // Before any window library call: the library would download and run an installer when the runtime is missing.
        WebViewRuntime.Require();
        Directory.CreateDirectory(webViewFolder);
        var saved = preferences.Current.Window;
        var physicalPixels = OperatingSystem.IsWindows();

        // Without a window there are no screens to ask, so the first placement is only an estimate that is corrected after the window exists.
        var estimate = WindowPlacementRules.Resolve(saved, [], physicalPixels);
        var builder = InfiniFrameWindowBuilder.Create()
            .SetTitle(AppInfo.DisplayName)
            .SetSize(estimate.Bounds.Width, estimate.Bounds.Height)
            .SetMinSize(WindowPlacementRules.MinimumWidth, WindowPlacementRules.MinimumHeight)
            .SetTemporaryFilesPath(webViewFolder)
            .SetStartPageUrl(startUrl)
            .RegisterSizeChangedHandler((w, _) => Observe(w))
            .RegisterLocationChangedHandler((w, _) => Observe(w))
            .RegisterWindowClosingHandler((w, _) => Save(w));
        if (saved is not null)
        {
            builder.SetLocation(estimate.Bounds.X, estimate.Bounds.Y);
        }
        else
        {
            builder.CenteredOnMainMonitor();
        }

        var created = builder.Build();
        window = created;
        Place(created, saved, physicalPixels);
        log.LogInformation("Window created");
        created.WaitForClose();
        log.LogInformation("Window closed");
    }

    public void Close() => window?.Close();

    public async Task<string?> PickFolderAsync(string title, CancellationToken cancellationToken = default)
    {
        var current = window ?? throw new InvalidOperationException("The window is not open.");
        var chosen = await current.Features.FilePickerDialogs.ShowOpenFolderAsync(title, ct: cancellationToken);
        return chosen.FirstOrDefault(folder => !string.IsNullOrEmpty(folder));
    }

    private void Place(IInfiniFrameWindow created, SavedWindow? saved, bool physicalPixels)
    {
        var monitors = Screens(created);
        var placement = WindowPlacementRules.Resolve(saved, monitors, physicalPixels);
        created.Features.Size.SetSize(placement.Bounds.Width, placement.Bounds.Height);
        created.Features.Position.SetLocation(placement.Bounds.X, placement.Bounds.Y);
        tracker.Observe(placement.Bounds, maximizedOrMinimized: false);
        if (placement.Maximized)
        {
            created.Features.State.SetMaximized();
        }
    }

    private void Observe(IInfiniFrameWindow changed)
    {
        var state = changed.Features.State;
        var size = changed.Features.Size.Size;
        var location = changed.Features.Position.Location;
        tracker.Observe(new Bounds(location.X, location.Y, size.Width, size.Height), state.IsMaximized || state.IsMinimized || state.IsFullScreen);
    }

    private WindowClosingResult Save(IInfiniFrameWindow closing)
    {
        try
        {
            var snapshot = tracker.Snapshot(closing.Features.State.IsMaximized, Screens(closing));
            if (snapshot is not null)
            {
                preferences.Update(current => current with { Window = snapshot });
            }
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            log.LogWarning(e, "The window placement could not be saved");
        }

        return WindowClosingResult.Close;
    }

    private static List<Screen> Screens(IInfiniFrameWindow source)
    {
        var main = source.Features.Monitors.GetMainMonitor();
        return [.. source.Features.Monitors.GetMonitors().Select(monitor => new Screen(
            ToBounds(monitor.WorkArea),
            monitor.Scale > 0 ? monitor.Scale : 1.0,
            monitor.MonitorArea == main.MonitorArea))];
    }

    private static Bounds ToBounds(Rectangle area) => new(area.X, area.Y, area.Width, area.Height);
}
