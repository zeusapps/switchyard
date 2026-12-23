using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Server.Repositories;

/// <summary>
/// What to run. <c>kind</c> is <c>fetch</c>, <c>updateAll</c>, <c>pull</c>, <c>pullMerge</c>, <c>pullRebase</c>, <c>push</c>, <c>prepareForcePush</c>, <c>forcePush</c>, <c>pushTag</c> or
/// <c>deleteRemoteBranch</c>. <c>remote</c> is needed for a first push (and its <c>prepareForcePush</c>) or a tag push with several remotes, and to delete on a remote. <c>tag</c> and its
/// <c>hash</c> for <c>pushTag</c>; <c>branch</c> and the remote-tracking branch's <c>hash</c> for <c>deleteRemoteBranch</c>, which deletes only while the remote branch still has that hash.
/// <c>upstream</c> for <c>push</c> is the upstream that the interface showed (empty for none); another one now is refused. <c>newBranch</c> for <c>push</c>, <c>prepareForcePush</c> and <c>forcePush</c> sends the branch to a new branch of its own name and makes that its upstream. <c>target</c> for <c>forcePush</c> is the remote branch that the question named (<c>origin/feature/x</c>); another target now is refused. <c>lease</c> for <c>forcePush</c> is the <c>remoteHash</c> of the finished <c>prepareForcePush</c>, or an empty string when it had none.
/// <c>pull</c>, <c>push</c>, <c>prepareForcePush</c> and <c>forcePush</c> take an optional local <c>branch</c> (the checked-out one without it); with it, <c>hash</c> (the branch's) and <c>upstream</c> are needed.
/// </summary>
internal sealed record SyncStartRequest(string? Kind, string? Remote, string? Tag, string? Branch, string? Hash, string? Lease, bool? NewBranch = null, string? Upstream = null, string? Target = null);

internal sealed record SyncStartedDto(string OperationId);

/// <summary>
/// The network work endpoints (decision 1 of step 8). <c>POST /api/repositories/{id}/sync</c> answers 202 with an operation ID at
/// once; <c>SyncProgress</c> and <c>SyncFinished</c> follow over the live connection. A second operation in the repository, or a
/// request that cannot run now, is a 409 with the words to show; a request that is not well formed is a 400. <c>DELETE
/// .../sync/{operationId}</c> cancels, waits up to 5 seconds for the operation to end and answers 204 (404 for an unknown operation).
/// <c>GET .../sync</c> says whether one runs.
/// </summary>
internal static class SyncEndpoints
{
    public static void Map(WebApplication app, RepositoryManager repositories, SyncManager syncs)
    {
        app.MapPost("/api/repositories/{id}/sync", (string id, SyncStartRequest request, CancellationToken cancellationToken) =>
            SyncManager.ParseKind(request.Kind) is not { } kind
                ? Task.FromResult(Results.BadRequest(new { error = "Unknown kind of network work." }))
                : WriteEndpoints.Guarded(repositories, id, async repository =>
                {
                    var tab = repositories.Find(id)!;
                    var operationId = await syncs.StartAsync(
                        tab,
                        new SyncRequest(kind) { Remote = request.Remote, Tag = request.Tag, Branch = request.Branch, Hash = request.Hash, Lease = request.Lease, NewBranch = request.NewBranch == true, Upstream = request.Upstream, NamedBranch = request.Target },
                        cancellationToken);
                    return Results.Json(new SyncStartedDto(operationId), statusCode: StatusCodes.Status202Accepted);
                }));

        app.MapGet("/api/repositories/{id}/sync", (string id) =>
            repositories.Find(id) is { } tab ? Results.Ok(syncs.StateOf(tab)) : Results.NotFound());

        app.MapDelete("/api/repositories/{id}/sync/{operationId}", async (string id, string operationId) =>
            repositories.Find(id) is not { } tab || !await syncs.CancelAsync(tab, operationId) ? Results.NotFound() : Results.NoContent());
    }
}
