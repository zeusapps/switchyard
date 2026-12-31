using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Server.Repositories;

/// <summary>One changed file. Counts are null for a binary or conflicted file; blob IDs are all zeros where a side has none.</summary>
internal sealed record ChangedFileDto(
    string Status,
    string Path,
    string? OldPath,
    string OldMode,
    string NewMode,
    string OldBlob,
    string NewBlob,
    int? Added,
    int? Removed,
    bool IsBinary,
    bool Untracked,
    bool Conflicted);

internal sealed record ChangeListDto(IReadOnlyList<ChangedFileDto> Files, int Added, int Removed, string? CommonAncestor, bool SinceSplitApplied);

/// <summary>
/// One file's diff. <c>kinds</c> has one character per line (space, <c>-</c> or <c>+</c>) and <c>lines</c> the texts, so the
/// interface gets no object for each line. <c>hash</c> is the guard that goes back with chosen lines (<see cref="PatchGuard.Hash"/>), null unless the kind is text and the target is the working tree or the index.
/// </summary>
internal sealed record FileDiffDto(
    string Kind,
    string Status,
    string Path,
    string? OldPath,
    string OldMode,
    string NewMode,
    string Kinds,
    IReadOnlyList<string> Lines,
    bool OldNoFinalNewline,
    bool NewNoFinalNewline,
    long? OldSize,
    long? NewSize,
    string? OldTarget,
    string? NewTarget,
    string? OldEndings,
    string? NewEndings,
    bool Conflicted,
    bool Untracked,
    ImagePreview? OldImage,
    ImagePreview? NewImage,
    string? Hash);

internal sealed record FolderEntryDto(string Name, string Path, string Type);

/// <summary>
/// The changes of a target and one file's diff (decisions 1 to 4 and 10 of the diff change), and the files of the version it shows. The target is given as query fields
/// <c>kind</c>, <c>hash</c>, <c>base</c>, <c>other</c> and <c>sinceSplit</c>. The kind <c>compareWorking</c> takes <c>base</c> and
/// <c>sinceSplit</c>. A refused hash or path is a 400, git's own failure a
/// 500 with its message. Both reads take the request's cancellation token, so an ended request ends the git process.
/// </summary>
internal static class ChangeEndpoints
{
    public static void Map(WebApplication app, RepositoryManager manager)
    {
        app.MapGet("/api/repositories/{id}/changes", (
            string id,
            string? kind,
            string? hash,
            [FromQuery(Name = "base")] string? baseHash,
            string? other,
            bool? sinceSplit,
            CancellationToken cancellationToken) =>
            WithTarget(manager, id, kind, hash, baseHash, other, sinceSplit, async (repository, target) =>
                Results.Ok(ToDto(await repository.ReadChangesAsync(target, cancellationToken)))));

        app.MapGet("/api/repositories/{id}/changes/diff", (
            string id,
            string? kind,
            string? hash,
            [FromQuery(Name = "base")] string? baseHash,
            string? other,
            bool? sinceSplit,
            string? path,
            string? oldPath,
            bool? ignoreWhitespace,
            bool? force,
            CancellationToken cancellationToken) =>
            path is null
                ? Task.FromResult(Results.BadRequest(new { error = "A path is needed." }))
                : WithTarget(manager, id, kind, hash, baseHash, other, sinceSplit, async (repository, target) =>
                    Results.Ok(ToDto(await repository.ReadFileDiffAsync(target, path, oldPath, ignoreWhitespace ?? false, force ?? false, cancellationToken), Writable(target)))));

        app.MapGet("/api/repositories/{id}/files", (
            string id,
            string? kind,
            string? hash,
            [FromQuery(Name = "base")] string? baseHash,
            string? other,
            bool? sinceSplit,
            string? folder,
            CancellationToken cancellationToken) =>
            WithTarget(manager, id, kind, hash, baseHash, other, sinceSplit, async (repository, target) =>
                Results.Ok(ToDto(await repository.ListFolderAsync(target, folder, cancellationToken)))));

        // The files behind a link of the working folder. The request names the link and a path below it, never a target.
        app.MapGet("/api/repositories/{id}/links/files", (string id, string? link, string? folder, CancellationToken cancellationToken) =>
            BehindLink(manager, id, link, async (repository, name) =>
                Results.Ok(ToDto(await repository.ListBehindLinkAsync(name, folder, cancellationToken)))));

        app.MapGet("/api/repositories/{id}/links/files/content", (string id, string? link, string? path, bool? force, CancellationToken cancellationToken) =>
            BehindLink(manager, id, link, async (repository, name) =>
                Results.Ok(ToDto(await repository.ReadBehindLinkAsync(name, path, force ?? false, cancellationToken), withHash: false))));

        app.MapGet("/api/repositories/{id}/files/content", (
            string id,
            string? kind,
            string? hash,
            [FromQuery(Name = "base")] string? baseHash,
            string? other,
            bool? sinceSplit,
            string? path,
            bool? force,
            CancellationToken cancellationToken) =>
            path is null
                ? Task.FromResult(Results.BadRequest(new { error = "A path is needed." }))
                : WithTarget(manager, id, kind, hash, baseHash, other, sinceSplit, async (repository, target) =>
                {
                    try
                    {
                        return Results.Ok(ToDto(await repository.ReadVersionFileAsync(target, path, force ?? false, cancellationToken), Writable(target)));
                    }
                    catch (VersionFileNotFoundException e)
                    {
                        return Results.Json(new { error = e.Message }, statusCode: StatusCodes.Status404NotFound);
                    }
                }));
    }

    private static Task<IResult> BehindLink(RepositoryManager manager, string id, string? link, Func<OpenRepository, string, Task<IResult>> read) =>
        string.IsNullOrEmpty(link)
            ? Task.FromResult(Results.BadRequest(new { error = "A link is needed." }))
            : RepositoryEndpoints.WithTab(manager, id, async tab =>
            {
                try
                {
                    return await read(tab.Repository!, link);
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

    private static bool Writable(ChangeTarget target) => target.Kind is ChangeTargetKind.Unstaged or ChangeTargetKind.Staged;

    private static IEnumerable<FolderEntryDto> ToDto(IReadOnlyList<FolderEntry> entries) => entries.Select(entry => new FolderEntryDto(entry.Name, entry.Path, entry.Type switch
    {
        FolderEntryType.Folder => "folder",
        FolderEntryType.SymbolicLink => "symbolicLink",
        FolderEntryType.Submodule => "submodule",
        _ => "file",
    }));

    private static Task<IResult> WithTarget(
        RepositoryManager manager,
        string id,
        string? kind,
        string? hash,
        string? baseHash,
        string? other,
        bool? sinceSplit,
        Func<OpenRepository, ChangeTarget, Task<IResult>> read)
    {
        var target = kind switch
        {
            "commit" => new ChangeTarget(ChangeTargetKind.Commit, Hash: hash),
            "stash" => new ChangeTarget(ChangeTargetKind.Stash, Hash: hash),
            "unstaged" => ChangeTarget.Unstaged,
            "staged" => ChangeTarget.Staged,
            "compare" => new ChangeTarget(ChangeTargetKind.Compare, Base: baseHash, Other: other, SinceSplit: sinceSplit ?? false),
            "compareWorking" => new ChangeTarget(ChangeTargetKind.CompareWorking, Base: baseHash, SinceSplit: sinceSplit ?? false),
            _ => null,
        };

        return target is null
            ? Task.FromResult(Results.BadRequest(new { error = "The kind must be commit, stash, unstaged, staged, compare or compareWorking." }))
            : RepositoryEndpoints.WithTab(manager, id, async tab =>
            {
                try
                {
                    return await read(tab.Repository!, target);
                }
                catch (ArgumentException e)
                {
                    return Results.BadRequest(new { error = e.Message });
                }
            });
    }

    private static ChangeListDto ToDto(ChangeList list) => new(
        [.. list.Files.Select(file => new ChangedFileDto(
            ChangeName(file.Status),
            file.Path,
            file.OldPath,
            file.OldMode,
            file.NewMode,
            file.OldBlob,
            file.NewBlob,
            file.Added,
            file.Removed,
            file.IsBinary,
            file.Untracked,
            file.Conflicted))],
        list.Added,
        list.Removed,
        list.CommonAncestor,
        list.SinceSplitApplied);

    /// <summary>The patch hash is the guard for line writes, so only working tree diffs carry it.</summary>
    internal static FileDiffDto ToDto(FileDiff diff, bool withHash) => new(
        diff.Kind switch
        {
            FileDiffKind.Text => "text",
            FileDiffKind.Binary => "binary",
            FileDiffKind.ModeOnly => "modeOnly",
            FileDiffKind.SymbolicLink => "symbolicLink",
            FileDiffKind.Submodule => "submodule",
            FileDiffKind.LineEndingsOnly => "lineEndingsOnly",
            FileDiffKind.EmptyAdded => "emptyAdded",
            FileDiffKind.EmptyDeleted => "emptyDeleted",
            FileDiffKind.WhitespaceOnly => "whitespaceOnly",
            FileDiffKind.TooLarge => "tooLarge",
            FileDiffKind.StatusOnly => "statusOnly",
            _ => "unchanged",
        },
        ChangeName(diff.Status),
        diff.Path,
        diff.OldPath,
        diff.OldMode,
        diff.NewMode,
        diff.Kinds,
        diff.Lines,
        diff.OldNoFinalNewline,
        diff.NewNoFinalNewline,
        diff.OldSize,
        diff.NewSize,
        diff.OldTarget,
        diff.NewTarget,
        diff.OldEndings,
        diff.NewEndings,
        diff.Conflicted,
        diff.Untracked,
        diff.OldImage,
        diff.NewImage,
        withHash ? PatchGuard.Hash(diff) : null);

    private static string ChangeName(ChangeKind kind) => kind switch
    {
        ChangeKind.Added => "added",
        ChangeKind.Modified => "modified",
        ChangeKind.Deleted => "deleted",
        ChangeKind.Renamed => "renamed",
        ChangeKind.Copied => "copied",
        ChangeKind.Unchanged => "unchanged",
        _ => "typeChanged",
    };
}
