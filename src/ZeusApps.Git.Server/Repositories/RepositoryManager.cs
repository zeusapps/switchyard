using System.Threading.Channels;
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

/// <summary>
/// One tab of the list. <c>Group</c> (an opaque key) and <c>GroupName</c> are null for a plain tab. <c>FilesLeft</c> and
/// <c>CanOpenMain</c> are set only in the <c>removed</c> state.
/// </summary>
internal sealed record TabDto(
    string Id,
    string Path,
    string Name,
    string ParentName,
    string State,
    string? Message,
    string? RefreshError,
    string? Group,
    string? GroupName,
    string ShortName,
    bool IsMain,
    int? ChangedFiles,
    bool FilesLeft,
    bool CanOpenMain);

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
    private readonly Channel<RepositoryTab> unmarked = Channel.CreateUnbounded<RepositoryTab>();
    private readonly CancellationTokenSource stopped = new();

    public RepositoryManager(LocalServerOptions options, IHubContext<AppHub> hub, ILogger<RepositoryManager> log)
    {
        this.options = options;
        this.hub = hub;
        this.log = log;
        _ = Task.Run(MarkTabsAsync);
    }

    internal TabListDto List()
    {
        lock (gate)
        {
            var labels = TabGroups.Label([.. tabs.Select(tab => tab.Place)]);
            return new TabListDto(activeId, [.. tabs.Select((tab, i) => ToDto(tab, labels[i]))]);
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
            tab.Remember((saved.TabRepositories ?? []).FirstOrDefault(pair => RepositoryPath.AreSame(pair.Key, path)).Value);
            // Opening replaces the tab's path with the top folder as git reports it, which can be spelled differently from what was saved.
            // The active tab is found by the saved spelling, before that happens.
            if (remembered is null && saved.ActiveRepository is not null && RepositoryPath.AreSame(path, saved.ActiveRepository))
            {
                remembered = tab;
            }

            if (await tab.EndIfRemovedAsync())
            {
                // The tab says that its worktree was removed. Git must not run in what is left of the folder.
            }
            else if (!Directory.Exists(path))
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
                        tab.MarkReady(repository, await ReadHomeAsync(repository, cancellationToken));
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
            Group();
        }

        // Saved now, so that a worktree removed while the app is closed is known even when no tab changed in this run.
        if (Tabs is { Count: > 0 } restored)
        {
            try
            {
                Save();
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                // The app still starts; the next change of the tabs saves again.
                log.LogWarning("The tab list could not be saved at start: {Type}", e.GetType().Name);
            }

            foreach (var tab in restored)
            {
                unmarked.Writer.TryWrite(tab);
            }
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

            var home = await ReadHomeAsync(repository, cancellationToken);
            string id;
            RepositoryTab? marked = null;
            var kind = OpenOutcomeKind.Opened;
            lock (gate)
            {
                var existing = tabs.FirstOrDefault(tab => RepositoryPath.AreSame(tab.Path, repository.Location.TopFolder));
                if (existing is not null)
                {
                    kind = OpenOutcomeKind.AlreadyOpen;
                    if (existing.State != TabState.Ready)
                    {
                        existing.MarkReady(repository, home);
                        marked = existing;
                    }

                    id = existing.Id;
                }
                else
                {
                    var tab = NewTab(repository.Location.TopFolder);
                    tab.MarkReady(repository, home);
                    marked = tab;
                    tabs.Add(tab);
                    id = tab.Id;
                }

                activeId = id;
            }

            await ChangedAsync();
            if (marked is not null)
            {
                unmarked.Writer.TryWrite(marked);
            }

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

    /// <summary>
    /// Opens the main worktree of a removed worktree's tab and closes that tab. Null for an unknown ID. A refusal leaves the tab.
    /// </summary>
    /// <exception cref="WriteRefusedException">The tab's worktree was not removed.</exception>
    public async Task<OpenOutcome?> OpenMainAsync(string id, CancellationToken cancellationToken = default)
    {
        if (Find(id) is not { } tab)
        {
            return null;
        }

        if (tab is not { State: TabState.Removed, Home: { } home })
        {
            throw new WriteRefusedException("The worktree of this tab was not removed.");
        }

        // Without a .git of its own, opening the folder could open a repository above it.
        if (!WorktreeReader.HasGitEntry(home.MainWorktree))
        {
            return new OpenOutcome(OpenOutcomeKind.Refused, Refusal: OpenRefusal.FolderMissing, Message: "The main worktree no longer exists.");
        }

        var outcome = await OpenAsync(home.MainWorktree, cancellationToken);
        if (outcome.Id is { } opened && opened != id)
        {
            await CloseAsync(id);
        }

        return outcome;
    }

    /// <summary>Puts the tabs in the given order, keeping each group together. The IDs must be exactly the open tabs.</summary>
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

        if (await tab.EndIfRemovedAsync())
        {
            return [];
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

    /// <summary>The changed files of each worktree, at most this many git reads at a time.</summary>
    private readonly SemaphoreSlim worktreeReads = new(4, 4);

    /// <summary>
    /// The number of changed files of each worktree of the tab's repository. A worktree with a tab has the tab's number, and no git
    /// runs for it. Null when the number is not known: the tab has none yet, a missing or removed folder, or git failed there.
    /// </summary>
    internal async Task<IReadOnlyList<WorktreeChangesDto>> ReadWorktreeChangesAsync(RepositoryTab tab, CancellationToken cancellationToken)
    {
        var repository = tab.Repository!;
        var worktrees = await repository.ReadWorktreesAsync(cancellationToken);
        var open = Tabs;
        return await Task.WhenAll(worktrees.Where(entry => !entry.Bare).Select(async entry =>
        {
            if (open.FirstOrDefault(other => RepositoryPath.AreSame(other.Path, entry.Path)) is { } shown)
            {
                return new WorktreeChangesDto(entry.Path, shown.ChangedFiles);
            }

            await worktreeReads.WaitAsync(cancellationToken);
            try
            {
                // Looked at just before git runs: without a .git of its own, git would answer for a repository above the folder.
                return new WorktreeChangesDto(entry.Path, WorktreeReader.HasGitEntry(entry.Path) ? await repository.ReadChangedFilesAsync(entry.Path, cancellationToken) : null);
            }
            catch (Exception e) when (e is GitException or System.ComponentModel.Win32Exception or IOException or UnauthorizedAccessException)
            {
                // One worktree that cannot be read does not hide the others.
                if (e is GitException failure)
                {
                    GitFailureLog.Read(log, tab.Id, failure);
                }
                else
                {
                    GitFailureLog.Unreachable(log, tab.Id, e);
                }

                return new WorktreeChangesDto(entry.Path, null);
            }
            finally
            {
                worktreeReads.Release();
            }
        }));
    }

    public void Dispose()
    {
        stopped.Cancel();
        foreach (var tab in Tabs)
        {
            tab.Dispose();
        }
    }

    /// <summary>
    /// Gives each ready tab whose number of changed files is unknown one check, one tab at a time, so that tabs that were never
    /// shown get their mark. The history of the active tab is read first; a request for it shares that read.
    /// </summary>
    private async Task MarkTabsAsync()
    {
        try
        {
            // One attempt for each opened repository, so a history that cannot be read is not tried again before every tab.
            OpenRepository? tried = null;
            await foreach (var tab in unmarked.Reader.ReadAllAsync(stopped.Token))
            {
                RepositoryTab? active;
                lock (gate)
                {
                    active = tabs.FirstOrDefault(other => other.Id == activeId);
                }

                if (active is { State: TabState.Ready, Repository: { } repository } && repository != tried)
                {
                    tried = repository;
                    await MarkAsync(active, async () =>
                    {
                        if (!await active.EndIfRemovedAsync())
                        {
                            await active.ReadUnlessClosedAsync(stopped.Token);
                        }
                    });
                }

                if (tab is { State: TabState.Ready, ChangedFiles: null })
                {
                    await MarkAsync(tab, tab.EnqueueAsync);
                }
            }
        }
        catch (OperationCanceledException) when (stopped.IsCancellationRequested)
        {
            // The app is ending.
        }
    }

    /// <summary>One tab's part of the marks. When it fails, or the tab is closed meanwhile, the other tabs still get theirs.</summary>
    private async Task MarkAsync(RepositoryTab tab, Func<Task> read)
    {
        try
        {
            await read();
        }
        catch (Exception e) when (!stopped.IsCancellationRequested)
        {
            if (e is not OperationCanceledException)
            {
                GitFailureLog.Unreachable(log, tab.Id, e);
            }
        }
    }

    /// <summary>The main worktree is the first that git lists; a main worktree's own tab needs no git call.</summary>
    private async Task<TabRepository?> ReadHomeAsync(OpenRepository repository, CancellationToken cancellationToken)
    {
        var location = repository.Location;
        if (RepositoryPath.AreSame(location.GitFolder, location.CommonFolder))
        {
            return new TabRepository(location.CommonFolder, location.TopFolder);
        }

        try
        {
            var worktrees = await repository.ReadWorktreesAsync(cancellationToken);
            return worktrees.Count == 0 ? null : new TabRepository(location.CommonFolder, worktrees[0].Path);
        }
        catch (Exception e) when (e is GitException or System.ComponentModel.Win32Exception or IOException)
        {
            // The tab opens without a group.
            GitFailureLog.Unreachable(log, "(opening)", e);
            return null;
        }
    }

    /// <summary>Keeps the tabs of each repository together. Called with the lock held.</summary>
    private void Group()
    {
        var ordered = TabGroups.Order(tabs, tab => tab.Place);
        tabs.Clear();
        tabs.AddRange(ordered);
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

    /// <summary>Groups the tabs, saves the list in preferences and pushes it.</summary>
    private async Task ChangedAsync()
    {
        lock (gate)
        {
            Group();
        }

        Save();
        await ChangedWithoutSaveAsync();
    }

    private void Save()
    {
        string[] paths;
        string? active;
        var repositories = new Dictionary<string, TabRepository>();
        lock (gate)
        {
            paths = [.. tabs.Select(tab => tab.Path)];
            active = tabs.FirstOrDefault(tab => tab.Id == activeId)?.Path;
            foreach (var tab in tabs)
            {
                if (tab.Home is { } home)
                {
                    repositories[tab.Path] = home;
                }
            }
        }

        options.Preferences.Update(current => current with { OpenRepositories = paths, ActiveRepository = active, TabRepositories = repositories });
    }

    private Task ChangedWithoutSaveAsync() => hub.Clients.All.SendAsync(TabsMessage, List());

    private Task PublishAsync(RepositoryTab tab, IReadOnlyList<string> parts, RepositoryChangeSummary summary) =>
        hub.Clients.All.SendAsync(ChangedMessage, new RepositoryChangedDto(tab.Id, tab.Repository?.Snapshot?.Version ?? 0, parts, summary));

    private static TabDto ToDto(RepositoryTab tab, TabLabel label) => new(
        tab.Id,
        tab.Path,
        TabGroups.FolderName(tab.Path),
        TabGroups.ParentName(tab.Path),
        tab.State.ToString().ToLowerInvariant(),
        tab.Message,
        tab.RefreshError,
        label.Group,
        label.GroupName,
        label.ShortName,
        label.IsMain,
        tab.ChangedFiles,
        tab.Removed?.FilesLeft ?? false,
        tab.Removed?.CanOpenMain ?? false);
}
