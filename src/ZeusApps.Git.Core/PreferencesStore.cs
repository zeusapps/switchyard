using System.Text.Json;

namespace ZeusApps.Git;

/// <summary>
/// Holds the preferences for the whole process and writes every change to disk. The window and the interface both change
/// one store, so a save of one field never overwrites another.
/// </summary>
public sealed class PreferencesStore
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { WriteIndented = true };

    private readonly Lock gate = new();
    private readonly string path;
    private Preferences current;

    public PreferencesStore(string path, TimeProvider? timeProvider = null)
    {
        this.path = path;
        current = Load(path, timeProvider ?? TimeProvider.System, out var unreadable);
        UnreadableCopy = unreadable;
    }

    /// <summary>The copy of an unreadable preferences file made at start, or null.</summary>
    public string? UnreadableCopy { get; }

    public Preferences Current
    {
        get
        {
            lock (gate)
            {
                return current;
            }
        }
    }

    /// <summary>Applies the change to the latest value and saves the result.</summary>
    public Preferences Update(Func<Preferences, Preferences> change)
    {
        lock (gate)
        {
            var next = change(current);
            Write(path, next);
            current = next;
            return next;
        }
    }

    private static Preferences Load(string path, TimeProvider timeProvider, out string? unreadableCopy)
    {
        unreadableCopy = null;
        if (!File.Exists(path))
        {
            return new Preferences();
        }

        try
        {
            var loaded = JsonSerializer.Deserialize<Preferences>(File.ReadAllBytes(path), Json) ?? throw new JsonException("The file is empty.");
            return Normalize(loaded);
        }
        catch (Exception e) when (e is JsonException or IOException or UnauthorizedAccessException)
        {
            var copy = $"{path}.unreadable-{timeProvider.GetUtcNow():yyyyMMddTHHmmssfff}";
            try
            {
                File.Copy(path, copy, overwrite: true);
                unreadableCopy = copy;
            }
            catch (Exception copyError) when (copyError is IOException or UnauthorizedAccessException)
            {
                // The defaults are used either way.
            }

            return new Preferences();
        }
    }

    /// <summary>Replaces values that are not usable by their defaults, field by field.</summary>
    private static Preferences Normalize(Preferences value) => value with
    {
        Theme = Themes.IsValid(value.Theme) ? value.Theme : Themes.System,
        LightTheme = ColorThemes.IsValidId(value.LightTheme) ? value.LightTheme : ColorThemes.Switchyard,
        DarkTheme = ColorThemes.IsValidId(value.DarkTheme) ? value.DarkTheme : ColorThemes.Switchyard,
        KeyLayout = KeyLayouts.IsValidId(value.KeyLayout) ? value.KeyLayout : KeyLayouts.Default,
        SidebarWidth = value.SidebarWidth > 0 ? value.SidebarWidth : Preferences.DefaultSidebarWidth,
        DetailsWidth = value.DetailsWidth > 0 ? value.DetailsWidth : Preferences.DefaultDetailsWidth,
        LabelsWidth = value.LabelsWidth > 0 ? value.LabelsWidth : Preferences.DefaultLabelsWidth,
        FileListMode = FileListModes.IsValid(value.FileListMode) ? value.FileListMode : FileListModes.Path,
        DiffLayout = DiffLayouts.IsValid(value.DiffLayout) ? value.DiffLayout : DiffLayouts.Unified,
        MarkdownView = MarkdownViews.IsValid(value.MarkdownView) ? value.MarkdownView : MarkdownViews.Rendered,
        OpenRepositories = value.OpenRepositories ?? [],
        DraftInstructions = value.DraftInstructions ?? string.Empty,
        // An entry without two full paths says nothing about its tab.
        TabRepositories = value.TabRepositories?
            .Where(pair => Path.IsPathFullyQualified(pair.Value?.CommonFolder ?? string.Empty) && Path.IsPathFullyQualified(pair.Value?.MainWorktree ?? string.Empty))
            .ToDictionary(pair => pair.Key, pair => pair.Value),
        Window = value.Window is { Width: > 0, Height: > 0 } ? value.Window : null,
    };

    private static void Write(string path, Preferences value)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var temporary = $"{path}.{Environment.ProcessId}.tmp";
        File.WriteAllBytes(temporary, JsonSerializer.SerializeToUtf8Bytes(value, Json));
        File.Move(temporary, path, overwrite: true);
    }
}
