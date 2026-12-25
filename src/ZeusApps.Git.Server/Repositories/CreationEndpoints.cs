using System.ComponentModel;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Server.Repositories;

internal sealed record WorkingLinkDto(string Path, string Target, bool Missing, bool Folder);

internal sealed record OpenLinkRequest(string? Path);

/// <summary>
/// New worktree (step 9c) and the links of the working folder. <c>{id}</c> names the repository by one of its tabs. Every outcome
/// of a creation is a 200; 409 means that the repository is not reachable through the tab. A target of a link is read by the
/// server from the link itself; the interface never sends one.
/// </summary>
internal static class CreationEndpoints
{
    /// <summary>More than any project has links.</summary>
    private const int MaximumLinks = 500;

    public static void Map(WebApplication app, RepositoryManager manager, CreationManager creations, LocalServerOptions options)
    {
        app.MapGet("/api/repositories/{id}/worktrees/new", (string id, string? kind, string? value, CancellationToken cancellationToken) =>
            Start(kind, value) is { } start
                ? Guarded(manager, id, async tab => Results.Ok(await creations.ReadAsync(tab, start, cancellationToken)))
                : Task.FromResult(BadStart()));

        // Apart from the start, so that the window takes a name while the links are read.
        app.MapGet("/api/repositories/{id}/worktrees/new/links", (string id, CancellationToken cancellationToken) =>
            Guarded(manager, id, async tab => Results.Ok(await creations.ReadLinksAsync(tab, cancellationToken))));

        app.MapGet("/api/repositories/{id}/worktrees/new/name", (string id, string? kind, string? value, string? name, string? folder, CancellationToken cancellationToken) =>
            Start(kind, value) is { } start
                ? Guarded(manager, id, async tab => Results.Ok(await creations.CheckAsync(tab, start, name ?? string.Empty, folder, cancellationToken)))
                : Task.FromResult(BadStart()));

        app.MapPost("/api/repositories/{id}/worktrees", (string id, CreateWorktreeRequest request, CancellationToken cancellationToken) =>
        {
            NameAction? action = request.Action switch { "new" => NameAction.New, "local" => NameAction.Local, "track" => NameAction.Track, _ => null };
            return Start(request.Kind, request.Value) is not { } start || action is null || string.IsNullOrEmpty(request.Name)
                || string.IsNullOrEmpty(request.Commit) || request.Links is { Length: > MaximumLinks }
                    ? Task.FromResult(Results.BadRequest(new { error = "A start, a name, what it does and the commit are needed." }))
                    : Guarded(manager, id, async tab => Results.Ok(await creations.CreateAsync(
                        tab, new(start, request.Name, request.Folder, action.Value, request.Commit, request.Links ?? []), cancellationToken)));
        });

        // The links of the tab's working folder, for All files.
        app.MapGet("/api/repositories/{id}/links", (string id, CancellationToken cancellationToken) =>
            RepositoryEndpoints.WithTab(manager, id, async tab =>
            {
                var repository = tab.Repository!;
                var links = await LinkReader.ReadAsync(repository.Git, repository.Location.TopFolder, cancellationToken);
                return Results.Ok(links.Select(link => new WorkingLinkDto(link.Path, link.Target, link.Missing, link.TargetIsFolder)).ToList());
            }));

        // Shows the folder that a link points at in the system's file manager.
        app.MapPost("/api/repositories/{id}/links/open", (string id, OpenLinkRequest request, CancellationToken cancellationToken) =>
            string.IsNullOrEmpty(request.Path)
                ? Task.FromResult(Results.BadRequest(new { error = "The path of a link is needed." }))
                : WriteEndpoints.Guarded(manager, id, async repository =>
                {
                    var target = TargetToOpen(repository.Location.TopFolder, request.Path);
                    if (options.OpenInEditor is not { } open)
                    {
                        return Results.Json(new { error = "Folders cannot be opened here." }, statusCode: StatusCodes.Status501NotImplemented);
                    }

                    // The separator at the end makes the system take the folder, not a program of the same name beside it.
                    await open(target + Path.DirectorySeparatorChar, cancellationToken);
                    return Results.NoContent();
                }));
    }

    /// <summary>The folder that the link at this path of the working folder points at.</summary>
    /// <exception cref="WriteRefusedException">There is no such link, or its target is not a folder that may be opened.</exception>
    internal static string TargetToOpen(string topFolder, string path)
    {
        var parts = path.Split('/');
        var current = topFolder;
        var good = parts.All(part => part is not ("" or "." or "..") && !part.Contains('\\') && !part.Contains(':'));
        // A link is the first one on its way, so nothing is read behind another link.
        for (var i = 0; good && i < parts.Length - 1; i++)
        {
            current = Path.Combine(current, parts[i]);
            good = !FolderTree.IsLinkFolder(current);
        }

        if (!good || LinkReader.Read(topFolder, path) is not { } link)
        {
            throw new WriteRefusedException("There is no link at this path.");
        }

        if (!link.TargetIsFolder)
        {
            throw new WriteRefusedException(link.Missing ? $"The target {link.Target} does not exist." : "The target is not a folder.");
        }

        // On macOS a folder such as an app bundle would run.
        return EditorOpenPolicy.Current == EditorPlatform.MacOS && EditorOpenPolicy.WouldRunFile(Path.GetFileName(link.Target), EditorPlatform.MacOS)
            ? throw new WriteRefusedException(EditorOpenPolicy.WouldRun)
            : link.Target;
    }

    private static StartPoint? Start(string? kind, string? value) => kind switch
    {
        null or "default" => new(StartKind.Default),
        "commit" when value is { Length: 40 or 64 } && value.All(char.IsAsciiHexDigit) => new(StartKind.Commit, value),
        "branch" when !string.IsNullOrEmpty(value) && value[0] != '-' => new(StartKind.Branch, value),
        "remoteBranch" when !string.IsNullOrEmpty(value) && value[0] != '-' => new(StartKind.RemoteBranch, value),
        _ => null,
    };

    private static IResult BadStart() => Results.BadRequest(new { error = "The start is not well formed." });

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
        catch (ArgumentException e)
        {
            return Results.BadRequest(new { error = e.Message });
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
