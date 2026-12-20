using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;

namespace ZeusApps.Git.Server.Updates;

/// <summary>
/// <c>GET /api/updates</c> is the state. <c>POST .../check</c> checks now and answers the state with the result. <c>POST .../install</c>
/// starts the install (202; the progress comes as <c>UpdatesChanged</c>) and <c>DELETE</c> cancels it. <c>POST .../restart</c> closes the
/// app into the new version, or answers 409 with the sentence that says why not.
/// </summary>
internal static class UpdateEndpoints
{
    public static void Map(WebApplication app, UpdateManager updates)
    {
        app.MapGet("/api/updates", () => updates.State());
        app.MapPost("/api/updates/check", async (CancellationToken cancellationToken) => Results.Ok(await updates.CheckAsync(true, cancellationToken)));
        app.MapPost("/api/updates/install", () =>
            updates.StartInstall() is { } reason ? Results.Json(new { error = reason }, statusCode: StatusCodes.Status409Conflict) : Results.Accepted());
        app.MapDelete("/api/updates/install", () =>
        {
            updates.CancelInstall();
            return Results.NoContent();
        });
        app.MapPost("/api/updates/notes", async () => await updates.OpenNotesAsync() ? Results.NoContent() : Results.NotFound());
        app.MapPost("/api/updates/restart", () =>
            updates.Restart() is { Started: false } refused ? Results.Json(new { error = refused.Refusal }, statusCode: StatusCodes.Status409Conflict) : Results.Ok());
    }
}
