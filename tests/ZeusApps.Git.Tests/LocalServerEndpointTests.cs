using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace ZeusApps.Git.Tests;

public sealed class LocalServerEndpointTests
{
    [Fact]
    public async Task Info_gives_the_display_name_and_version()
    {
        await using var app = await TestServer.StartAsync();

        var info = await app.GetJsonAsync("/api/info");

        Assert.Equal(AppInfo.DisplayName, info.GetProperty("name").GetString());
        Assert.Equal(AppInfo.Version, info.GetProperty("version").GetString());
    }

    [Fact]
    public async Task The_git_check_reports_missing_git()
    {
        await using var app = await TestServer.StartAsync();

        var git = await app.GetJsonAsync("/api/git");

        Assert.False(git.GetProperty("found").GetBoolean());
        Assert.NotEqual(JsonValueKind.Null, git.GetProperty("problem").ValueKind);
    }

    [Fact]
    public async Task Preferences_are_read_and_changed_field_by_field()
    {
        await using var app = await TestServer.StartAsync();
        var cookie = await app.SignInAsync();
        app.Preferences.Update(p => p with { Window = new SavedWindow(5, 6, 900, 700, true) });

        using var change = new HttpRequestMessage(HttpMethod.Put, "/api/preferences") { Content = JsonContent.Create(new { theme = "dark", sidebarWidth = 333 }) };
        var changed = await app.SendAsync(change, cookie);
        var reread = await app.GetJsonAsync("/api/preferences", cookie);

        Assert.Equal(HttpStatusCode.OK, changed.StatusCode);
        Assert.Equal("dark", reread.GetProperty("theme").GetString());
        Assert.Equal(333, reread.GetProperty("sidebarWidth").GetInt32());
        Assert.Equal(Preferences.DefaultDetailsWidth, reread.GetProperty("detailsWidth").GetInt32());
        Assert.Equal(new SavedWindow(5, 6, 900, 700, true), app.Preferences.Current.Window);
    }

    [Fact]
    public async Task An_unknown_theme_is_rejected_and_nothing_changes()
    {
        await using var app = await TestServer.StartAsync();
        var cookie = await app.SignInAsync();
        using var change = new HttpRequestMessage(HttpMethod.Put, "/api/preferences") { Content = JsonContent.Create(new { theme = "sepia" }) };

        var response = await app.SendAsync(change, cookie);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(Themes.System, app.Preferences.Current.Theme);
    }

    [Fact]
    public async Task Color_themes_are_changed_one_by_one_and_only_the_form_of_an_id_is_checked()
    {
        await using var app = await TestServer.StartAsync();
        var cookie = await app.SignInAsync();

        using var unknown = new HttpRequestMessage(HttpMethod.Put, "/api/preferences") { Content = JsonContent.Create(new { darkTheme = "not-in-this-build" }) };
        Assert.Equal(HttpStatusCode.OK, (await app.SendAsync(unknown, cookie)).StatusCode);
        var reread = await app.GetJsonAsync("/api/preferences", cookie);
        Assert.Equal("not-in-this-build", reread.GetProperty("darkTheme").GetString());
        Assert.Equal(ColorThemes.Switchyard, reread.GetProperty("lightTheme").GetString());

        foreach (var invalid in new[] { "Dracula", "has space", "", new string('a', 65) })
        {
            using var bad = new HttpRequestMessage(HttpMethod.Put, "/api/preferences") { Content = JsonContent.Create(new { lightTheme = invalid }) };
            Assert.Equal(HttpStatusCode.BadRequest, (await app.SendAsync(bad, cookie)).StatusCode);
        }

        Assert.Equal(ColorThemes.Switchyard, app.Preferences.Current.LightTheme);
    }

    [Fact]
    public async Task Only_a_signed_in_document_has_the_startup_style()
    {
        await using var app = await TestServer.StartAsync();
        app.Preferences.Update(p => p with { Theme = Themes.Dark, DarkTheme = "dracula" });
        var cookie = await app.SignInAsync();
        var signedIn = await app.GetAsync("/", cookie);
        Assert.Contains("startup-page", await signedIn.Content.ReadAsStringAsync());
        foreach (var path in new[] { "/", "/index.html", "/some/route" })
        {
            var anonymous = await app.GetAsync(path);
            Assert.DoesNotContain("startup-page", await anonymous.Content.ReadAsStringAsync());
        }
    }

    [Fact]
    public async Task The_embedded_interface_is_served_and_unknown_files_are_not_found()
    {
        await using var app = await TestServer.StartAsync();
        var cookie = await app.SignInAsync();

        var index = await app.GetAsync("/some/route");
        var missing = await app.GetAsync("/nothing.js");
        var missingApi = await app.GetAsync("/api/nothing", cookie);

        Assert.Equal(HttpStatusCode.OK, index.StatusCode);
        Assert.Equal("text/html", index.Content.Headers.ContentType?.MediaType);
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, missingApi.StatusCode);
    }
}

internal static class TestServerJson
{
    public static async Task<JsonElement> GetJsonAsync(this TestServer app, string path, string? cookie = null)
    {
        cookie ??= await app.SignInAsync();
        var response = await app.GetAsync(path, cookie);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement;
    }
}
