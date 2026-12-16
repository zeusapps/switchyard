using System.Text.Json;
using Microsoft.AspNetCore.Http;

namespace ZeusApps.Git.Server;

/// <summary>The production build of the Angular interface, embedded in this assembly.</summary>
internal static class EmbeddedInterface
{
    private const string Prefix = "ZeusApps.Git.Ui/";

    private static readonly Lazy<Dictionary<string, string>> Names = new(() =>
        typeof(EmbeddedInterface).Assembly.GetManifestResourceNames()
            .Where(name => name.StartsWith(Prefix, StringComparison.Ordinal))
            .ToDictionary(name => name[Prefix.Length..].Replace('\\', '/'), name => name, StringComparer.Ordinal));

    private static readonly Lazy<Dictionary<string, string>> Pages = new(() =>
    {
        using var stream = typeof(EmbeddedInterface).Assembly.GetManifestResourceStream("StartupPages.json")!;
        return JsonSerializer.Deserialize<Dictionary<string, string>>(stream)!;
    });

    public static IResult Find(string requestPath, Preferences? preferences)
    {
        var name = requestPath.TrimStart('/');
        if (name.Length == 0 || !Path.HasExtension(name))
        {
            name = "index.html";
        }

        if (!Names.Value.TryGetValue(name, out var resource))
        {
            return Results.NotFound();
        }

        var stream = typeof(EmbeddedInterface).Assembly.GetManifestResourceStream(resource)!;
        if (name == "index.html" && preferences is not null)
        {
            using var reader = new StreamReader(stream);
            var document = reader.ReadToEnd().Replace("</head>", StartupStyle(preferences) + "</head>", StringComparison.Ordinal);
            return Results.Content(document, ContentType(name));
        }

        return Results.Stream(stream, ContentType(name));
    }

    // Only colors from the build enter the document. An unknown ID or a theme of the wrong kind uses the built-in page.
    private static string StartupStyle(Preferences preferences)
    {
        static string Rule(string kind, string id)
        {
            var pages = Pages.Value;
            var color = pages.GetValueOrDefault($"{kind}/{id}", pages[$"{kind}/switchyard"]);
            return $":root{{background:{color}!important;color-scheme:{kind}!important}}";
        }

        var light = Rule(Themes.Light, preferences.LightTheme);
        var dark = Rule(Themes.Dark, preferences.DarkTheme);
        var css = preferences.Theme switch
        {
            Themes.Light => light,
            Themes.Dark => dark,
            _ => $"{dark}@media (prefers-color-scheme: light){{{light}}}",
        };
        return $"<style id=\"startup-page\">{css}</style>";
    }

    private static string ContentType(string name) => Path.GetExtension(name) switch
    {
        ".html" => "text/html; charset=utf-8",
        ".js" => "text/javascript; charset=utf-8",
        ".css" => "text/css; charset=utf-8",
        ".svg" => "image/svg+xml",
        ".txt" => "text/plain; charset=utf-8",
        ".json" => "application/json",
        _ => "application/octet-stream",
    };
}
