using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Server.Repositories;

/// <summary><c>Setting</c> is the stored place of the repository, or null; <c>Folder</c> is null when the checkout has no OpenSpec folder.</summary>
internal sealed record OpenSpecDto(string? Setting, OpenSpecFolderDto? Folder);

/// <summary><c>Path</c> is the folder's place from the top of the checkout; <c>Linked</c> when it is a link.</summary>
internal sealed record OpenSpecFolderDto(string Path, bool Linked, IReadOnlyList<OpenSpecChangeDto> Changes, string? WorktreeChange, int Specs, int Archived);

internal sealed record OpenSpecChangeDto(string Name, string Path, int Done, int Total, string? NextHeading, string? Stage, string? Waiting, DateTimeOffset? Edited);

internal sealed record OpenSpecEntryDto(string Name, string Path, string Type, string? Target);

internal sealed record OpenSpecPlaceRequest(string? Place);

internal sealed record OpenSpecPlaceDto(string? Place);

/// <summary>
/// The OpenSpec folder of a tab's checkout: three reads and the setting of its place. A request names a path below the folder. A
/// refused path or place is a 400, what is not there a 404. The setting is kept in the preferences, never in the repository.
/// </summary>
internal static class OpenSpecEndpoints
{
    public static void Map(WebApplication app, RepositoryManager manager, PreferencesStore preferences)
    {
        app.MapGet("/api/repositories/{id}/openspec", (string id, CancellationToken cancellationToken) =>
            Read(manager, id, async (tab, repository) =>
            {
                // Before the read, so that nothing that changes after it is missed.
                tab.FollowOpenSpec();
                var setting = OpenSpecPlace.Setting(preferences.Current, repository.Location);
                var overview = await repository.ReadOpenSpecAsync(setting, cancellationToken);
                return Results.Ok(new OpenSpecDto(setting, overview is null ? null : ToDto(overview)));
            }));

        app.MapGet("/api/repositories/{id}/openspec/files", (string id, string? folder, CancellationToken cancellationToken) =>
            Read(manager, id, async (_, repository) =>
            {
                var place = OpenSpecPlace.Setting(preferences.Current, repository.Location);
                return Results.Ok((await repository.ListOpenSpecAsync(place, folder, cancellationToken)).Select(ToDto));
            }));

        app.MapGet("/api/repositories/{id}/openspec/files/content", (string id, string? path, bool? force, CancellationToken cancellationToken) =>
            string.IsNullOrEmpty(path)
                ? Task.FromResult(Results.BadRequest(new { error = "A path is needed." }))
                : Read(manager, id, async (_, repository) =>
                {
                    var place = OpenSpecPlace.Setting(preferences.Current, repository.Location);
                    return Results.Ok(ChangeEndpoints.ToDto(await repository.ReadOpenSpecFileAsync(place, path, force ?? false, cancellationToken), withHash: false));
                }));

        // An empty or null place clears the setting.
        app.MapPut("/api/repositories/{id}/openspec/place", (string id, OpenSpecPlaceRequest request) =>
        {
            var (place, problem) = OpenSpecPlace.Parse(request.Place);
            return problem is not null
                ? Task.FromResult(Results.BadRequest(new { error = problem }))
                : Read(manager, id, (_, repository) =>
                {
                    preferences.Update(current => OpenSpecPlace.With(current, repository.Location, place));
                    return Task.FromResult(Results.Ok(new OpenSpecPlaceDto(place)));
                });
        });
    }

    private static Task<IResult> Read(RepositoryManager manager, string id, Func<RepositoryTab, OpenRepository, Task<IResult>> read) =>
        RepositoryEndpoints.WithTab(manager, id, async tab =>
        {
            try
            {
                return await read(tab, tab.Repository!);
            }
            catch (ArgumentException e)
            {
                return Results.BadRequest(new { error = e.Message });
            }
            catch (VersionFileNotFoundException e)
            {
                return Results.Json(new { error = e.Message }, statusCode: StatusCodes.Status404NotFound);
            }
        });

    private static OpenSpecFolderDto ToDto(OpenSpecOverview overview) => new(
        overview.Place,
        overview.Linked,
        [.. overview.Changes.Select(change => new OpenSpecChangeDto(
            change.Name,
            change.Path,
            change.Tasks.Done,
            change.Tasks.Total,
            change.Tasks.NextHeading,
            change.Status?.Stage,
            change.Status?.Waiting,
            change.Edited))],
        overview.WorktreeChange,
        overview.Specs,
        overview.Archived);

    private static OpenSpecEntryDto ToDto(OpenSpecEntry entry) => new(
        entry.Name,
        entry.Path,
        entry.Type switch
        {
            FolderEntryType.Folder => "folder",
            FolderEntryType.SymbolicLink => "symbolicLink",
            _ => "file",
        },
        entry.Target);
}
