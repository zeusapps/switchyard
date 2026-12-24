using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Server.Repositories;

/// <summary>A worktree that holds a branch: its folder, its name, and the tab that shows it (null when none is open).</summary>
internal sealed record WorktreeRefDto(string Path, string Name, string? TabId);

/// <summary>One action of the drop menu. <c>branch</c> is the local branch that changes (checked out first unless <c>checkedOutHere</c>). <c>worktree</c> is set when another worktree holds it; the action does not run then.</summary>
internal sealed record IntegrationChoiceDto(bool Available, string? Branch, bool CheckedOutHere, WorktreeRefDto? Worktree);

internal sealed record IntegrationDto(
    string Source,
    string SourceHash,
    bool SourceIsRemote,
    string Target,
    string TargetHash,
    bool TargetIsRemote,
    bool Contained,
    bool CanFastForward,
    IntegrationChoiceDto FastForward,
    IntegrationChoiceDto Merge,
    IntegrationChoiceDto Rebase,
    int PushedCommits,
    int SourceCommits,
    int TargetCommits,
    int SourceMerges,
    int KeptCommits,
    bool ForcePush);

/// <summary><c>action</c> is <c>fastForward</c>, <c>merge</c> or <c>rebase</c>; both hashes are the ones the interface showed.</summary>
internal sealed record IntegrateRequest(string? Action, string? Source, string? SourceHash, string? Target, string? TargetHash);

/// <summary><c>state</c> is <c>done</c> or <c>conflicts</c>; <c>conflicted</c> is the number of conflicted files.</summary>
internal sealed record IntegrationResultDto(string State, int Conflicted);

/// <summary><c>kind</c> is <c>merge</c>, <c>rebase</c> or null when nothing is in progress. See <see cref="OperationState"/> for the other fields.</summary>
internal sealed record OperationDto(string? Kind, string? Source, string? Target, string? Hash, int? Step, int? Total, int Conflicted);

internal sealed record ResolveRequest(string? Path, bool? Force);

internal sealed record OpenFileRequest(string? Path);

/// <summary>
/// Step 10's endpoints. Reads are GET. Writes are POST with a JSON body, run in the repository's write queue, and answer as step 6's do:
/// 400 for a request that is not well formed, 409 with git's or the app's message for a refusal. A merge or rebase that stops on
/// conflicts is not a failure: it answers 200 with <c>state: "conflicts"</c>. A conflict-marker refusal of <c>resolve</c> is a 409 with <c>markers: true</c>.
/// </summary>
internal static class IntegrationEndpoints
{
    public static void Map(WebApplication app, RepositoryManager manager, LocalServerOptions options)
    {
        app.MapGet("/api/repositories/{id}/integration", (string id, string? source, string? target, CancellationToken cancellationToken) =>
            string.IsNullOrEmpty(source) || string.IsNullOrEmpty(target)
                ? Task.FromResult(Results.BadRequest(new { error = "A source and a target are needed." }))
                : WriteEndpoints.Guarded(manager, id, async repository =>
                {
                    var read = await repository.ReadIntegrationAsync(source, target, cancellationToken);
                    var tabs = manager.Tabs;
                    IntegrationChoiceDto Choice(IntegrationChoice choice)
                    {
                        WorktreeRefDto? worktree = null;
                        if (choice.WorktreePath is { } path)
                        {
                            var trimmed = path.TrimEnd(System.IO.Path.DirectorySeparatorChar, System.IO.Path.AltDirectorySeparatorChar);
                            worktree = new WorktreeRefDto(path, System.IO.Path.GetFileName(trimmed), tabs.FirstOrDefault(tab => RepositoryPath.AreSame(tab.Path, path))?.Id);
                        }

                        return new IntegrationChoiceDto(choice.Available, choice.Branch, choice.CheckedOutHere, worktree);
                    }

                    return Results.Ok(new IntegrationDto(
                        read.Source, read.SourceHash, read.SourceIsRemote, read.Target, read.TargetHash, read.TargetIsRemote,
                        read.Contained, read.CanFastForward, Choice(read.FastForward), Choice(read.Merge), Choice(read.Rebase), read.PushedCommits, read.SourceCommits, read.TargetCommits, read.SourceMerges, read.KeptCommits, read.ForcePush));
                }));

        app.MapPost("/api/repositories/{id}/integrate", (string id, IntegrateRequest request, CancellationToken cancellationToken) =>
            ParseAction(request.Action) is not { } kind || string.IsNullOrEmpty(request.Source) || string.IsNullOrEmpty(request.Target)
                ? Task.FromResult(Results.BadRequest(new { error = "An action, a source and a target are needed." }))
                : WriteEndpoints.Guarded(manager, id, async repository =>
                    Result(await repository.IntegrateAsync(new IntegrationRequest(kind, request.Source, request.SourceHash, request.Target, request.TargetHash), cancellationToken))));

        app.MapGet("/api/repositories/{id}/operation", (string id, CancellationToken cancellationToken) =>
            WriteEndpoints.Guarded(manager, id, async repository =>
            {
                var state = await repository.ReadOperationAsync(cancellationToken);
                return Results.Ok(state is null
                    ? new OperationDto(null, null, null, null, null, null, 0)
                    : new OperationDto(state.Kind, state.Source, state.Target, state.Hash, state.Step, state.Total, state.Conflicted));
            }));

        app.MapPost("/api/repositories/{id}/operation/continue", (string id, CancellationToken cancellationToken) =>
            WriteEndpoints.Guarded(manager, id, async repository => Result(await repository.ContinueOperationAsync(cancellationToken))));

        app.MapPost("/api/repositories/{id}/operation/abort", (string id, CancellationToken cancellationToken) =>
            WriteEndpoints.Guarded(manager, id, async repository =>
            {
                await repository.AbortOperationAsync(cancellationToken);
                return Results.NoContent();
            }));

        app.MapPost("/api/repositories/{id}/operation/resolve", (string id, ResolveRequest request, CancellationToken cancellationToken) =>
            string.IsNullOrEmpty(request.Path)
                ? Task.FromResult(Results.BadRequest(new { error = "A path is needed." }))
                : WriteEndpoints.Guarded(manager, id, async repository =>
                {
                    await repository.MarkResolvedAsync(request.Path, request.Force ?? false, cancellationToken);
                    return Results.NoContent();
                }));

        app.MapPost("/api/repositories/{id}/open-in-editor", (string id, OpenFileRequest request, CancellationToken cancellationToken) =>
            WriteEndpoints.Guarded(manager, id, async repository =>
            {
                var file = EditorOpenPolicy.Check(repository.Location.TopFolder, request.Path, EditorOpenPolicy.Current, await repository.ReadConflictedAsync(cancellationToken));
                if (options.OpenInEditor is not { } open)
                {
                    throw new WriteRefusedException("Opening a file is not available here.");
                }

                try
                {
                    await open(file, cancellationToken);
                }
                catch (Exception e) when (e is System.ComponentModel.Win32Exception or IOException or InvalidOperationException)
                {
                    throw new WriteRefusedException("The file could not be opened: " + e.Message);
                }

                return Results.NoContent();
            }));
    }

    private static IntegrationKind? ParseAction(string? action) => action switch
    {
        "fastForward" => IntegrationKind.FastForward,
        "merge" => IntegrationKind.Merge,
        "rebase" => IntegrationKind.Rebase,
        _ => null,
    };

    private static IResult Result(IntegrationResult result) =>
        Results.Ok(new IntegrationResultDto(result.Conflicts ? "conflicts" : "done", result.Conflicted));
}
