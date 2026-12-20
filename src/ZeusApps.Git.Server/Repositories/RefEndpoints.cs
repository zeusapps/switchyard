using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Server.Repositories;

/// <summary>
/// One body for the branch writes: <c>name</c> (a remote branch as <c>origin/feature</c> when checking out a remote branch),
/// the <c>hash</c> that the interface showed for it (for a create, the commit to branch from), <c>checkout</c> for a create,
/// <c>newName</c> for a rename and <c>force</c> for a delete after its question.
/// </summary>
internal sealed record BranchRequest(string? Name, string? Hash, bool? Checkout, string? NewName, bool? Force);

/// <summary>A tag write: <c>name</c>, the <c>hash</c> of the commit it points at (for a create, where it goes) and an optional <c>message</c>, which makes the tag annotated.</summary>
internal sealed record TagRequest(string? Name, string? Hash, string? Message);

/// <summary>A stash write: <c>message</c> for a new stash; <c>index</c> and the stash's <c>hash</c> for pop, apply and drop.</summary>
internal sealed record StashRequest(string? Message, int? Index, string? Hash);

/// <summary><c>valid</c>: git accepts the name. <c>exists</c>: a branch or tag of that name exists. <c>reason</c> says why a name cannot be used, for the prompt.</summary>
internal sealed record RefNameDto(bool Valid, bool Exists, string? Reason);

/// <summary>The commits that deleting a branch would leave on no branch or tag: how many, and the subjects of the newest five.</summary>
internal sealed record LostDto(int Count, IReadOnlyList<string> Subjects);

/// <summary>
/// The quick writes of step 8 (decision 1 and 3). They answer in their own request like step 6's: 204 on success, 400 for a name or
/// hash that is not well formed, 409 with the message when the app refuses (a name that exists, a hash that moved: "look again") or
/// git fails. Each write runs in the repository's write queue and the tab's lists are current when it returns.
/// </summary>
internal static class RefEndpoints
{
    public static void Map(WebApplication app, RepositoryManager manager)
    {
        app.MapGet("/api/repositories/{id}/ref-name", (string id, string? kind, string? name, CancellationToken cancellationToken) =>
            kind is not ("branch" or "tag")
                ? Task.FromResult(Results.BadRequest(new { error = "The kind is branch or tag." }))
                : WriteEndpoints.Guarded(manager, id, async repository =>
                {
                    var check = await repository.CheckRefNameAsync(kind == "branch" ? RefKind.Branch : RefKind.Tag, name ?? string.Empty, cancellationToken);
                    return Results.Ok(new RefNameDto(check.Valid, check.Exists, check.Reason));
                }));

        app.MapGet("/api/repositories/{id}/branches/lost", (string id, string? name, string? hash, CancellationToken cancellationToken) =>
            Needs(name) ?? WriteEndpoints.Guarded(manager, id, async repository =>
            {
                var lost = await repository.ReadLostCommitsAsync(name!, hash, cancellationToken);
                return Results.Ok(new LostDto(lost.Count, lost.Subjects));
            }));

        Branch(app, manager, "", (repository, request, token) => repository.CreateBranchAsync(request.Name!, request.Hash, request.Checkout ?? false, token));
        Branch(app, manager, "/checkout", (repository, request, token) => repository.CheckoutBranchAsync(request.Name!, request.Hash, token));
        Branch(app, manager, "/checkout-remote", (repository, request, token) => repository.CheckoutRemoteBranchAsync(request.Name!, request.Hash, token));
        Branch(app, manager, "/rename", (repository, request, token) => repository.RenameBranchAsync(request.Name!, request.Hash, request.NewName ?? string.Empty, token));
        Branch(app, manager, "/delete", (repository, request, token) => repository.DeleteBranchAsync(request.Name!, request.Hash, request.Force ?? false, token));

        app.MapPost("/api/repositories/{id}/tags", (string id, TagRequest request, CancellationToken cancellationToken) =>
            Needs(request.Name) ?? WriteEndpoints.Guarded(manager, id, async repository =>
            {
                await repository.CreateTagAsync(request.Name!, request.Hash, request.Message, cancellationToken);
                return Results.NoContent();
            }));

        app.MapPost("/api/repositories/{id}/tags/delete", (string id, TagRequest request, CancellationToken cancellationToken) =>
            Needs(request.Name) ?? WriteEndpoints.Guarded(manager, id, async repository =>
            {
                await repository.DeleteTagAsync(request.Name!, request.Hash, cancellationToken);
                return Results.NoContent();
            }));

        app.MapPost("/api/repositories/{id}/stashes", (string id, StashRequest request, CancellationToken cancellationToken) =>
            WriteEndpoints.Guarded(manager, id, async repository =>
            {
                await repository.StashAsync(request.Message, cancellationToken);
                return Results.NoContent();
            }));

        foreach (var action in new[] { "pop", "apply", "drop" })
        {
            app.MapPost($"/api/repositories/{{id}}/stashes/{action}", (string id, StashRequest request, CancellationToken cancellationToken) =>
                request.Index is null
                    ? Task.FromResult(Results.BadRequest(new { error = "A stash number is needed." }))
                    : WriteEndpoints.Guarded(manager, id, async repository =>
                    {
                        await repository.StashActionAsync(action, request.Index.Value, request.Hash, cancellationToken);
                        return Results.NoContent();
                    }));
        }
    }

    private static void Branch(WebApplication app, RepositoryManager manager, string suffix, Func<OpenRepository, BranchRequest, CancellationToken, Task> write) =>
        app.MapPost("/api/repositories/{id}/branches" + suffix, (string id, BranchRequest request, CancellationToken cancellationToken) =>
            Needs(request.Name) ?? WriteEndpoints.Guarded(manager, id, async repository =>
            {
                await write(repository, request, cancellationToken);
                return Results.NoContent();
            }));

    private static Task<IResult>? Needs(string? name) =>
        string.IsNullOrEmpty(name) ? Task.FromResult(Results.BadRequest(new { error = "A name is needed." })) : null;
}
