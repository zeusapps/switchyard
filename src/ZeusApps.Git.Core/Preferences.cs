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

/// <summary>
/// The choice of a color theme for light or for dark. The interface owns the list of themes, so only the form of an ID is checked
/// here: an ID that this build does not know is kept, and the interface shows Switchyard until the user chooses another.
/// </summary>
public static class ColorThemes
{
    public const string Switchyard = "switchyard";
    public const int MaximumLength = 64;

    public static bool IsValidId(string? value) =>
        value is { Length: > 0 and <= MaximumLength } && value.All(c => c is (>= 'a' and <= 'z') or (>= '0' and <= '9') or '-');
}

/// <summary>
/// The choice of a key layout. The interface owns the list of layouts, so only the form of an ID is checked here, as for a color theme:
/// an ID that this build does not know is kept, and the interface shows the default layout until the user chooses another.
/// </summary>
public static class KeyLayouts
{
    public const string Default = "default";

    public static bool IsValidId(string? value) => ColorThemes.IsValidId(value);
}

public static class FileListModes
{
    public const string Path = "path";
    public const string Tree = "tree";
    public const string All = "all";
    public const string OpenSpec = "openspec";

    public static bool IsValid(string? value) => value is Path or Tree or All or OpenSpec;
}

public static class DiffLayouts
{
    public const string Unified = "unified";
    public const string SideBySide = "sideBySide";

    public static bool IsValid(string? value) => value is Unified or SideBySide;
}

public static class MarkdownViews
{
    public const string Rendered = "rendered";
    public const string Source = "source";

    public static bool IsValid(string? value) => value is Rendered or Source;
}

/// <summary>The size, position and state of the window. Sizes and positions are in the units the window component uses.</summary>
public sealed record SavedWindow(int X, int Y, int Width, int Height, bool Maximized, double Scale = 1.0);

/// <summary>Which sidebar sections and branch folders the user collapsed in one repository.</summary>
public sealed record SidebarState(IReadOnlyList<string> CollapsedSections, IReadOnlyList<string> CollapsedFolders)
{
    public static SidebarState Empty { get; } = new([], []);
}

/// <summary>A chosen link of a new worktree: its path in the worktree and what it points at.</summary>
public sealed record SavedLink(string Path, string Target);

/// <summary>The repository of an open tab: git's common folder, and the folder of the main worktree (the common folder itself for a bare repository).</summary>
public sealed record TabRepository(string CommonFolder, string MainWorktree);

/// <summary>The rules of a name that the user gives a tab or a project.</summary>
public static class GivenNames
{
    public const int MaximumLength = 100;

    public static bool IsValid(string? value) => value is { Length: > 0 and <= MaximumLength } && !string.IsNullOrWhiteSpace(value) && !value.Any(char.IsControl);
}

public sealed record Preferences
{
    public const int DefaultLabelsWidth = 220;

    public const int DefaultSidebarWidth = 280;
    public const int DefaultDetailsWidth = 360;

    public string Theme { get; init; } = Themes.System;

    /// <summary>The color theme used in light mode: an ID from the interface's list, or <c>switchyard</c>.</summary>
    public string LightTheme { get; init; } = ColorThemes.Switchyard;

    /// <summary>The color theme used in dark mode.</summary>
    public string DarkTheme { get; init; } = ColorThemes.Switchyard;

    [JsonConverter(typeof(CalmModeConverter))]
    public bool CalmMode { get; init; }

    /// <summary>Whether an installed release checks for a newer version once a day. On by default; Check for updates works either way.</summary>
    public bool AutomaticUpdateChecks { get; init; } = true;

    /// <summary>Whether the graph and the details panel show author pictures. On by default; while off, no request for a picture leaves the app.</summary>
    public bool AuthorPictures { get; init; } = true;

    /// <summary>Whether buttons show the key of their command. On by default.</summary>
    public bool KeyHints { get; init; } = true;

    /// <summary>The key layout in use: an ID from the interface's list. A file without the value means <c>default</c>.</summary>
    public string KeyLayout { get; init; } = KeyLayouts.Default;

    public int SidebarWidth { get; init; } = DefaultSidebarWidth;

    public int DetailsWidth { get; init; } = DefaultDetailsWidth;

    /// <summary>Whether the sidebar is collapsed. A file without the value means that it is open.</summary>
    public bool SidebarCollapsed { get; init; }

    /// <summary>Whether the details panel is collapsed. A file without the value means that it is open.</summary>
    public bool DetailsCollapsed { get; init; }

    /// <summary>The width of the graph's labels column.</summary>
    public int LabelsWidth { get; init; } = DefaultLabelsWidth;

    /// <summary>How file lists are shown: <c>path</c>, <c>tree</c>, <c>all</c> or <c>openspec</c>.</summary>
    public string FileListMode { get; init; } = FileListModes.Path;

    /// <summary>How diffs are shown: <c>unified</c> or <c>sideBySide</c>.</summary>
    public string DiffLayout { get; init; } = DiffLayouts.Unified;

    /// <summary>How eligible Markdown diffs are presented: rendered or source.</summary>
    public string MarkdownView { get; init; } = MarkdownViews.Rendered;

    /// <summary>Whether diffs hide changes that only touch whitespace.</summary>
    public bool IgnoreWhitespace { get; init; }

    /// <summary>The top folders of the open repositories, in tab order. The backend owns this list.</summary>
    public IReadOnlyList<string> OpenRepositories { get; init; } = [];

    /// <summary>The top folder of the active tab, or null.</summary>
    public string? ActiveRepository { get; init; }

    /// <summary>The repository of each open tab, by its top folder, so that a worktree removed while the app was closed keeps its group and its message.</summary>
    public Dictionary<string, TabRepository>? TabRepositories { get; init; }

    /// <summary>
    /// The color of each repository that has one, for its group of tabs or its single tab, by git's common folder: a number below
    /// <see cref="GroupColorCount"/>, which names one of the lane colors of the color theme. Entries stay when the tabs are closed.
    /// </summary>
    [JsonConverter(typeof(GroupColorsConverter))]
    public Dictionary<string, int>? GroupColors { get; init; }

    public const int GroupColorCount = 8;

    /// <summary>The names that the user gave worktree tabs, by the worktree's folder. They show only in a group. Entries stay when the tabs are closed.</summary>
    [JsonConverter(typeof(GivenNamesConverter))]
    public Dictionary<string, string>? TabNames { get; init; }

    /// <summary>The names that the user gave projects, by git's common folder. Entries stay when the tabs are closed.</summary>
    [JsonConverter(typeof(GivenNamesConverter))]
    public Dictionary<string, string>? ProjectNames { get; init; }

    /// <summary>The links that were chosen for the last new worktree of each project, by git's common folder.</summary>
    [JsonConverter(typeof(WorktreeLinksConverter))]
    public Dictionary<string, IReadOnlyList<SavedLink>>? WorktreeLinks { get; init; }

    /// <summary>Sidebar state by repository top folder. Null until one is saved.</summary>
    public Dictionary<string, SidebarState>? SidebarStates { get; init; }

    public SavedWindow? Window { get; init; }

    /// <summary>The client for commit message drafts (<c>claude</c> or <c>codex</c>), or null until the user chooses.</summary>
    public string? DraftClient { get; init; }

    /// <summary>The user's instructions for drafts in every repository.</summary>
    public string DraftInstructions { get; init; } = string.Empty;

    /// <summary>The user's instructions for drafts by repository, keyed by git's common folder so that all worktrees share them.</summary>
    public Dictionary<string, string>? DraftInstructionsByRepository { get; init; }

    /// <summary>
    /// The place of the OpenSpec folder by git's common folder, where it is not <c>openspec</c>. Whether a value may be used is
    /// decided when it is read (<see cref="Repositories.OpenSpecPlace.Setting"/>).
    /// </summary>
    [JsonConverter(typeof(TextMapConverter))]
    public Dictionary<string, string>? OpenSpecPlaces { get; init; }

    /// <summary>Settings written by a newer build. They are kept so that an older build does not drop them.</summary>
    [JsonExtensionData]
    public Dictionary<string, JsonElement>? Unknown { get; init; }
}

/// <summary>Leaves out the group colors that are not a color number, while keeping the others and every other preference.</summary>
internal sealed class GroupColorsConverter : JsonConverter<Dictionary<string, int>>
{
    public override Dictionary<string, int>? Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        using var value = JsonDocument.ParseValue(ref reader);
        if (value.RootElement.ValueKind != JsonValueKind.Object)
        {
            return null;
        }

        var colors = new Dictionary<string, int>();
        foreach (var entry in value.RootElement.EnumerateObject())
        {
            if (entry.Value.ValueKind == JsonValueKind.Number && entry.Value.TryGetInt32(out var color) && color is >= 0 and < Preferences.GroupColorCount)
            {
                colors[entry.Name] = color;
            }
        }

        return colors;
    }

    public override void Write(Utf8JsonWriter writer, Dictionary<string, int> value, JsonSerializerOptions options)
    {
        writer.WriteStartObject();
        foreach (var (folder, color) in value)
        {
            writer.WriteNumber(folder, color);
        }

        writer.WriteEndObject();
    }
}

/// <summary>Leaves out the given names that are not usable, while keeping the others and every other preference.</summary>
internal sealed class GivenNamesConverter : JsonConverter<Dictionary<string, string>>
{
    public override Dictionary<string, string>? Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        using var value = JsonDocument.ParseValue(ref reader);
        if (value.RootElement.ValueKind != JsonValueKind.Object)
        {
            return null;
        }

        var names = new Dictionary<string, string>();
        foreach (var entry in value.RootElement.EnumerateObject())
        {
            if (entry.Value.ValueKind == JsonValueKind.String && entry.Value.GetString() is { } name && GivenNames.IsValid(name))
            {
                names[entry.Name] = name;
            }
        }

        return names;
    }

    public override void Write(Utf8JsonWriter writer, Dictionary<string, string> value, JsonSerializerOptions options)
    {
        writer.WriteStartObject();
        foreach (var (folder, name) in value)
        {
            writer.WriteString(folder, name);
        }

        writer.WriteEndObject();
    }
}

/// <summary>Leaves out the values that are no text, while keeping the others and every other preference.</summary>
internal sealed class TextMapConverter : JsonConverter<Dictionary<string, string>>
{
    public override Dictionary<string, string>? Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        using var value = JsonDocument.ParseValue(ref reader);
        if (value.RootElement.ValueKind != JsonValueKind.Object)
        {
            return null;
        }

        var texts = new Dictionary<string, string>();
        foreach (var entry in value.RootElement.EnumerateObject())
        {
            if (entry.Value.ValueKind == JsonValueKind.String)
            {
                texts[entry.Name] = entry.Value.GetString()!;
            }
        }

        return texts;
    }

    public override void Write(Utf8JsonWriter writer, Dictionary<string, string> value, JsonSerializerOptions options)
    {
        writer.WriteStartObject();
        foreach (var (key, text) in value)
        {
            writer.WriteString(key, text);
        }

        writer.WriteEndObject();
    }
}

/// <summary>Leaves out the saved links that have no path or no target, while keeping the others and every other preference.</summary>
internal sealed class WorktreeLinksConverter : JsonConverter<Dictionary<string, IReadOnlyList<SavedLink>>>
{
    public override Dictionary<string, IReadOnlyList<SavedLink>>? Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        using var value = JsonDocument.ParseValue(ref reader);
        if (value.RootElement.ValueKind != JsonValueKind.Object)
        {
            return null;
        }

        var projects = new Dictionary<string, IReadOnlyList<SavedLink>>();
        foreach (var project in value.RootElement.EnumerateObject().Where(entry => entry.Value.ValueKind == JsonValueKind.Array))
        {
            projects[project.Name] = [.. project.Value.EnumerateArray()
                .Where(link => link.ValueKind == JsonValueKind.Object)
                .Select(link => (Path: Text(link, "path"), Target: Text(link, "target")))
                .Where(link => link.Path is { Length: > 0 } && link.Target is { Length: > 0 })
                .Select(link => new SavedLink(link.Path!, link.Target!))];
        }

        return projects;
    }

    public override void Write(Utf8JsonWriter writer, Dictionary<string, IReadOnlyList<SavedLink>> value, JsonSerializerOptions options)
    {
        writer.WriteStartObject();
        foreach (var (folder, links) in value)
        {
            writer.WriteStartArray(folder);
            foreach (var link in links)
            {
                writer.WriteStartObject();
                writer.WriteString("path", link.Path);
                writer.WriteString("target", link.Target);
                writer.WriteEndObject();
            }

            writer.WriteEndArray();
        }

        writer.WriteEndObject();
    }

    private static string? Text(JsonElement value, string name) =>
        value.TryGetProperty(name, out var found) && found.ValueKind == JsonValueKind.String ? found.GetString() : null;
}

/// <summary>Ignores an invalid calm mode value while retaining the other saved preferences.</summary>
internal sealed class CalmModeConverter : JsonConverter<bool>
{
    public override bool Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        var enabled = reader.TokenType == JsonTokenType.True;
        reader.Skip();
        return enabled;
    }

    public override void Write(Utf8JsonWriter writer, bool value, JsonSerializerOptions options) =>
        writer.WriteBooleanValue(value);
}
