using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Server.Repositories;

/// <summary>
/// Whole files (<c>paths</c>), or chosen lines of one file: <c>path</c>, <c>oldPath</c> for a renamed file, the <c>hash</c> that
/// the diff came with and the <c>lines</c>, indexes into the diff's <c>kinds</c>. A hunk is all of its changed lines.
/// </summary>
internal sealed record FileWriteRequest(string[]? Paths, string? Path, string? OldPath, string? Hash, int[]? Lines);

/// <summary>An untracked file and what of it to ignore: <c>file</c>, <c>folder</c> or <c>ending</c>.</summary>
internal sealed record IgnoreEntryRequest(string? Path, string? Kind);

internal sealed record IgnoreRequest(IgnoreEntryRequest?[]? Entries);

internal sealed record CommitRequest(string? Message, bool? Amend);

internal sealed record CommitResponse(string Hash);

internal sealed record CommitStateDto(string? InProgress, bool HasCommit, bool Detached, string? PreparedMessage, string? LastMessage);

internal sealed record PushedDto(IReadOnlyList<string> Branches);

/// <summary>
/// The write endpoints (decision 2). They are <c>POST</c> with a JSON body, so the server's credential, origin and fetch-metadata
/// checks apply as for every request and a foreign form cannot send one. A path that is not valid is a 400; a refusal
/// by the app (the file changed, a line that is not a changed line, a merge is in progress) and a failure of git are a 409 with the message. A write that has started
/// is not ended by the request: only the wait in the repository's queue follows the request's token.
/// </summary>
internal static class WriteEndpoints
{
    public static void Map(WebApplication app, RepositoryManager manager)
    {
        app.MapPost("/api/repositories/{id}/stage", (string id, FileWriteRequest request, CancellationToken cancellationToken) =>
            Write(manager, id, request, LineAction.Stage, (repository, paths) => repository.StageAsync(paths, cancellationToken), cancellationToken));

        app.MapPost("/api/repositories/{id}/unstage", (string id, FileWriteRequest request, CancellationToken cancellationToken) =>
            Write(manager, id, request, LineAction.Unstage, (repository, paths) => repository.UnstageAsync(paths, cancellationToken), cancellationToken));

        app.MapPost("/api/repositories/{id}/discard", (string id, FileWriteRequest request, CancellationToken cancellationToken) =>
            Write(manager, id, request, LineAction.Discard, (repository, paths) => repository.DiscardAsync(paths, cancellationToken), cancellationToken));

        app.MapPost("/api/repositories/{id}/ignore", (string id, IgnoreRequest request, CancellationToken cancellationToken) =>
            Ignore(manager, id, request, cancellationToken));

        app.MapPost("/api/repositories/{id}/commit", (string id, CommitRequest request, CancellationToken cancellationToken) =>
            request.Message is null
                ? Task.FromResult(Results.BadRequest(new { error = "A message is needed." }))
                : Guarded(manager, id, async repository => Results.Ok(new CommitResponse(await repository.CommitAsync(request.Message, request.Amend ?? false, cancellationToken)))));

        app.MapGet("/api/repositories/{id}/commit/state", (string id, CancellationToken cancellationToken) =>
            RepositoryEndpoints.WithTab(manager, id, async tab =>
            {
                var state = await tab.Repository!.ReadCommitStateAsync(cancellationToken);
                return Results.Ok(new CommitStateDto(state.InProgress, state.HasCommit, state.Detached, state.PreparedMessage, state.LastMessage));
            }));

        app.MapGet("/api/repositories/{id}/commit/pushed", (string id, CancellationToken cancellationToken) =>
            RepositoryEndpoints.WithTab(manager, id, async tab => Results.Ok(new PushedDto(await tab.Repository!.ReadPushedAsync(cancellationToken)))));
    }

    private static Task<IResult> Ignore(RepositoryManager manager, string id, IgnoreRequest request, CancellationToken cancellationToken)
    {
        var entries = new List<IgnoreEntry>();
        foreach (var entry in request.Entries ?? [])
        {
            IgnoreKind? kind = entry?.Kind switch
            {
                "file" => IgnoreKind.File,
                "folder" => IgnoreKind.Folder,
                "ending" => IgnoreKind.Ending,
                _ => null,
            };
            if (kind is null || string.IsNullOrEmpty(entry!.Path))
            {
                return Task.FromResult(Results.BadRequest(new { error = "Each entry needs a path and a kind: file, folder or ending." }));
            }

            entries.Add(new IgnoreEntry(entry.Path, kind.Value));
        }

        return entries.Count == 0
            ? Task.FromResult(Results.BadRequest(new { error = "At least one entry is needed." }))
            : Guarded(manager, id, async repository =>
            {
                await repository.IgnoreAsync(entries, cancellationToken);
                return Results.NoContent();
            });
    }

    private static Task<IResult> Write(
        RepositoryManager manager,
        string id,
        FileWriteRequest request,
        LineAction action,
        Func<OpenRepository, string[], Task> files,
        CancellationToken cancellationToken)
    {
        if (request.Lines is not null)
        {
            return request.Paths is not null || string.IsNullOrEmpty(request.Path) || string.IsNullOrEmpty(request.Hash)
                ? Task.FromResult(Results.BadRequest(new { error = "Chosen lines need a path and a hash, and no paths." }))
                : Guarded(manager, id, async repository =>
                {
                    await repository.ApplyLinesAsync(action, request.Path, request.OldPath, request.Hash, request.Lines, cancellationToken);
                    return Results.NoContent();
                });
        }

        return request.Paths is not { Length: > 0 }
            ? Task.FromResult(Results.BadRequest(new { error = "At least one path is needed." }))
            : Guarded(manager, id, async repository =>
            {
                await files(repository, request.Paths);
                return Results.NoContent();
            });
    }

    internal static Task<IResult> Guarded(RepositoryManager manager, string id, Func<OpenRepository, Task<IResult>> write) =>
        RepositoryEndpoints.WithTab(manager, id, async tab =>
        {
            try
            {
                return await write(tab.Repository!);
            }
            catch (ArgumentException e)
            {
                return Results.BadRequest(new { error = e.Message });
            }
            catch (WriteRefusedException e) when (e.MayForce)
            {
                return Results.Json(new { error = e.Message, markers = e.Markers, mayForce = true }, statusCode: StatusCodes.Status409Conflict);
            }
            catch (WriteRefusedException e)
            {
                return Results.Json(new { error = e.Message }, statusCode: StatusCodes.Status409Conflict);
            }
            catch (GitException e)
            {
                GitFailureLog.Write(manager.Log, id, e);
                return Results.Json(new { error = e.Message }, statusCode: StatusCodes.Status409Conflict);
            }
            catch (Exception e) when (e is System.ComponentModel.Win32Exception or IOException or UnauthorizedAccessException)
            {
                // Git could not be started, or its files could not be reached: say so in words, not as a bare 500.
                GitFailureLog.Unreachable(manager.Log, id, e);
                return Results.Json(new { error = e.Message }, statusCode: StatusCodes.Status409Conflict);
            }
        });
}
