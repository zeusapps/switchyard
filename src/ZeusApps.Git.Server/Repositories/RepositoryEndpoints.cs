using System.Runtime.CompilerServices;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Server.Repositories;

internal sealed record OpenRequest(string? Path);

internal sealed record OrderRequest(string[]? Ids);

internal sealed record CloseTabsRequest(string[]? Ids);

internal sealed record GroupColorRequest(int? Color);

/// <summary><c>Scope</c> is <c>tab</c> or <c>project</c>; a null or empty <c>Name</c> brings the ordinary name back.</summary>
internal sealed record NameRequest(string? Scope, string? Name);

/// <summary>How many worktrees of the repository have no tab and can have one.</summary>
internal sealed record UnopenedWorktreesResponse(int Count);

internal sealed record OpenResponse(string Outcome, string? Id, string? Refusal, string? Message);

/// <summary>A branch or tag label. A local label has Upstream when its upstream branch is at the same commit; that remote label is then left out. OtherUpstream is the upstream's name when it is a branch of another name than the local one (a push would go there).</summary>
internal sealed record LabelDto(string Kind, string Name, bool IsHead, string? Upstream = null, string? OtherUpstream = null);

internal sealed record RowDto(
    string Kind,
    string Hash,
    string AuthorName,
    string AuthorEmail,
    DateTimeOffset AuthorTime,
    string Subject,
    string BodyPreview,
    string? StashName,
    bool IsDetachedHead,
    IReadOnlyList<LabelDto> Labels);

/// <summary>The lines of a row are packed ints, see <see cref="LayoutLine"/>: from, to, color and dashed in one number each.</summary>
internal sealed record LayoutDto(int Column, int Color, bool MissingParent, int[] Lines);

internal sealed record HeadDto(string? Hash, string? Branch);

internal sealed record GraphPageDto(
    long Version,
    int RowCount,
    int ColumnCount,
    int? HeadRow,
    int? HeadColumn,
    HeadDto Head,
    int Start,
    IReadOnlyList<RowDto> Rows,
    IReadOnlyList<LayoutDto> Layout,
    int[]? LinesAbove);

internal sealed record LookupDto(long Version, int? Row);

internal sealed record SearchDto(long Version, int Count, IReadOnlyList<int> Rows);

internal sealed record SignatureDto(string Name, string Email, DateTimeOffset Time);

internal sealed record SummaryDto(string Kind, string Hash, IReadOnlyList<string> Parents, SignatureDto Author, SignatureDto Committer, string Message, string? StashName);

internal sealed record LocalBranchDto(string Name, string TargetHash, bool IsHead, string? Upstream, int Ahead, int Behind, bool UpstreamGone, string? OtherUpstream = null, string? OtherUpstreamRemote = null);

internal sealed record RemoteBranchDto(string Name, string FullName, string TargetHash);

internal sealed record RemoteDto(string Name, IReadOnlyList<RemoteBranchDto> Branches);

internal sealed record TagDto(string Name, string TargetHash);

internal sealed record StashDto(string Name, string Hash, string? BaseHash, DateTimeOffset Time, string Message);

/// <summary><c>Finished</c> is <c>merged</c>, <c>upstreamGone</c> or <c>folderGone</c> when the worktree looks finished, else null.</summary>
internal sealed record WorktreeDto(string Path, string Name, string? Head, string? Branch, bool Missing, bool IsCurrent, string? TabId, string? Finished);

/// <summary>A ref that git cannot read, left out of the history and the sidebar. <c>Kind</c> is local, remote, remoteHead or tag; <c>CanRepair</c> is true only for a remote HEAD.</summary>
internal sealed record BrokenReferenceDto(string Name, string Kind, string? Remote, bool CanRepair);

internal sealed record SidebarDto(
    long Version,
    HeadDto Head,
    IReadOnlyList<LocalBranchDto> Local,
    IReadOnlyList<RemoteDto> Remotes,
    IReadOnlyList<TagDto> Tags,
    IReadOnlyList<StashDto> Stashes,
    IReadOnlyList<WorktreeDto> Worktrees,
    IReadOnlyList<BrokenReferenceDto> BrokenReferences);

/// <summary><c>conflicted</c> counts the files with unresolved conflicts; they are also counted in <c>modified</c>.</summary>
internal sealed record StatusDto(int Modified, int Added, int Deleted, bool HasChanges, int Conflicted);

internal sealed record SidebarStateRequest(string[]? CollapsedSections, string[]? CollapsedFolders);

internal sealed record CheckDto(IReadOnlyList<string> Parts);

internal sealed record RepairRequest(string? Name);

/// <summary>The number of changed files of one worktree, by the path that the sidebar shows. Null when it cannot be known.</summary>
internal sealed record WorktreeChangesDto(string Path, int? ChangedFiles);

internal sealed record WorktreeChangesResponse(IReadOnlyList<WorktreeChangesDto> Worktrees);

/// <summary>
/// The repository endpoints. Every one needs the session cookie, because only the connect exchange and the interface files are
/// marked public. Reads take the request's cancellation token, so a request that ends stops its git process.
/// </summary>
internal static class RepositoryEndpoints
{
    public const int DefaultPageSize = 200;
    public const int MaximumPageSize = 500;
    public const int MaximumStateEntries = 1000;

    private static readonly ConditionalWeakTable<RepositorySnapshot, Dictionary<string, List<LabelDto>>> LabelCache = new();

    public static void Map(WebApplication app, RepositoryManager manager, RemovalManager removals, LocalServerOptions options)
    {
        app.MapGet("/api/repositories", () => manager.List());

        app.MapPost("/api/repositories", async (OpenRequest request, CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(request.Path) || !Path.IsPathFullyQualified(request.Path))
            {
                return Results.BadRequest(new { error = "An absolute folder path is needed." });
            }

            return Results.Ok(ToResponse(await manager.OpenAsync(request.Path, cancellationToken)));
        });

        // 501: this run has no window, so there is no dialog. Browser tests open repositories by path.
        app.MapPost("/api/repositories/dialog", async (CancellationToken cancellationToken) =>
            manager.DialogAvailable
                ? Results.Ok(ToResponse(await manager.OpenFromDialogAsync(cancellationToken)))
                : Results.Json(new { error = "The folder dialog is not available." }, statusCode: StatusCodes.Status501NotImplemented));

        app.MapPut("/api/repositories/order", async (OrderRequest request) =>
            request.Ids is not null && await manager.ReorderAsync(request.Ids)
                ? Results.Ok(manager.List())
                : Results.BadRequest(new { error = "The IDs must be exactly the open tabs." }));

        app.MapPost("/api/repositories/{id}/activate", async (string id) =>
            await manager.ActivateAsync(id) ? Results.Ok(manager.List()) : Results.NotFound());

        app.MapDelete("/api/repositories/{id}", async (string id) =>
            await manager.CloseAsync(id) ? Results.Ok(manager.List()) : Results.NotFound());

        // Several tabs as one change. It closes tabs only: no worktree and no file is touched.
        app.MapPost("/api/repositories/close", async (CloseTabsRequest request) =>
        {
            if (request.Ids is null)
            {
                return Results.BadRequest(new { error = "A list of tab IDs is needed." });
            }

            await manager.CloseAsync(request.Ids);
            return Results.Ok(manager.List());
        });

        // A null color removes the repository's color.
        app.MapPut("/api/repositories/{id}/group-color", async (string id, GroupColorRequest request) =>
        {
            if (request.Color is < 0 or >= Preferences.GroupColorCount)
            {
                return Results.BadRequest(new { error = "A color from 0 to 7, or null for no color, is needed." });
            }

            return await manager.SetGroupColorAsync(id, request.Color) switch
            {
                SetColorOutcome.Changed => Results.Ok(manager.List()),
                SetColorOutcome.GroupNeedsColor => Results.Conflict(new { error = "A group of tabs always has a color." }),
                _ => Results.NotFound(),
            };
        });

        app.MapPut("/api/repositories/{id}/name", async (string id, NameRequest request) =>
        {
            NameScope? scope = request.Scope switch { "tab" => NameScope.Tab, "project" => NameScope.Project, _ => null };
            if (scope is null)
            {
                return Results.BadRequest(new { error = "The scope is tab or project." });
            }

            var name = request.Name?.Trim() is { Length: > 0 } trimmed ? trimmed : null;
            if (name is not null && !GivenNames.IsValid(name))
            {
                return Results.BadRequest(new { error = $"A name has at most {GivenNames.MaximumLength} characters and no control characters." });
            }

            try
            {
                return await manager.SetNameAsync(id, scope.Value, name) switch
                {
                    SetNameOutcome.Changed => Results.Ok(manager.List()),
                    SetNameOutcome.UnknownRepository => Results.Conflict(new { error = "The repository of this tab is not known." }),
                    _ => Results.NotFound(),
                };
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                return Results.Json(new { error = "The name could not be saved." }, statusCode: StatusCodes.Status500InternalServerError);
            }
        });

        // For a group's menu. The tab names the repository and need not be ready itself.
        app.MapGet("/api/repositories/{id}/worktrees/unopened", async (string id, CancellationToken cancellationToken) =>
            manager.Find(id) is { } tab
                ? await Guarded(manager, id, async () => Results.Ok(new UnopenedWorktreesResponse((await manager.ReadUnopenedWorktreesAsync(tab, cancellationToken)).Count)))
                : Results.NotFound());

        app.MapPost("/api/repositories/{id}/worktrees/open", async (string id, CancellationToken cancellationToken) =>
            manager.Find(id) is { } tab
                ? await Guarded(manager, id, async () =>
                {
                    await manager.OpenWorktreesAsync(tab, cancellationToken);
                    return Results.Ok(manager.List());
                })
                : Results.NotFound());

        // For the window coming back to the foreground. A tab that is missing or in error is tried again.
        app.MapPost("/api/repositories/{id}/check", async (string id, CancellationToken cancellationToken) =>
            await manager.CheckNowAsync(id, cancellationToken) is { } parts ? Results.Ok(new CheckDto(parts)) : Results.NotFound());

        // For a removed worktree's tab: opens the main worktree and closes this tab. 409 for a tab whose worktree is there.
        app.MapPost("/api/repositories/{id}/open-main", async (string id, CancellationToken cancellationToken) =>
        {
            try
            {
                return await manager.OpenMainAsync(id, cancellationToken) is { } outcome ? Results.Ok(ToResponse(outcome)) : Results.NotFound();
            }
            catch (WriteRefusedException e)
            {
                return Results.Json(new { error = e.Message }, statusCode: StatusCodes.Status409Conflict);
            }
        });

        app.MapGet("/api/repositories/{id}/worktrees/changes", (string id, CancellationToken cancellationToken) =>
            WithTab(manager, id, async tab => Results.Ok(new WorktreeChangesResponse(await manager.ReadWorktreeChangesAsync(tab, cancellationToken)))));

        app.MapGet("/api/repositories/{id}/graph", (string id, int? start, int? count, long? version, CancellationToken cancellationToken) =>
            WithSnapshot(manager, id, version, cancellationToken, (tab, snapshot) => Results.Ok(Page(snapshot, start ?? 0, count ?? DefaultPageSize)), start is < 0 || count is < 0));

        app.MapGet("/api/repositories/{id}/graph/lookup", (string id, string? hash, long? version, CancellationToken cancellationToken) =>
            WithSnapshot(manager, id, version, cancellationToken, (_, snapshot) => Results.Ok(new LookupDto(snapshot.Version, hash is null ? null : snapshot.IndexOf(hash)))));

        app.MapGet("/api/repositories/{id}/search", (string id, string? q, CancellationToken cancellationToken) =>
            WithTab(manager, id, async tab =>
            {
                await tab.GetSnapshotAsync(cancellationToken);
                var result = await tab.Repository!.SearchAsync(q ?? string.Empty, cancellationToken);
                return Results.Ok(new SearchDto(result.SnapshotVersion, result.Count, result.Rows));
            }));

        app.MapGet("/api/repositories/{id}/commits/{hash}", (string id, string hash, CancellationToken cancellationToken) =>
            WithTab(manager, id, async tab =>
            {
                var snapshot = await tab.GetSnapshotAsync(cancellationToken);
                CommitSummary summary;
                try
                {
                    summary = await tab.Repository!.ReadSummaryAsync(hash, cancellationToken);
                }
                catch (ArgumentException)
                {
                    return Results.BadRequest(new { error = "A full commit hash is needed." });
                }

                // A stash has hidden parents for the index and untracked files. Its row has only the commit it was made on.
                var row = snapshot.IndexOf(summary.Hash) is { } index ? snapshot.Rows[index] : null;
                var stash = row is { Kind: RowKind.Stash };
                return Results.Ok(new SummaryDto(
                    stash ? "stash" : "commit",
                    summary.Hash,
                    stash ? row!.Parents : summary.Parents,
                    ToDto(summary.Author),
                    ToDto(summary.Committer),
                    summary.Message,
                    row?.StashName));
            }));

        app.MapGet("/api/repositories/{id}/references", (string id, CancellationToken cancellationToken) =>
            WithTab(manager, id, async tab =>
            {
                var snapshot = await tab.GetSnapshotAsync(cancellationToken);
                var worktrees = await tab.Repository!.ReadWorktreesAsync(cancellationToken);
                var finished = await removals.ReadMarksAsync(tab, worktrees, snapshot.References, cancellationToken);
                return Results.Ok(Sidebar(snapshot, worktrees, manager.Tabs, finished));
            }));

        // The one repair: a broken refs/remotes/<remote>/HEAD. 400 for any other ref and for one that is not broken, with nothing changed.
        app.MapPost("/api/repositories/{id}/references/repair", async (string id, HttpRequest http, CancellationToken cancellationToken) =>
        {
            // Read by hand so that a missing or malformed body is an answer with a message, not the framework's empty 400.
            string? name = null;
            try
            {
                name = (await http.ReadFromJsonAsync<RepairRequest>(cancellationToken))?.Name;
            }
            catch (Exception e) when (e is System.Text.Json.JsonException or InvalidOperationException)
            {
                // No usable body: the name stays null.
            }

            return string.IsNullOrEmpty(name)
                ? Results.BadRequest(new { error = "A ref name is needed." })
                : await WriteEndpoints.Guarded(manager, id, async repository =>
                {
                    await repository.RepairRemoteHeadAsync(name, cancellationToken);
                    return Results.NoContent();
                });
        });

        app.MapGet("/api/repositories/{id}/status", (string id, CancellationToken cancellationToken) =>
            WithTab(manager, id, async tab =>
            {
                var status = await tab.Repository!.ReadStatusAsync(cancellationToken);
                return Results.Ok(new StatusDto(status.Modified, status.Added, status.Deleted, status.HasChanges, status.Conflicted));
            }));

        app.MapGet("/api/repositories/{id}/sidebar-state", (string id) =>
            manager.Find(id) is { } tab ? Results.Ok(manager.GetSidebarState(tab)) : Results.NotFound());

        app.MapPut("/api/repositories/{id}/sidebar-state", (string id, SidebarStateRequest request) =>
        {
            if (manager.Find(id) is not { } tab)
            {
                return Results.NotFound();
            }

            if (request.CollapsedSections is null || request.CollapsedFolders is null
                || request.CollapsedSections.Length > MaximumStateEntries || request.CollapsedFolders.Length > MaximumStateEntries)
            {
                return Results.BadRequest(new { error = "Both lists are needed, with at most " + MaximumStateEntries + " entries each." });
            }

            var state = new SidebarState(request.CollapsedSections, request.CollapsedFolders);
            manager.SetSidebarState(tab, state);
            return Results.Ok(state);
        });

        ChangeEndpoints.Map(app, manager);
        OpenSpecEndpoints.Map(app, manager, options.Preferences);
        WriteEndpoints.Map(app, manager);
    }

    private static OpenResponse ToResponse(OpenOutcome outcome) => new(
        outcome.Kind switch
        {
            OpenOutcomeKind.Opened => "opened",
            OpenOutcomeKind.AlreadyOpen => "alreadyOpen",
            OpenOutcomeKind.Cancelled => "cancelled",
            _ => "refused",
        },
        outcome.Id,
        outcome.Refusal switch
        {
            OpenRefusal.FolderMissing => "folderMissing",
            OpenRefusal.NotARepository => "notARepository",
            OpenRefusal.BareOrGitFolder => "bareOrGitFolder",
            OpenRefusal.GitFailed => "gitFailed",
            _ => null,
        },
        outcome.Message);

    /// <summary>Runs a read for a tab, and answers 404 for an unknown ID and 409 for a tab that is not ready.</summary>
    internal static async Task<IResult> WithTab(RepositoryManager manager, string id, Func<RepositoryTab, Task<IResult>> read)
    {
        if (manager.Find(id) is not { } tab)
        {
            return Results.NotFound();
        }

        // Before any git call: in what is left of a removed worktree git would work on a repository above the folder.
        await tab.EndIfRemovedAsync();
        if (tab.IsBeingRemoved)
        {
            return Results.Json(new { error = "The worktree is being removed.", state = "removing" }, statusCode: StatusCodes.Status409Conflict);
        }

        if (tab.State != TabState.Ready)
        {
            return Results.Json(new { error = tab.Message, state = tab.State.ToString().ToLowerInvariant() }, statusCode: StatusCodes.Status409Conflict);
        }

        return await Guarded(manager, id, () => read(tab));
    }

    /// <summary>Answers 500 with git's message when the read fails.</summary>
    private static async Task<IResult> Guarded(RepositoryManager manager, string id, Func<Task<IResult>> read)
    {
        try
        {
            return await read();
        }
        catch (GitException e)
        {
            GitFailureLog.Read(manager.Log, id, e);
            return Results.Json(new { error = e.Message }, statusCode: StatusCodes.Status500InternalServerError);
        }
        catch (Exception e) when (e is System.ComponentModel.Win32Exception or IOException or UnauthorizedAccessException)
        {
            // Git could not be started, or its files could not be reached.
            GitFailureLog.Unreachable(manager.Log, id, e);
            return Results.Json(new { error = e.Message }, statusCode: StatusCodes.Status500InternalServerError);
        }
    }

    /// <summary>
    /// Reads against the current snapshot. When the request names a snapshot version that is no longer current, the answer is
    /// 409 with <c>code: "staleSnapshot"</c>, the current version and the row count, so the interface drops its cached pages.
    /// </summary>
    private static Task<IResult> WithSnapshot(RepositoryManager manager, string id, long? version, CancellationToken cancellationToken, Func<RepositoryTab, RepositorySnapshot, IResult> read, bool badRequest = false) =>
        WithTab(manager, id, async tab =>
        {
            if (badRequest)
            {
                return Results.BadRequest(new { error = "Start and count must not be negative." });
            }

            var snapshot = await tab.GetSnapshotAsync(cancellationToken);
            return version is { } requested && requested != snapshot.Version
                ? Results.Json(new { code = "staleSnapshot", error = "The history changed.", currentVersion = snapshot.Version, rowCount = snapshot.RowCount }, statusCode: StatusCodes.Status409Conflict)
                : read(tab, snapshot);
        });

    private static GraphPageDto Page(RepositorySnapshot snapshot, int start, int count)
    {
        count = Math.Min(count, MaximumPageSize);
        var (rows, layout) = snapshot.GetPage(start, count);
        var labels = Labels(snapshot);
        var head = snapshot.References.Head;
        var from = Math.Min(start, snapshot.RowCount);
        return new GraphPageDto(
            snapshot.Version,
            snapshot.RowCount,
            snapshot.Layout.ColumnCount,
            snapshot.HeadRow,
            snapshot.HeadColumn,
            new HeadDto(head.Hash, head.Branch),
            from,
            [.. rows.Select(row => new RowDto(
                row.Kind == RowKind.Stash ? "stash" : "commit",
                row.Hash,
                row.AuthorName,
                row.Kind == RowKind.Stash ? "" : row.AuthorEmail,
                row.AuthorTime,
                row.Subject,
                row.BodyPreview,
                row.StashName,
                row.Kind == RowKind.Commit && head.Branch is null && row.Hash == head.Hash,
                labels.TryGetValue(row.Hash, out var own) ? own : []))],
            [.. layout.Select(ToDto)],
            from > 0 && from <= snapshot.RowCount ? Pack(snapshot.Layout.Rows[from - 1].Lines) : null);
    }

    /// <summary>The branch and tag labels by commit hash, the checked-out branch first. Built once for each snapshot.</summary>
    private static Dictionary<string, List<LabelDto>> Labels(RepositorySnapshot snapshot) =>
        LabelCache.GetValue(snapshot, current =>
        {
            var byHash = new Dictionary<string, List<LabelDto>>(StringComparer.Ordinal);
            var all = current.References.References.Where(reference => !reference.IsSymbolic).ToList();

            // A local branch and its upstream at the same commit are one label; the remote label is left out.
            var joined = all
                .Where(local => local.Kind == ReferenceKind.LocalBranch && local.Upstream is not null)
                .Select(local => (Local: local, Remote: all.FirstOrDefault(r => r.Kind == ReferenceKind.RemoteBranch && r.Name == local.Upstream && r.TargetHash == local.TargetHash)))
                .Where(pair => pair.Remote is not null)
                .ToDictionary(pair => pair.Local.Name, pair => pair.Remote!.Name);
            var hidden = joined.Values.ToHashSet(StringComparer.Ordinal);
            foreach (var reference in all
                .Where(reference => reference.Kind != ReferenceKind.RemoteBranch || !hidden.Contains(reference.Name))
                .OrderByDescending(reference => reference.IsHead)
                .ThenBy(reference => reference.Kind)
                .ThenBy(reference => reference.Name, StringComparer.Ordinal))
            {
                if (!byHash.TryGetValue(reference.TargetHash, out var list))
                {
                    byHash[reference.TargetHash] = list = [];
                }

                var upstream = reference.Kind == ReferenceKind.LocalBranch && joined.TryGetValue(reference.Name, out var remote) ? remote : null;
                list.Add(new LabelDto(KindName(reference.Kind), reference.Name, reference.IsHead, upstream, reference.OtherUpstream));
            }

            return byHash;
        });

    private static SidebarDto Sidebar(RepositorySnapshot snapshot, IReadOnlyList<WorktreeEntry> worktrees, IReadOnlyList<RepositoryTab> tabs, IReadOnlyDictionary<string, FinishedReason> finished)
    {
        var references = snapshot.References;
        var remoteNames = references.Remotes.OrderByDescending(name => name.Length).ToList();
        var remotes = references.Remotes.ToDictionary(name => name, _ => new List<RemoteBranchDto>());
        foreach (var branch in references.References.Where(reference => reference.Kind == ReferenceKind.RemoteBranch && !reference.IsSymbolic))
        {
            var remote = remoteNames.FirstOrDefault(name => branch.Name.StartsWith(name + "/", StringComparison.Ordinal)) ?? branch.Name.Split('/')[0];
            if (!remotes.TryGetValue(remote, out var list))
            {
                remotes[remote] = list = [];
            }

            list.Add(new RemoteBranchDto(branch.Name.Length > remote.Length ? branch.Name[(remote.Length + 1)..] : branch.Name, branch.Name, branch.TargetHash));
        }

        return new SidebarDto(
            snapshot.Version,
            new HeadDto(references.Head.Hash, references.Head.Branch),
            [.. references.References.Where(reference => reference.Kind == ReferenceKind.LocalBranch)
                .Select(branch => new LocalBranchDto(branch.Name, branch.TargetHash, branch.IsHead, branch.Upstream, branch.Ahead, branch.Behind, branch.UpstreamGone, branch.OtherUpstream, branch.OtherUpstreamRemote))],
            [.. remotes.OrderBy(pair => pair.Key, StringComparer.Ordinal).Select(pair => new RemoteDto(pair.Key, [.. pair.Value.OrderBy(branch => branch.Name, StringComparer.Ordinal)]))],
            [.. references.References.Where(reference => reference.Kind == ReferenceKind.Tag).Select(tag => new TagDto(tag.Name, tag.TargetHash))],
            [.. snapshot.Stashes.Select(stash => new StashDto(stash.Name, stash.Hash, stash.BaseHash, stash.Time, stash.Message))],
            [.. worktrees.Select(entry =>
            {
                var trimmed = entry.Path.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
                var tab = tabs.FirstOrDefault(tab => RepositoryPath.AreSame(tab.Path, entry.Path));
                return new WorktreeDto(entry.Path, Path.GetFileName(trimmed), entry.Head, entry.Branch, entry.Missing, entry.IsCurrent, tab?.Id, finished.TryGetValue(entry.Path, out var reason) ? RemovalManager.Name(reason) : null);
            })],
            [.. references.BrokenReferences.Select(broken => new BrokenReferenceDto(
                broken.Name,
                broken.Kind switch { BrokenReferenceKind.LocalBranch => "local", BrokenReferenceKind.RemoteBranch => "remote", BrokenReferenceKind.RemoteHead => "remoteHead", _ => "tag" },
                broken.Remote,
                broken.CanRepair))]);
    }

    private static string KindName(ReferenceKind kind) => kind switch
    {
        ReferenceKind.LocalBranch => "local",
        ReferenceKind.RemoteBranch => "remote",
        _ => "tag",
    };

    private static int[] Pack(LayoutLine[] lines)
    {
        var packed = new int[lines.Length];
        for (var i = 0; i < lines.Length; i++)
        {
            packed[i] = lines[i].Packed;
        }

        return packed;
    }

    private static LayoutDto ToDto(LayoutRow row) => new(row.Column, row.Color, row.MissingParent, Pack(row.Lines));

    private static SignatureDto ToDto(Signature signature) => new(signature.Name, signature.Email, signature.Time);
}
