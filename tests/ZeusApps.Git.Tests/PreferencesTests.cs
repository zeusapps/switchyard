using System.Text.Json;

namespace ZeusApps.Git.Tests;

public sealed class PreferencesTests
{
    [Fact]
    public void Author_pictures_are_on_by_default_survive_a_restart_and_read_as_on_from_an_old_file()
    {
        using var folder = new TempFolder();
        var path = folder.File("preferences.json");
        File.WriteAllText(path, """{"theme":"dark"}""");
        Assert.True(new PreferencesStore(path).Current.AuthorPictures);

        new PreferencesStore(path).Update(p => p with { AuthorPictures = false });

        Assert.False(new PreferencesStore(path).Current.AuthorPictures);
    }

    [Fact]
    public void Key_hints_are_on_by_default_also_from_an_old_file_and_stay_off()
    {
        using var folder = new TempFolder();
        var path = folder.File("preferences.json");
        File.WriteAllText(path, """{"theme":"dark"}""");
        Assert.True(new PreferencesStore(path).Current.KeyHints);

        new PreferencesStore(path).Update(p => p with { KeyHints = false });

        Assert.False(new PreferencesStore(path).Current.KeyHints);
    }

    [Fact]
    public void The_key_layout_is_the_default_from_an_old_file_is_kept_also_when_unknown_and_replaces_an_invalid_one()
    {
        using var folder = new TempFolder();
        var path = folder.File("preferences.json");
        File.WriteAllText(path, """{"theme":"dark"}""");
        Assert.Equal(KeyLayouts.Default, new PreferencesStore(path).Current.KeyLayout);

        new PreferencesStore(path).Update(p => p with { KeyLayout = "left-hand" });
        Assert.Equal("left-hand", new PreferencesStore(path).Current.KeyLayout);

        File.WriteAllText(path, """{"keyLayout":"a-layout-from-a-newer-build"}""");
        var next = new PreferencesStore(path);
        next.Update(value => value with { SidebarWidth = 301 });
        Assert.Equal("a-layout-from-a-newer-build", new PreferencesStore(path).Current.KeyLayout);

        File.WriteAllText(path, """{"keyLayout":"Not Valid!"}""");
        Assert.Equal(KeyLayouts.Default, new PreferencesStore(path).Current.KeyLayout);
    }

    [Fact]
    public void The_side_panels_are_open_from_an_old_file_and_stay_collapsed_each_on_its_own()
    {
        using var folder = new TempFolder();
        var path = folder.File("preferences.json");
        File.WriteAllText(path, """{"theme":"dark","sidebarWidth":300}""");
        var old = new PreferencesStore(path).Current;
        Assert.False(old.SidebarCollapsed);
        Assert.False(old.DetailsCollapsed);

        new PreferencesStore(path).Update(p => p with { DetailsCollapsed = true });

        var saved = new PreferencesStore(path).Current;
        Assert.False(saved.SidebarCollapsed);
        Assert.True(saved.DetailsCollapsed);
        Assert.Equal(300, saved.SidebarWidth);
    }

    [Fact]
    public void A_new_data_folder_gives_defaults()
    {
        using var folder = new TempFolder();

        var store = new PreferencesStore(folder.File("preferences.json"));

        Assert.Equal(new Preferences(), store.Current);
        Assert.Equal(Themes.System, store.Current.Theme);
        Assert.False(store.Current.CalmMode);
    }

    [Fact]
    public void Changes_survive_a_restart()
    {
        using var folder = new TempFolder();
        var path = folder.File("preferences.json");
        new PreferencesStore(path).Update(p => p with { Theme = Themes.Dark, CalmMode = true, SidebarWidth = 321, Window = new SavedWindow(10, 20, 900, 700, true, 1.5) });

        var reloaded = new PreferencesStore(path).Current;

        Assert.Equal(Themes.Dark, reloaded.Theme);
        Assert.True(reloaded.CalmMode);
        Assert.Equal(321, reloaded.SidebarWidth);
        Assert.Equal(new SavedWindow(10, 20, 900, 700, true, 1.5), reloaded.Window);
    }

    [Fact]
    public void An_unreadable_file_is_copied_aside_and_defaults_are_used()
    {
        using var folder = new TempFolder();
        var path = folder.File("preferences.json");
        File.WriteAllText(path, "{ this is not json");

        var store = new PreferencesStore(path, new Microsoft.Extensions.Time.Testing.FakeTimeProvider(new DateTimeOffset(2026, 12, 8, 12, 0, 0, TimeSpan.Zero)));

        Assert.Equal(new Preferences(), store.Current);
        Assert.NotNull(store.UnreadableCopy);
        Assert.Equal("{ this is not json", File.ReadAllText(store.UnreadableCopy));
    }

    [Fact]
    public void Settings_of_a_newer_build_are_kept_when_this_build_saves()
    {
        using var folder = new TempFolder();
        var path = folder.File("preferences.json");
        File.WriteAllText(path, """{"theme":"light","fontScale":1.25,"future":{"a":[1,2]}}""");

        var store = new PreferencesStore(path);
        store.Update(p => p with { SidebarWidth = 300 });

        using var saved = JsonDocument.Parse(File.ReadAllText(path));
        Assert.Equal("light", saved.RootElement.GetProperty("theme").GetString());
        Assert.Equal(1.25, saved.RootElement.GetProperty("fontScale").GetDouble());
        Assert.Equal(2, saved.RootElement.GetProperty("future").GetProperty("a")[1].GetInt32());
    }

    [Fact]
    public void An_unknown_theme_falls_back_to_system()
    {
        using var folder = new TempFolder();
        var path = folder.File("preferences.json");
        File.WriteAllText(path, """{"theme":"sepia","sidebarWidth":250}""");

        var store = new PreferencesStore(path);

        Assert.Equal(Themes.System, store.Current.Theme);
        Assert.Equal(250, store.Current.SidebarWidth);
    }

    [Fact]
    public void The_file_list_mode_defaults_to_path_keeps_every_known_value_over_a_restart_and_replaces_an_unknown_one()
    {
        using var folder = new TempFolder();
        var path = folder.File("preferences.json");

        Assert.Equal(FileListModes.Path, new PreferencesStore(path).Current.FileListMode);
        foreach (var mode in new[] { FileListModes.Path, FileListModes.Tree, FileListModes.All })
        {
            new PreferencesStore(path).Update(value => value with { FileListMode = mode });
            Assert.Equal(mode, new PreferencesStore(path).Current.FileListMode);
        }

        File.WriteAllText(path, """{"fileListMode":"grid"}""");
        Assert.Equal(FileListModes.Path, new PreferencesStore(path).Current.FileListMode);
    }

    [Fact]
    public void Missing_or_unknown_markdown_view_uses_rendered_and_survives_partial_saves()
    {
        using var folder = new TempFolder();
        var path = folder.File("preferences.json");
        File.WriteAllText(path, """{"theme":"light","futureFlag":true}""");

        var old = new PreferencesStore(path);
        Assert.Equal(MarkdownViews.Rendered, old.Current.MarkdownView);
        old.Update(value => value with { MarkdownView = MarkdownViews.Source });
        Assert.Equal(MarkdownViews.Source, new PreferencesStore(path).Current.MarkdownView);

        File.WriteAllText(path, """{"markdownView":"html","futureFlag":true}""");
        var invalid = new PreferencesStore(path);
        Assert.Equal(MarkdownViews.Rendered, invalid.Current.MarkdownView);
        invalid.Update(value => value with { SidebarWidth = 301 });
        using var saved = JsonDocument.Parse(File.ReadAllText(path));
        Assert.Equal("rendered", saved.RootElement.GetProperty("markdownView").GetString());
        Assert.True(saved.RootElement.GetProperty("futureFlag").GetBoolean());
    }

    [Fact]
    public void Color_themes_default_to_switchyard_keep_an_unknown_id_and_replace_an_invalid_one()
    {
        using var folder = new TempFolder();
        var path = folder.File("preferences.json");

        File.WriteAllText(path, """{"theme":"dark","futureFlag":true}""");
        var old = new PreferencesStore(path);
        Assert.Equal(ColorThemes.Switchyard, old.Current.LightTheme);
        Assert.Equal(ColorThemes.Switchyard, old.Current.DarkTheme);

        File.WriteAllText(path, """{"lightTheme":"a-theme-from-a-newer-build","darkTheme":"Not Valid!"}""");
        var next = new PreferencesStore(path);
        Assert.Equal("a-theme-from-a-newer-build", next.Current.LightTheme);
        Assert.Equal(ColorThemes.Switchyard, next.Current.DarkTheme);

        next.Update(value => value with { SidebarWidth = 301 });
        using var saved = JsonDocument.Parse(File.ReadAllText(path));
        Assert.Equal("a-theme-from-a-newer-build", saved.RootElement.GetProperty("lightTheme").GetString());

        next.Update(value => value with { DarkTheme = "one-dark-pro" });
        var restarted = new PreferencesStore(path);
        Assert.Equal("one-dark-pro", restarted.Current.DarkTheme);
        Assert.Equal("a-theme-from-a-newer-build", restarted.Current.LightTheme);
    }

    [Theory]
    [InlineData("""{"theme":"dark"}""")]
    [InlineData("""{"theme":"dark","calmMode":{"enabled":true}}""")]
    public void Missing_or_invalid_calm_mode_leaves_animation_on_and_keeps_other_preferences(string json)
    {
        using var folder = new TempFolder();
        var path = folder.File("preferences.json");
        File.WriteAllText(path, json);

        var store = new PreferencesStore(path);

        Assert.False(store.Current.CalmMode);
        Assert.Equal(Themes.Dark, store.Current.Theme);
        Assert.Null(store.UnreadableCopy);
    }

    [Fact]
    public async Task Saves_from_different_threads_do_not_overwrite_each_others_fields()
    {
        using var folder = new TempFolder();
        var store = new PreferencesStore(folder.File("preferences.json"));
        var window = Task.Run(() =>
        {
            for (var i = 1; i <= 100; i++)
            {
                store.Update(p => p with { Window = new SavedWindow(i, i, 800 + i, 600, false) });
            }
        });
        var theme = Task.Run(() =>
        {
            for (var i = 1; i <= 100; i++)
            {
                store.Update(p => p with { Theme = i % 2 == 0 ? Themes.Dark : Themes.Light, DetailsWidth = 100 + i });
            }
        });
        await Task.WhenAll(window, theme);

        var reloaded = new PreferencesStore(folder.File("preferences.json")).Current;

        Assert.Equal(new SavedWindow(100, 100, 900, 600, false), reloaded.Window);
        Assert.Equal(200, reloaded.DetailsWidth);
        Assert.Equal(Themes.Dark, reloaded.Theme);
        Assert.Empty(Directory.GetFiles(folder.Path, "*.tmp"));
    }

    [Fact]
    public void Two_data_folders_are_independent()
    {
        using var first = new TempFolder();
        using var second = new TempFolder();
        new PreferencesStore(first.File("preferences.json")).Update(p => p with { Theme = Themes.Dark });

        Assert.Equal(Themes.System, new PreferencesStore(second.File("preferences.json")).Current.Theme);
        Assert.False(File.Exists(second.File("preferences.json")));
    }

    [Theory]
    [InlineData(false, "ZeusApps.Git")]
    [InlineData(true, "ZeusApps.Git.Development")]
    public void The_default_data_folder_is_named_by_the_kind_of_build_under_the_platform_application_data(bool development, string name)
    {
        Assert.Equal(
            Path.Combine("local", name),
            DataFolder.DefaultPath(HostPlatform.Windows, "local", "home", development));
        Assert.Equal(
            Path.Combine("home", "Library", "Application Support", name),
            DataFolder.DefaultPath(HostPlatform.MacOS, "local", "home", development));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void A_chosen_data_folder_takes_the_place_of_the_default_one(bool development)
    {
        using var folder = new TempFolder();

        Assert.Equal(folder.File("chosen"), DataFolder.Resolve(folder.File("chosen"), development));
        Assert.True(Directory.Exists(folder.File("chosen")));
    }

    [Fact]
    public void Given_names_that_cannot_be_used_are_left_out_and_the_others_are_kept()
    {
        using var folder = new TempFolder();
        var file = folder.File("preferences.json");
        File.WriteAllText(file, """{"theme":"dark","tabNames":{"a":"Login","b":3,"c":"","d":"  ","e":"x\ny"},"projectNames":[1]}""");

        var loaded = new PreferencesStore(file).Current;

        Assert.Equal("dark", loaded.Theme);
        Assert.Equal(new Dictionary<string, string> { ["a"] = "Login" }, loaded.TabNames);
        Assert.Null(loaded.ProjectNames);
    }
}
