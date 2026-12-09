using ZeusApps.Git.Desktop;

namespace ZeusApps.Git.Tests;

public sealed class WindowPlacementTests
{
    private static readonly Screen Main = new(new Bounds(0, 0, 1920, 1040), 1.0, IsPrimary: true);
    private static readonly Screen Right = new(new Bounds(1920, 0, 2560, 1400), 1.5, IsPrimary: false);

    [Fact]
    public void With_nothing_saved_the_window_is_centered_on_the_primary_screen()
    {
        var placement = WindowPlacementRules.Resolve(null, [Right, Main], physicalPixels: true);

        Assert.Equal(new Bounds(320, 120, 1280, 800), placement.Bounds);
        Assert.False(placement.Maximized);
    }

    [Fact]
    public void A_position_that_is_on_a_screen_is_kept()
    {
        var saved = new SavedWindow(2100, 100, 1500, 900, false, 1.5);

        var placement = WindowPlacementRules.Resolve(saved, [Main, Right], physicalPixels: true);

        Assert.Equal(new Bounds(2100, 100, 1500, 900), placement.Bounds);
    }

    [Fact]
    public void A_saved_size_below_the_minimum_is_raised_to_it_and_the_minimum_follows_the_display_scale()
    {
        var saved = new SavedWindow(2100, 100, 300, 200, false, 1.5);

        var placement = WindowPlacementRules.Resolve(saved, [Main, Right], physicalPixels: true);

        Assert.Equal(new Bounds(2100, 100, 1200, 750), placement.Bounds);
        Assert.Equal((1200, 750), (placement.MinimumWidth, placement.MinimumHeight));
    }

    [Fact]
    public void A_position_on_a_screen_that_is_gone_moves_to_the_primary_screen_fully_visible()
    {
        var saved = new SavedWindow(2100, 100, 1000, 700, false, 1.0);

        var placement = WindowPlacementRules.Resolve(saved, [Main], physicalPixels: true);

        Assert.Equal(new Bounds(460, 170, 1000, 700), placement.Bounds);
    }

    [Theory]
    [InlineData(-5000, 100)]
    [InlineData(100, 5000)]
    [InlineData(1900, 100)]
    [InlineData(100, 1030)]
    public void A_window_that_is_hardly_visible_is_brought_back(int x, int y)
    {
        var placement = WindowPlacementRules.Resolve(new SavedWindow(x, y, 1000, 700, false), [Main], physicalPixels: true);

        Assert.Equal(new Bounds(460, 170, 1000, 700), placement.Bounds);
    }

    [Fact]
    public void A_window_larger_than_the_screen_is_made_to_fit()
    {
        var saved = new SavedWindow(0, 0, 3000, 2000, false, 1.0);

        var placement = WindowPlacementRules.Resolve(saved, [Main], physicalPixels: true);

        Assert.Equal(new Bounds(0, 0, 1920, 1040), placement.Bounds);
    }

    [Fact]
    public void The_size_follows_a_different_display_scale()
    {
        // Saved at 100 percent, opened on a screen at 150 percent: the window keeps its size in logical units.
        var saved = new SavedWindow(2000, 100, 1000, 600, false, 1.0);

        var placement = WindowPlacementRules.Resolve(saved, [Main, Right], physicalPixels: true);

        Assert.Equal(new Bounds(2000, 100, 1500, 900), placement.Bounds);
    }

    [Fact]
    public void Where_the_window_component_uses_logical_units_the_size_is_not_scaled()
    {
        var saved = new SavedWindow(100, 100, 1000, 600, false, 2.0);

        var placement = WindowPlacementRules.Resolve(saved, [Main with { Scale = 1.0 }], physicalPixels: false);

        Assert.Equal(new Bounds(100, 100, 1000, 600), placement.Bounds);
    }

    [Fact]
    public void The_maximized_state_is_restored()
    {
        var placement = WindowPlacementRules.Resolve(new SavedWindow(100, 100, 1000, 700, true), [Main], physicalPixels: true);

        Assert.True(placement.Maximized);
        Assert.Equal(new Bounds(100, 100, 1000, 700), placement.Bounds);
    }

    [Fact]
    public void Closing_while_maximized_keeps_the_normal_size()
    {
        var tracker = new NormalBoundsTracker();
        tracker.Observe(new Bounds(200, 150, 1100, 750), maximizedOrMinimized: false);
        tracker.Observe(new Bounds(-8, -8, 1936, 1056), maximizedOrMinimized: true);

        var saved = tracker.Snapshot(maximized: true, [Main]);

        Assert.Equal(new SavedWindow(200, 150, 1100, 750, true, 1.0), saved);
    }

    [Fact]
    public void A_minimized_window_does_not_replace_the_normal_bounds_and_the_scale_is_the_screens()
    {
        var tracker = new NormalBoundsTracker();
        tracker.Observe(new Bounds(2100, 150, 1100, 750), maximizedOrMinimized: false);
        tracker.Observe(new Bounds(-32000, -32000, 160, 28), maximizedOrMinimized: true);

        var saved = tracker.Snapshot(maximized: false, [Main, Right]);

        Assert.Equal(new SavedWindow(2100, 150, 1100, 750, false, 1.5), saved);
    }

    [Fact]
    public void Nothing_is_saved_when_the_window_was_never_seen_in_its_normal_state()
    {
        Assert.Null(new NormalBoundsTracker().Snapshot(maximized: false, [Main]));
    }
}
