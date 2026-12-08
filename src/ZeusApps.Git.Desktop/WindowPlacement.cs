namespace ZeusApps.Git.Desktop;

public readonly record struct Bounds(int X, int Y, int Width, int Height)
{
    public int Right => X + Width;

    public int Bottom => Y + Height;

    public long OverlapArea(Bounds other)
    {
        var width = Math.Min(Right, other.Right) - Math.Max(X, other.X);
        var height = Math.Min(Bottom, other.Bottom) - Math.Max(Y, other.Y);
        return width > 0 && height > 0 ? (long)width * height : 0;
    }
}

/// <summary>A screen. WorkArea excludes taskbars. Scale is 1.0 at 96 dpi.</summary>
public sealed record Screen(Bounds WorkArea, double Scale, bool IsPrimary);

/// <summary>What to ask the window component for at start.</summary>
public sealed record StartPlacement(Bounds Bounds, bool Maximized);

public static class WindowPlacementRules
{
    public const int DefaultWidth = 1280;
    public const int DefaultHeight = 800;
    public const int MinimumWidth = 800;
    public const int MinimumHeight = 500;

    /// <summary>A window counts as on a screen when at least this much of it is inside the screen's work area.</summary>
    public const int MinimumVisibleWidth = 160;
    public const int MinimumVisibleHeight = 80;

    /// <summary>
    /// Decides where the window opens. A remembered position is kept when enough of the window is on some screen. Otherwise the window is
    /// centered on the primary screen. The size is always made to fit the screen it opens on.
    /// </summary>
    /// <param name="physicalPixels">True where the window component works in physical pixels (Windows), so that a different display scale changes the size.</param>
    public static StartPlacement Resolve(SavedWindow? saved, IReadOnlyList<Screen> monitors, bool physicalPixels)
    {
        var primary = monitors.FirstOrDefault(monitor => monitor.IsPrimary) ?? monitors.FirstOrDefault();
        if (primary is null)
        {
            // Nothing is known about the screens. Keep what was saved, or the default size.
            return saved is null
                ? new StartPlacement(new Bounds(0, 0, DefaultWidth, DefaultHeight), false)
                : new StartPlacement(new Bounds(saved.X, saved.Y, saved.Width, saved.Height), saved.Maximized);
        }

        if (saved is null)
        {
            return new StartPlacement(CenterOn(primary, Scaled(DefaultWidth, DefaultHeight, primary.Scale, physicalPixels)), false);
        }

        var savedBounds = new Bounds(saved.X, saved.Y, saved.Width, saved.Height);
        var target = monitors
            .Select(monitor => (Screen: monitor, Overlap: Overlap(savedBounds, monitor.WorkArea)))
            .Where(candidate => candidate.Overlap.Width >= MinimumVisibleWidth && candidate.Overlap.Height >= MinimumVisibleHeight)
            .OrderByDescending(candidate => (long)candidate.Overlap.Width * candidate.Overlap.Height)
            .Select(candidate => candidate.Screen)
            .FirstOrDefault();

        var size = (saved.Width, saved.Height);
        if (physicalPixels && saved.Scale > 0)
        {
            var screen = target ?? primary;
            size = ((int)Math.Round(saved.Width * screen.Scale / saved.Scale), (int)Math.Round(saved.Height * screen.Scale / saved.Scale));
        }

        if (target is null)
        {
            return new StartPlacement(CenterOn(primary, size), saved.Maximized);
        }

        var fitted = Fit(size, target);
        return new StartPlacement(savedBounds with { Width = fitted.Width, Height = fitted.Height }, saved.Maximized);
    }

    /// <summary>The monitor that holds most of the bounds, or null when it is on none.</summary>
    public static Screen? MonitorOf(Bounds bounds, IReadOnlyList<Screen> monitors) => monitors
        .Select(monitor => (Screen: monitor, Area: bounds.OverlapArea(monitor.WorkArea)))
        .Where(candidate => candidate.Area > 0)
        .OrderByDescending(candidate => candidate.Area)
        .Select(candidate => candidate.Screen)
        .FirstOrDefault();

    private static (int Width, int Height) Scaled(int width, int height, double scale, bool physicalPixels) =>
        physicalPixels ? ((int)Math.Round(width * scale), (int)Math.Round(height * scale)) : (width, height);

    private static Bounds CenterOn(Screen monitor, (int Width, int Height) size)
    {
        var (width, height) = Fit(size, monitor);
        var area = monitor.WorkArea;
        return new Bounds(area.X + ((area.Width - width) / 2), area.Y + ((area.Height - height) / 2), width, height);
    }

    private static (int Width, int Height) Fit((int Width, int Height) size, Screen monitor) =>
        (Math.Min(Math.Max(size.Width, 1), monitor.WorkArea.Width), Math.Min(Math.Max(size.Height, 1), monitor.WorkArea.Height));

    private static (int Width, int Height) Overlap(Bounds bounds, Bounds area) =>
        (Math.Min(bounds.Right, area.Right) - Math.Max(bounds.X, area.X), Math.Min(bounds.Bottom, area.Bottom) - Math.Max(bounds.Y, area.Y));
}

/// <summary>
/// Remembers the last size and position of the window while it is neither maximized nor minimized, so that closing a maximized
/// window keeps the size it returns to when restored.
/// </summary>
public sealed class NormalBoundsTracker
{
    private Bounds? normal;

    public void Observe(Bounds bounds, bool maximizedOrMinimized)
    {
        if (!maximizedOrMinimized)
        {
            normal = bounds;
        }
    }

    /// <summary>The state to save, or null when the window was never seen in a normal state.</summary>
    public SavedWindow? Snapshot(bool maximized, IReadOnlyList<Screen> monitors)
    {
        if (normal is not { } bounds)
        {
            return null;
        }

        var scale = MonitorOf(bounds, monitors)?.Scale ?? 1.0;
        return new SavedWindow(bounds.X, bounds.Y, bounds.Width, bounds.Height, maximized, scale);
    }

    private static Screen? MonitorOf(Bounds bounds, IReadOnlyList<Screen> monitors) => WindowPlacementRules.MonitorOf(bounds, monitors);
}
