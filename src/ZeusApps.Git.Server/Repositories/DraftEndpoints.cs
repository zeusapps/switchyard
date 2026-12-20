using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using ZeusApps.Git.Drafts;

namespace ZeusApps.Git.Server.Repositories;

/// <summary><c>Kind</c> is <c>commit</c> (the default) or <c>stash</c>. A stash draft ignores <c>Amend</c>.</summary>
internal sealed record DraftRequest(bool? Amend, string? Kind = null);

internal sealed record DraftStartedDto(string DraftId);

internal sealed record DraftClientDto(string Id, string Name, bool Installed, bool SignedIn, string? Version, string? Message);

/// <summary><c>Chosen</c> is the user's choice or null; <c>Selected</c> is the client a draft would use, or null when none is installed.</summary>
internal sealed record DraftClientsDto(string? Chosen, string? Selected, IReadOnlyList<DraftClientDto> Clients);

internal sealed record DraftClientChoice(string? Client);

internal sealed record DraftInstructionsBody(string? Text);

internal sealed record DraftInstructionsDto(string Text);

/// <summary>
/// The draft endpoints (decisions 3 and 5). Starting answers 202 at once with an ID; the result comes as <c>DraftReady</c>,
/// <c>DraftFailed</c> or <c>DraftCancelled</c> over the live connection. A client that cannot be used, a draft that already runs in the tab
/// and a tab that is not ready are a 409 with the words to show. All are subject to the credential, origin and fetch-metadata checks.
/// </summary>
internal static class DraftEndpoints
{
    public static void Map(WebApplication app, RepositoryManager repositories, DraftManager drafts, LocalServerOptions options)
    {
        app.MapGet("/api/draft/clients", async (bool? refresh, CancellationToken cancellationToken) =>
        {
            var statuses = refresh == true ? await drafts.Clients.RefreshAsync(cancellationToken) : await drafts.Clients.GetAsync(cancellationToken);
            return Results.Ok(new DraftClientsDto(
                options.Preferences.Current.DraftClient,
                drafts.Selected(statuses)?.Id,
                [.. statuses.Select(status => new DraftClientDto(status.Id, status.Name, status.Installed, status.SignedIn, status.Version, status.Message))]));
        });

        app.MapPut("/api/draft/client", (DraftClientChoice choice) =>
        {
            if (choice.Client is not null && !DraftClientIds.IsValid(choice.Client))
            {
                return Results.BadRequest(new { error = "Unknown client." });
            }

            options.Preferences.Update(current => current with { DraftClient = choice.Client });
            return Results.Ok(new DraftClientChoice(choice.Client));
        });

        app.MapGet("/api/draft/instructions", () => Results.Ok(new DraftInstructionsDto(options.Preferences.Current.DraftInstructions)));

        app.MapPut("/api/draft/instructions", (DraftInstructionsBody body) =>
        {
            if (Check(body.Text) is { } problem)
            {
                return problem;
            }

            options.Preferences.Update(current => current with { DraftInstructions = body.Text! });
            return Results.Ok(new DraftInstructionsDto(body.Text!));
        });

        app.MapGet("/api/repositories/{id}/draft-instructions", (string id) =>
            RepositoryEndpoints.WithTab(repositories, id, tab => Task.FromResult<IResult>(Results.Ok(new DraftInstructionsDto(drafts.GetRepositoryInstructions(tab) ?? string.Empty)))));

        app.MapPut("/api/repositories/{id}/draft-instructions", (string id, DraftInstructionsBody body) =>
        {
            if (Check(body.Text) is { } problem)
            {
                return Task.FromResult(problem);
            }

            return RepositoryEndpoints.WithTab(repositories, id, tab =>
            {
                drafts.SetRepositoryInstructions(tab, body.Text!);
                return Task.FromResult<IResult>(Results.Ok(new DraftInstructionsDto(body.Text!)));
            });
        });

        app.MapPost("/api/repositories/{id}/drafts", (string id, DraftRequest request, CancellationToken cancellationToken) =>
            RepositoryEndpoints.WithTab(repositories, id, async tab =>
            {
                DraftKind kind;
                switch (request.Kind)
                {
                    case null or "commit":
                        kind = DraftKind.Commit;
                        break;
                    case "stash":
                        kind = DraftKind.Stash;
                        break;
                    default:
                        return Results.BadRequest(new { error = "Unknown kind of draft." });
                }

                var (draftId, refusal) = await drafts.StartAsync(tab, request.Amend ?? false, cancellationToken, kind);
                return refusal is not null
                    ? Results.Json(new { error = refusal.Message }, statusCode: StatusCodes.Status409Conflict)
                    : Results.Json(new DraftStartedDto(draftId!), statusCode: StatusCodes.Status202Accepted);
            }));

        app.MapDelete("/api/repositories/{id}/drafts/{draftId}", async (string id, string draftId) =>
            repositories.Find(id) is null || !await drafts.CancelAsync(id, draftId) ? Results.NotFound() : Results.NoContent());
    }

    private static IResult? Check(string? text) =>
        text is null ? Results.BadRequest(new { error = "The text is needed." })
        : text.Length > DraftInputRequest.MaximumInstructionLength ? Results.BadRequest(new { error = $"Instructions can have at most {DraftInputRequest.MaximumInstructionLength} characters." })
        : null;
}
