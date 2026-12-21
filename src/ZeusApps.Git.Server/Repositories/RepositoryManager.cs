using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Logging;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Server.Repositories;

public enum OpenOutcomeKind
{
    /// <summary>A new tab was added and activated.</summary>
    Opened,

    /// <summary>The working tree already had a tab; it was activated.</summary>
    AlreadyOpen,

    /// <summary>The user closed the folder dialog without choosing.</summary>
    Cancelled,

    /// <summary>No tab was added. <see cref="OpenOutcome.Message"/> says why.</summary>
    Refused,
}

public sealed record OpenOutcome(OpenOutcomeKind Kind, string? Id = null, OpenRefusal? Refusal = null, string? Message = null);

internal sealed record TabDto(string Id, string Path, string Name, string ParentName, string State, string? Message, string? RefreshError);

internal sealed record TabListDto(string? ActiveId, IReadOnlyList<TabDto> Tabs);

internal sealed record OpenFailedDto(string Path, string Message);

internal sealed record RepositoryChangedDto(string Id, long Version, IReadOnlyList<string> Parts, RepositoryChangeSummary Summary);

/// <summary>
/// The backend's list of open repositories (decision 1): their order, the active one, what state each is in, and their
/// watchers. Every change is saved in preferences and pushed over the live connection.
/// </summary>
public sealed class RepositoryManager : IDisposable
{
    public const string TabsMessage = "RepositoriesChanged";
    public const string ChangedMessage = "RepositoryChanged";
    public const string OpenFailedMessage = "RepositoryOpenFailed";

    /// <summary>Raised with the ID of a tab that was closed, so that work running for it can stop.</summary>
    internal event Action<string>? TabClosed;

    private readonly LocalServerOptions options;
    private readonly IHubContext<AppHub> hub;
    private readonly ILogger log;
    private readonly Lock gate = new();
    private readonly SemaphoreSlim opening = new(1, 1);
    private readonly List<RepositoryTab> tabs = [];
    private string? activeId;
    private OpenFailedDto? unconfirmedFailure;

    public RepositoryManager(LocalServerOptions options, IHubContext<AppHub> hub, ILogger<RepositoryManager> log)
    {
        this.options = options;
        this.hub = hub;
        this.log = log;
    }

    internal TabListDto List()
    {
        lock (gate)
        {
            return new TabListDto(activeId, [.. tabs.Select(ToDto)]);
        }
    }

    /// <summary>The log that the endpoints write git failures to (see <see cref="GitFailureLog"/>).</summary>
    internal ILogger Log => log;

    internal RepositoryTab? Find(string id)
    {
        lock (gate)
        {
            return tabs.FirstOrDefault(tab => tab.Id == id);
        }
    }

    internal IReadOnlyList<RepositoryTab> Tabs
    {
        get
        {
            lock (gate)
            {
                return [.. tabs];
            }
        }
    }

    /// <summary>Opens the remembered tabs. A missing folder or a refusal becomes a tab in that state, so the user sees why.</summary>
    public async Task RestoreAsync(CancellationToken cancellationToken)
    {
        var saved = options.Preferences.Current;
        RepositoryTab? remembered = null;
        foreach (var path in saved.OpenRepositories)
        {
            if (Tabs.Any(tab => RepositoryPath.AreSame(tab.Path, path)))
            {
                continue;
            }

            var tab = NewTab(path);
            // Opening replaces the tab's path with the top folder as git reports it, which can be spelled differently from what was saved.
            // The active tab is found by the saved spelling, before that happens.
            if (remembered is null && saved.ActiveRepository is not null && RepositoryPath.AreSame(path, saved.ActiveRepository))
            {
                remembered = tab;
            }

            if (!Directory.Exists(path))
            {
                tab.MarkMissing("The folder no longer exists.");
            }
            else
            {
                var client = await CreateClientAsync(cancellationToken);
                if (client is null)
                {
                    tab.MarkError("git was not found.");
                }
                else
                {
                    var (repository, result) = await OpenRepository.OpenAsync(client, path, cancellationToken);
                    if (repository is not null)
                    {
                        tab.MarkReady(repository);
                    }
                    else
                    {
                        tab.MarkError(result.Message ?? "The folder could not be opened.");
                    }
                }
            }

            lock (gate)
            {
                tabs.Add(tab);
            }
        }

        lock (gate)
        {
            activeId = (remembered ?? tabs.FirstOrDefault())?.Id;
        }
    }

    /// <summary>Opens a folder as a tab and activates it, or activates the tab it already has.</summary>
    public async Task<OpenOutcome> OpenAsync(string path, CancellationToken cancellationToken = default)
    {
        await opening.WaitAsync(cancellationToken);
        try
        {
            var client = await CreateClientAsync(cancellationToken);
            if (client is null)
            {
                return new OpenOutcome(OpenOutcomeKind.Refused, Refusal: OpenRefusal.GitFailed, Message: "git was not found.");
            }

            var (repository, result) = await OpenRepository.OpenAsync(client, path, cancellationToken);
            if (repository is null)
            {
                return new OpenOutcome(OpenOutcomeKind.Refused, Refusal: result.Refusal, Message: result.Message);
            }

            string id;
            var kind = OpenOutcomeKind.Opened;
            lock (gate)
            {
                var existing = tabs.FirstOrDefault(tab => RepositoryPath.AreSame(tab.Path, repository.Location.TopFolder));
                if (existing is not null)
                {
                    kind = OpenOutcomeKind.AlreadyOpen;
                    if (existing.State != TabState.Ready)
                    {
                        existing.MarkReady(repository);
                    }

                    id = existing.Id;
                }
                else
                {
                    var tab = NewTab(repository.Location.TopFolder);
                    tab.MarkReady(repository);
                    tabs.Add(tab);
                    id = tab.Id;
                }

                activeId = id;
            }

            await ChangedAsync();
            return new OpenOutcome(kind, id);
        }
        finally
        {
            opening.Release();
        }
    }

    /// <summary>
    /// Opens a folder that came from outside the interface: the command line or a second launch. A refusal is kept until the
    /// interface confirms that it showed it, and is pushed now and to every new connection meanwhile.
    /// </summary>
    public async Task<OpenOutcome> OpenFromOutsideAsync(string path, CancellationToken cancellationToken = default)
    {
        var outcome = await OpenAsync(path, cancellationToken);
        if (outcome.Kind == OpenOutcomeKind.Refused)
        {
            var failure = new OpenFailedDto(path, outcome.Message ?? "The folder could not be opened.");
            lock (gate)
            {
                unconfirmedFailure = failure;
            }

            await hub.Clients.All.SendAsync(OpenFailedMessage, failure);
        }

        return outcome;
    }

    /// <summary>The interface has shown the refusal for this folder. A newer refusal for another folder stays.</summary>
    public void ConfirmOpenFailure(string path)
    {
        lock (gate)
        {
            if (unconfirmedFailure is { } failure && failure.Path == path)
            {
                unconfirmedFailure = null;
            }
        }
    }

    internal async Task SendTabsToAsync(IClientProxy client)
    {
        await client.SendAsync(TabsMessage, List());
        OpenFailedDto? failure;
        lock (gate)
        {
            failure = unconfirmedFailure;
        }

        if (failure is not null)
        {
            await client.SendAsync(OpenFailedMessage, failure);
        }
    }

    /// <summary>Opens the folder that the user picks in the system dialog. Without a callback there is no dialog.</summary>
    /// <exception cref="InvalidOperationException">No folder dialog is available.</exception>
    public async Task<OpenOutcome> OpenFromDialogAsync(CancellationToken cancellationToken = default)
    {
        if (options.PickFolder is not { } pick)
        {
            throw new InvalidOperationException("The folder dialog is not available.");
        }

        var folder = await pick(cancellationToken);
        return string.IsNullOrEmpty(folder) ? new OpenOutcome(OpenOutcomeKind.Cancelled) : await OpenAsync(folder, cancellationToken);
    }

    public bool DialogAvailable => options.PickFolder is not null;

    public async Task<bool> ActivateAsync(string id)
    {
        lock (gate)
        {
            if (tabs.All(tab => tab.Id != id))
            {
                return false;
            }

            activeId = id;
        }

        await ChangedAsync();
        return true;
    }

    /// <summary>Closes a tab. When it was the active one, the next tab (or the one before it) becomes active.</summary>
    public async Task<bool> CloseAsync(string id)
    {
        RepositoryTab? closed;
        lock (gate)
        {
            var index = tabs.FindIndex(tab => tab.Id == id);
            if (index < 0)
            {
                return false;
            }

            closed = tabs[index];
            tabs.RemoveAt(index);
            if (activeId == id)
            {
                activeId = tabs.Count == 0 ? null : tabs[Math.Min(index, tabs.Count - 1)].Id;
            }
        }

        closed.Dispose();
        TabClosed?.Invoke(closed.Id);
        await ChangedAsync();
        return true;
    }

    /// <summary>Puts the tabs in the given order. The IDs must be exactly the open tabs.</summary>
    public async Task<bool> ReorderAsync(IReadOnlyList<string> ids)
    {
        lock (gate)
        {
            if (ids.Count != tabs.Count || ids.Distinct().Count() != ids.Count || ids.Any(id => tabs.All(tab => tab.Id != id)))
            {
                return false;
            }

            var ordered = ids.Select(id => tabs.First(tab => tab.Id == id)).ToList();
            tabs.Clear();
            tabs.AddRange(ordered);
        }

        await ChangedAsync();
        return true;
    }

    /// <summary>
    /// Looks at the repository again, for the window returning to the foreground. A tab that is missing or in error is opened
    /// again when its folder is back.
    /// </summary>
    public async Task<IReadOnlyList<string>?> CheckNowAsync(string id, CancellationToken cancellationToken)
    {
        var tab = Find(id);
        if (tab is null)
        {
            return null;
        }

        if (tab.State != TabState.Ready)
        {
            if (Directory.Exists(tab.Path))
            {
                await OpenAsync(tab.Path, cancellationToken);
            }

            return [];
        }

        // A write of the tab (a network operation can take minutes) is followed by its own check, so there is nothing to wait for.
        return tab.IsWriting ? [] : await tab.EnqueueAsync();
    }

    /// <summary>The sidebar state of a repository, saved by its top folder.</summary>
    internal SidebarState GetSidebarState(RepositoryTab tab) =>
        (options.Preferences.Current.SidebarStates ?? []).FirstOrDefault(pair => RepositoryPath.AreSame(pair.Key, tab.Path)).Value ?? SidebarState.Empty;

    internal void SetSidebarState(RepositoryTab tab, SidebarState state) =>
        options.Preferences.Update(current =>
        {
            var states = (current.SidebarStates ?? []).Where(pair => !RepositoryPath.AreSame(pair.Key, tab.Path)).ToDictionary(pair => pair.Key, pair => pair.Value);
            states[tab.Path] = state;
            return current with { SidebarStates = states };
        });

    public void Dispose()
    {
        foreach (var tab in Tabs)
        {
            tab.Dispose();
        }
    }

    private RepositoryTab NewTab(string path) =>
        new(path, PublishAsync, ChangedWithoutSaveAsync, log)
        {
            ChangeSources = options.ChangeSources ?? (location => new FileSystemChangeSource(location)),
            Time = options.TimeProvider,
        };

    private async Task<GitClient?> CreateClientAsync(CancellationToken cancellationToken)
    {
        var status = await options.Git.CheckAsync(cancellationToken);
        return status is { Found: true, Path: { } path } ? new GitClient(path, environment: options.GitEnvironment) : null;
    }

    /// <summary>Saves the tab list in preferences and pushes it.</summary>
    private async Task ChangedAsync()
    {
        string[] paths;
        string? active;
        lock (gate)
        {
            paths = [.. tabs.Select(tab => tab.Path)];
            active = tabs.FirstOrDefault(tab => tab.Id == activeId)?.Path;
        }

        options.Preferences.Update(current => current with { OpenRepositories = paths, ActiveRepository = active });
        await ChangedWithoutSaveAsync();
    }

    private Task ChangedWithoutSaveAsync() => hub.Clients.All.SendAsync(TabsMessage, List());

    private Task PublishAsync(RepositoryTab tab, IReadOnlyList<string> parts, RepositoryChangeSummary summary) =>
        hub.Clients.All.SendAsync(ChangedMessage, new RepositoryChangedDto(tab.Id, tab.Repository?.Snapshot?.Version ?? 0, parts, summary));

    private static TabDto ToDto(RepositoryTab tab)
    {
        var trimmed = tab.Path.TrimEnd(System.IO.Path.DirectorySeparatorChar, System.IO.Path.AltDirectorySeparatorChar);
        var parent = System.IO.Path.GetDirectoryName(trimmed);
        return new TabDto(
            tab.Id,
            tab.Path,
            System.IO.Path.GetFileName(trimmed) is { Length: > 0 } name ? name : trimmed,
            parent is null ? string.Empty : System.IO.Path.GetFileName(parent.TrimEnd(System.IO.Path.DirectorySeparatorChar, System.IO.Path.AltDirectorySeparatorChar)),
            tab.State.ToString().ToLowerInvariant(),
            tab.Message,
            tab.RefreshError);
    }
}
