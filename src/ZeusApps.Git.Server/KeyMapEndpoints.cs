using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;

namespace ZeusApps.Git.Server;

/// <summary>The user's key file: reading it, making it from the keys in use, and opening it in the user's editor.</summary>
internal static class KeyMapEndpoints
{
    public static void Map(WebApplication app, LocalServerOptions options)
    {
        var path = options.DataFolder is { } folder ? DataFolder.KeyMapFile(folder) : null;

        app.MapGet("/api/keymap", () => path is null ? KeyFileContent.Empty : KeyFile.Read(path));

        // Makes the file with the keys in use when there is none, and says where it is.
        app.MapPost("/api/keymap", (NewKeyFile request) =>
        {
            if (path is null)
            {
                return Refused("There is no data folder for a key file.");
            }

            if (request.Entries is null || request.Entries.Any(entry => entry is not { Command.Length: > 0, Keys: not null }))
            {
                return Results.BadRequest(new { error = "The keys are needed." });
            }

            try
            {
                KeyFile.Create(path, request.Entries);
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                return Refused("The key file could not be written: " + e.Message);
            }

            return Results.Ok(new { path });
        });

        app.MapPost("/api/keymap/open", async (CancellationToken cancellationToken) =>
        {
            if (path is null || !File.Exists(path))
            {
                return Refused("There is no key file.");
            }

            if (options.OpenInEditor is not { } open)
            {
                return Refused("Opening a file is not available here.");
            }

            try
            {
                await open(path, cancellationToken);
            }
            catch (Exception e) when (e is System.ComponentModel.Win32Exception or IOException or InvalidOperationException)
            {
                return Refused("The file could not be opened: " + e.Message);
            }

            return Results.NoContent();
        });
    }

    private static IResult Refused(string reason) => Results.Json(new { error = reason }, statusCode: StatusCodes.Status409Conflict);
}

internal sealed record NewKeyFile(IReadOnlyList<KeyFileEntry>? Entries);
