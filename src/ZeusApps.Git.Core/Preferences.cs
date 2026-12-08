using System.Text.Json;
using System.Text.Json.Serialization;

namespace ZeusApps.Git;

public static class Themes
{
    public const string System = "system";
    public const string Light = "light";
    public const string Dark = "dark";

    public static bool IsValid(string? value) => value is System or Light or Dark;
}

/// <summary>The size, position and state of the window. Sizes and positions are in the units the window component uses.</summary>
public sealed record SavedWindow(int X, int Y, int Width, int Height, bool Maximized, double Scale = 1.0);

public sealed record Preferences
{
    public const int DefaultSidebarWidth = 280;
    public const int DefaultDetailsWidth = 360;

    public string Theme { get; init; } = Themes.System;

    public int SidebarWidth { get; init; } = DefaultSidebarWidth;

    public int DetailsWidth { get; init; } = DefaultDetailsWidth;

    public SavedWindow? Window { get; init; }

    /// <summary>Settings written by a newer build. They are kept so that an older build does not drop them.</summary>
    [JsonExtensionData]
    public Dictionary<string, JsonElement>? Unknown { get; init; }
}
