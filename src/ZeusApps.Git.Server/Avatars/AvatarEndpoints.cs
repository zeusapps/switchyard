using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using ZeusApps.Git.Avatars;

namespace ZeusApps.Git.Server.Avatars;

/// <summary>
/// <c>GET /api/avatars/lookup?email=</c> answers <c>{kind: "picture", key}</c>, <c>{kind: "agent", agent}</c> or <c>{kind: "none"}</c>.
/// <c>GET /api/avatars/&lt;key&gt;</c> answers the cached picture, or 404. The interface never asks an outside address.
/// </summary>
internal static class AvatarEndpoints
{
    public static void Map(WebApplication app, AvatarService avatars)
    {
        app.MapGet("/api/avatars/lookup", async (string? email, CancellationToken cancellationToken) =>
            Results.Json(await avatars.LookupAsync(email, cancellationToken), new System.Text.Json.JsonSerializerOptions(System.Text.Json.JsonSerializerDefaults.Web)
            {
                DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull,
            }));
        app.MapGet("/api/avatars/{key}", (string key, HttpContext context) =>
        {
            if (!AvatarSources.IsKey(key) || avatars.Picture(key) is not var (bytes, contentType))
            {
                return Results.NotFound();
            }

            context.Response.Headers.CacheControl = "private, max-age=3600";
            return Results.File(bytes, contentType);
        });
    }
}
