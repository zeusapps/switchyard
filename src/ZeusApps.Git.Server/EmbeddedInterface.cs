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

    public static IResult Find(string requestPath)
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
        return Results.Stream(stream, ContentType(name));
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
