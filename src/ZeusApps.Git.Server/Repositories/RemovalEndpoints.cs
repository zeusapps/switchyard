using System.ComponentModel;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Server.Repositories;

/// <summary>
/// The removal of worktrees. <c>{id}</c> names the repository by one of its tabs, which may be the tab of the worktree that goes, or
/// one whose folder is gone. Every outcome of a removal is a 200 with one result for each item; 409 means that the repository is not
/// reachable through the tab.
/// </summary>
internal static class RemovalEndpoints
{
    /// <summary>More than any repository has worktrees.</summary>
    private const int MaximumItems = 500;

    public static void Map(WebApplication app, RepositoryManager manager, RemovalManager removals)
    {
        app.MapGet("/api/repositories/{id}/worktrees/removal", (string id, string? path, CancellationToken cancellationToken) =>
            IsFolder(path)
                ? Guarded(manager, id, async tab => Results.Ok(await removals.AskAsync(tab, path!, cancellationToken)))
                : Task.FromResult(Results.BadRequest(new { error = "An absolute folder path is needed." })));

        app.MapGet("/api/repositories/{id}/worktrees/finished", (string id, CancellationToken cancellationToken) =>
            Guarded(manager, id, async tab => Results.Ok(new FinishedWorktreesDto(await removals.ReadFinishedAsync(tab, cancellationToken)))));

        app.MapPost("/api/repositories/{id}/worktrees/remove", (string id, RemovalRequest request, CancellationToken cancellationToken) =>
            request.Items is { Length: > 0 and <= MaximumItems } items && items.All(item => IsFolder(item?.Path))
                ? Guarded(manager, id, async tab => Results.Ok(new RemovalResultsDto(await removals.RemoveAsync(tab, items, cancellationToken))))
                : Task.FromResult(Results.BadRequest(new { error = "A list of worktrees with absolute folder paths is needed." })));

        app.MapPost("/api/worktree-leftovers/{leftover}/delete", (string leftover) =>
            removals.DeleteLeftover(leftover) is { } result ? Results.Ok(result) : Results.NotFound());
    }

    private static bool IsFolder(string? path) => !string.IsNullOrWhiteSpace(path) && Path.IsPathFullyQualified(path);

    private static async Task<IResult> Guarded(RepositoryManager manager, string id, Func<RepositoryTab, Task<IResult>> run)
    {
        if (manager.Find(id) is not { } tab)
        {
            return Results.NotFound();
        }

        try
        {
            return await run(tab);
        }
        catch (WriteRefusedException e)
        {
            return Results.Json(new { error = e.Message }, statusCode: StatusCodes.Status409Conflict);
        }
        catch (GitException e)
        {
            GitFailureLog.Read(manager.Log, id, e);
            return Results.Json(new { error = e.Message }, statusCode: StatusCodes.Status500InternalServerError);
        }
        catch (Exception e) when (e is Win32Exception or IOException or UnauthorizedAccessException)
        {
            GitFailureLog.Unreachable(manager.Log, id, e);
            return Results.Json(new { error = e.Message }, statusCode: StatusCodes.Status500InternalServerError);
        }
    }
}
