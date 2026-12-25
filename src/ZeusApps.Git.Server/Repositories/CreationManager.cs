using Microsoft.Extensions.Logging;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Server.Repositories;

internal sealed record StartDto(string Label, string? Commit, string? Subject, string? FetchRemote);

/// <summary><c>kind</c> is <c>junction</c>, <c>folder</c> or <c>file</c>. <c>Selected</c>: it was chosen the last time.</summary>
internal sealed record OfferedLinkDto(string Id, string Path, string Target, string Kind, bool Missing, bool Ignored, bool Selected);

internal sealed record NewWorktreeDto(StartDto Start, string Name);

/// <summary>The worktree that has the branch: its folder, the tab that shows it, when one does, and whether the folder is gone.</summary>
internal sealed record HolderDto(string Path, string Name, string? TabId, bool Missing);

/// <summary><c>action</c> is <c>none</c>, <c>new</c>, <c>local</c>, <c>track</c> or <c>held</c>.</summary>
internal sealed record NameCheckDto(string Action, string? Commit, string? Source, HolderDto? Holder, string? Problem, string? Folder, string? FolderProblem);

/// <summary><c>links</c> are the IDs of the chosen entries of the offered links.</summary>
internal sealed record CreateWorktreeRequest(string? Kind, string? Value, string? Name, string? Folder, string? Action, string? Commit, string[]? Links);

/// <summary><c>outcome</c> is <c>created</c>, <c>changed</c> or <c>failed</c>. <c>TabId</c> is the new worktree's tab, null when it could not be opened.</summary>
internal sealed record CreatedWorktreeDto(
    string Outcome,
    string Path,
    string? Message,
    string? TabId,
    IReadOnlyList<LinkNotMade> LinksNotMade,
    IReadOnlyList<string> Left);

/// <summary>The creation of worktrees (step 9c): what the window reads, and the creation in the repository's write queue.</summary>
internal sealed class CreationManager(RepositoryManager repositories, LocalServerOptions options, ILogger<CreationManager> log)
{
    public async Task<NewWorktreeDto> ReadAsync(RepositoryTab tab, StartPoint start, CancellationToken cancellationToken)
    {
        var (creation, _) = await OpenAsync(tab, cancellationToken);
        var read = await creation.ReadAsync(start, cancellationToken);
        return new(new(read.Start.Label, read.Start.Commit, read.Start.Subject, read.Start.FetchRemote), read.Name);
    }

    /// <summary>The links on offer, the ones of the last choice selected.</summary>
    public async Task<IReadOnlyList<OfferedLinkDto>> ReadLinksAsync(RepositoryTab tab, CancellationToken cancellationToken)
    {
        var (creation, common) = await OpenAsync(tab, cancellationToken);
        var links = await creation.ReadLinksAsync(cancellationToken);
        var saved = SavedLinks(common);
        var chosenPaths = new HashSet<string>(StringComparer.Ordinal);
        return [.. links.Select(link => new OfferedLinkDto(
            link.Id,
            link.Path,
            link.Target,
            link.Kind switch { LinkKind.Junction => "junction", LinkKind.Folder => "folder", _ => "file" },
            link.Missing,
            link.Ignored,
            // One target for each path.
            !link.Missing && saved.Any(one => Same(one, link)) && chosenPaths.Add(link.Path)))];
    }

    public async Task<NameCheckDto> CheckAsync(RepositoryTab tab, StartPoint start, string name, string? folder, CancellationToken cancellationToken)
    {
        var (creation, _) = await OpenAsync(tab, cancellationToken);
        var check = await creation.CheckAsync(start, name, folder, cancellationToken);
        HolderDto? holder = check.Holder is { } path
            ? new(path, TabGroups.FolderName(path), repositories.Tabs.FirstOrDefault(other => RepositoryPath.AreSame(other.Path, path))?.Id, check.HolderMissing)
            : null;
        var action = check.Action.ToString().ToLowerInvariant();
        return new(action, check.Commit, check.Source, holder, check.Problem, check.Folder, check.FolderProblem);
    }

    /// <param name="cancellationToken">Ends the wait and the checks; once git makes the worktree, the creation runs to its end.</param>
    public async Task<CreatedWorktreeDto> CreateAsync(RepositoryTab tab, CreationRequest request, CancellationToken cancellationToken)
    {
        var (creation, common) = await OpenAsync(tab, cancellationToken);
        CreationResult result;
        var queue = WriteQueue.For(RepositoryPath.Normalize(common));
        await queue.WaitAsync(cancellationToken);
        try
        {
            var held = new List<(RepositoryTab Tab, IDisposable Lock)>();
            try
            {
                // As a write of the app does: their checks wait, and afterwards say that the change was the app's own.
                foreach (var other in repositories.Tabs.Where(other => RepositoryPath.AreSame(other.Home?.CommonFolder, common)))
                {
                    if (other.Repository is { } open)
                    {
                        held.Add((other, await open.WaitForWritesAsync(cancellationToken)));
                    }
                }

                creation.RemembersLinks = SavedLinks(common).Count > 0;
                result = await creation.CreateAsync(request, cancellationToken);
            }
            finally
            {
                foreach (var (other, tabLock) in held)
                {
                    try
                    {
                        await other.CheckAfterOwnWriteAsync();
                    }
                    finally
                    {
                        tabLock.Dispose();
                    }
                }
            }
        }
        finally
        {
            queue.Release();
        }

        log.LogInformation("Creation of a worktree ended: {Outcome}", result.Outcome);
        var message = result.Message;
        string? opened = null;
        if (result.Outcome == CreationOutcome.Created)
        {
            Remember(common, result);
            // The worktree is complete: it opens even when the window stopped waiting.
            var outcome = await repositories.OpenAsync(result.Folder, CancellationToken.None);
            opened = outcome.Id;
            if (opened is null)
            {
                message = string.Join('\n', new[] { message, "The worktree could not be opened: " + outcome.Message }.OfType<string>());
            }
        }

        return new(result.Outcome.ToString().ToLowerInvariant(), result.Folder, message, opened, result.LinksNotMade, result.Left);
    }

    private IReadOnlyList<SavedLink> SavedLinks(string common) =>
        (options.Preferences.Current.WorktreeLinks ?? []).FirstOrDefault(pair => RepositoryPath.AreSame(pair.Key, common)).Value ?? [];

    private static bool Same(SavedLink saved, WorktreeLink link) => saved.Path == link.Path && RepositoryPath.Comparer.Equals(saved.Target, link.Target);

    /// <summary>The chosen links, and of the earlier choice those that could not be chosen this time (the target was gone for a while).</summary>
    private void Remember(string common, CreationResult result)
    {
        var saved = SavedLinks(common);
        var kept = saved.Where(one => !result.Offered.Any(link => !link.Missing && Same(one, link))
            && !result.Chosen.Any(link => link.Path == one.Path));
        var next = result.Chosen.Select(link => new SavedLink(link.Path, link.Target)).Concat(kept).ToList();
        if (next.SequenceEqual(saved))
        {
            return;
        }

        try
        {
            options.Preferences.Update(current =>
            {
                var all = (current.WorktreeLinks ?? []).Where(pair => !RepositoryPath.AreSame(pair.Key, common)).ToDictionary(pair => pair.Key, pair => pair.Value);
                all[RepositoryPath.Normalize(common)] = next;
                return current with { WorktreeLinks = all };
            });
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            log.LogWarning("The chosen links could not be saved: {Type}", e.GetType().Name);
        }
    }

    /// <exception cref="WriteRefusedException">The tab's repository is not known or cannot be reached.</exception>
    private async Task<(WorktreeCreation Creation, string CommonFolder)> OpenAsync(RepositoryTab tab, CancellationToken cancellationToken)
    {
        if (tab.Home is not { } home || !File.Exists(System.IO.Path.Combine(home.CommonFolder, "HEAD")))
        {
            throw new WriteRefusedException("The repository of this tab is not known.");
        }

        var client = await repositories.CreateClientAsync(cancellationToken) ?? throw new WriteRefusedException("git was not found.");
        return (new WorktreeCreation(new RepositoryFolder(client, home.CommonFolder), TabGroups.ProjectName(home)), home.CommonFolder);
    }
}
