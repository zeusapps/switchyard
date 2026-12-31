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
/// <c>CanOpenMain</c> are set only in the <c>removed</c> state. <c>MainPath</c> (the main worktree's folder, a bare repository's own)
/// is set for every tab whose repository is known. <c>GroupColor</c> (the number of a lane color) is the remembered color of that
/// repository, in a group or not, and null when none is remembered. <c>Renamed</c> says that the user gave the <c>ShortName</c>.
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
    bool CanOpenMain,
    int? GroupColor,
    string? MainPath,
    bool Renamed);

internal enum SetColorOutcome
{
    Changed,

    /// <summary>The tab is unknown, or its repository is.</summary>
    UnknownRepository,

    GroupNeedsColor,
}

/// <summary>Which label of a tab a given name is for.</summary>
internal enum NameScope
{
    Tab,
    Project,
}

internal enum SetNameOutcome
{
    Changed,
    UnknownTab,

    /// <summary>The tab's repository is not known.</summary>
    UnknownRepository,
}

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
    // A list is built and sent as one step, so that an older one never arrives after a newer one. No holder of the gate sends.
    private readonly SemaphoreSlim pushing = new(1, 1);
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
            var preferences = options.Preferences.Current;
            var labels = TabGroups.Label([.. tabs.Select(tab => Named(tab, preferences))]);
            var colors = preferences.GroupColors;
            return new TabListDto(activeId, [.. tabs.Select((tab, i) => ToDto(tab, labels[i], colors))]);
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
        // The main worktree of each repository, so that its tabs share one reading of the worktree list at this start.
        var mainWorktrees = new Dictionary<string, string>(RepositoryPath.Comparer);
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
                        tab.MarkReady(repository, await ReadHomeAsync(repository, mainWorktrees, cancellationToken));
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

            var home = await ReadHomeAsync(repository, null, cancellationToken);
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
                // Under the same lock as the new tab, so that no list holds a new group before it has its color.
                Group();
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
        await SendListAsync(client);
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
    /// Closes several tabs as one change. Unknown IDs are passed over. When the active tab is among them, a tab of its repository that
    /// stays becomes active, else the next tab (or the one before it).
    /// </summary>
    public async Task CloseAsync(IReadOnlyList<string> ids)
    {
        List<RepositoryTab> closed;
        lock (gate)
        {
            closed = [.. tabs.Where(tab => ids.Contains(tab.Id))];
            if (closed.Count == 0)
            {
                return;
            }

            var index = tabs.FindIndex(tab => tab.Id == activeId);
            if (index >= 0 && closed.Contains(tabs[index]))
            {
                var next = tabs.FirstOrDefault(tab => !closed.Contains(tab) && SameRepository(tab, tabs[index].Home))
                    ?? tabs.Skip(index).FirstOrDefault(tab => !closed.Contains(tab))
                    ?? tabs.Take(index).LastOrDefault(tab => !closed.Contains(tab));
                activeId = next?.Id;
            }

            tabs.RemoveAll(closed.Contains);
        }

        foreach (var tab in closed)
        {
            tab.Dispose();
            TabClosed?.Invoke(tab.Id);
        }

        await ChangedAsync();
    }

    /// <summary>
    /// Gives the tab's repository another color, or forgets it when <paramref name="color"/> is null. A group always has a color, so
    /// forgetting is refused while the repository's tabs form one.
    /// </summary>
    internal async Task<SetColorOutcome> SetGroupColorAsync(string id, int? color)
    {
        // Under the lock, so that no group can form between the check and the change.
        lock (gate)
        {
            var index = tabs.FindIndex(tab => tab.Id == id);
            if (index < 0 || tabs[index].Home is not { } home)
            {
                return SetColorOutcome.UnknownRepository;
            }

            if (color is null && TabGroups.Label([.. tabs.Select(tab => tab.Place)])[index].Group is not null)
            {
                return SetColorOutcome.GroupNeedsColor;
            }

            options.Preferences.Update(current =>
            {
                var colors = (current.GroupColors ?? []).Where(pair => !RepositoryPath.AreSame(pair.Key, home.CommonFolder)).ToDictionary(pair => pair.Key, pair => pair.Value);
                if (color is { } number)
                {
                    colors[RepositoryPath.Normalize(home.CommonFolder)] = number;
                }

                return current with { GroupColors = colors };
            });
        }

        await ChangedWithoutSaveAsync();
        return SetColorOutcome.Changed;
    }

    /// <summary>
    /// Gives the tab's worktree or its repository a name, or brings the ordinary one back when <paramref name="name"/> is null or is
    /// the ordinary one. The caller trims and checks the name.
    /// </summary>
    /// <exception cref="IOException">The preferences cannot be written.</exception>
    internal async Task<SetNameOutcome> SetNameAsync(string id, NameScope scope, string? name)
    {
        // Under the lock, so that the ordinary name is that of the tabs as they are.
        lock (gate)
        {
            var index = tabs.FindIndex(tab => tab.Id == id);
            if (index < 0)
            {
                return SetNameOutcome.UnknownTab;
            }

            if (tabs[index].Home is not { } home)
            {
                return SetNameOutcome.UnknownRepository;
            }

            var preferences = options.Preferences.Current;
            var ordinary = scope == NameScope.Project
                ? TabGroups.ProjectName(home)
                : TabGroups.Label([.. tabs.Select((tab, i) => i == index ? Named(tab, preferences) with { GivenName = null } : Named(tab, preferences))])[index].ShortName;
            var folder = scope == NameScope.Project ? home.CommonFolder : tabs[index].Path;
            var given = name == ordinary ? null : name;
            options.Preferences.Update(current =>
            {
                var names = ((scope == NameScope.Project ? current.ProjectNames : current.TabNames) ?? [])
                    .Where(pair => !RepositoryPath.AreSame(pair.Key, folder)).ToDictionary(pair => pair.Key, pair => pair.Value);
                if (given is not null)
                {
                    names[RepositoryPath.Normalize(folder)] = given;
                }

                return scope == NameScope.Project ? current with { ProjectNames = names } : current with { TabNames = names };
            });
        }

        await ChangedWithoutSaveAsync();
        return SetNameOutcome.Changed;
    }

    /// <summary>
    /// The worktrees of the tab's repository that have no tab and can have one, in git's order: not the bare entry, and not a folder
    /// that is gone or is no longer a worktree.
    /// </summary>
    internal async Task<IReadOnlyList<string>> ReadUnopenedWorktreesAsync(RepositoryTab tab, CancellationToken cancellationToken)
    {
        if (tab.Home is not { } home)
        {
            return [];
        }

        // Git's list is read in a tab of the repository that can be read, else in the main worktree.
        OpenRepository? source = null;
        foreach (var member in Tabs.Where(other => SameRepository(other, home)))
        {
            if (!await member.EndIfRemovedAsync() && member is { State: TabState.Ready, Repository: { } ready })
            {
                source = ready;
                break;
            }
        }

        if (source is null && WorktreeReader.HasGitEntry(home.MainWorktree) && await CreateClientAsync(cancellationToken) is { } client)
        {
            (source, _) = await OpenRepository.OpenAsync(client, home.MainWorktree, cancellationToken);
        }

        if (source is null)
        {
            return [];
        }

        var worktrees = await source.ReadWorktreesAsync(cancellationToken);
        var open = Tabs;
        return [.. worktrees
            // Without a .git of its own, git would answer for a repository above the folder.
            .Where(entry => !entry.Bare && (Directory.Exists(Path.Combine(entry.Path, ".git")) || !WorktreeReader.IsRemoved(entry.Path)))
            .Where(entry => !open.Any(other => RepositoryPath.AreSame(other.Path, entry.Path)))
            .Select(entry => entry.Path)];
    }

    /// <summary>Opens a tab for each worktree that has none, at the end of the group, as one change. The active tab stays.</summary>
    internal async Task OpenWorktreesAsync(RepositoryTab of, CancellationToken cancellationToken)
    {
        await opening.WaitAsync(cancellationToken);
        try
        {
            var paths = await ReadUnopenedWorktreesAsync(of, cancellationToken);
            if (paths.Count == 0 || of.Home is not { } home || await CreateClientAsync(cancellationToken) is not { } client)
            {
                return;
            }

            var found = new List<OpenRepository>();
            foreach (var path in paths)
            {
                // A folder that git refuses is left out, and the others are opened.
                var (repository, _) = await OpenRepository.OpenAsync(client, path, cancellationToken);
                if (repository is not null && RepositoryPath.AreSame(repository.Location.CommonFolder, home.CommonFolder))
                {
                    found.Add(repository);
                }
            }

            var added = new List<RepositoryTab>();
            lock (gate)
            {
                // The group can be closed while the worktrees are read. It must not come back.
                if (!tabs.Any(tab => SameRepository(tab, home)))
                {
                    return;
                }

                foreach (var repository in found.Where(repository => !tabs.Any(tab => RepositoryPath.AreSame(tab.Path, repository.Location.TopFolder))))
                {
                    var tab = NewTab(repository.Location.TopFolder);
                    tab.MarkReady(repository, new TabRepository(repository.Location.CommonFolder, home.MainWorktree));
                    tabs.Add(tab);
                    added.Add(tab);
                }

                Group();
            }

            if (added.Count > 0)
            {
                await ChangedAsync();
                foreach (var tab in added)
                {
                    unmarked.Writer.TryWrite(tab);
                }
            }
        }
        finally
        {
            opening.Release();
        }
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

    /// <summary>
    /// The folders of the worktrees of every open project. A project whose list cannot be read now is left out.
    /// </summary>
    internal async Task<IReadOnlyList<string>> ReadProjectWorktreesAsync(CancellationToken cancellationToken)
    {
        var folders = new List<string>();
        var read = new HashSet<string>(RepositoryPath.Comparer);
        foreach (var tab in Tabs)
        {
            await tab.EndIfRemovedAsync();
            if (tab.IsBeingRemoved || tab.State != TabState.Ready || tab.Repository is not { } repository || read.Contains(repository.Location.CommonFolder))
            {
                continue;
            }

            try
            {
                var worktrees = await repository.ReadWorktreesAsync(cancellationToken);
                read.Add(repository.Location.CommonFolder);
                folders.AddRange(worktrees.Where(entry => !entry.Bare).Select(entry => entry.Path));
            }
            catch (GitException e)
            {
                GitFailureLog.Read(log, tab.Id, e);
            }
            catch (Exception e) when (e is System.ComponentModel.Win32Exception or IOException or UnauthorizedAccessException)
            {
                GitFailureLog.Unreachable(log, tab.Id, e);
            }
        }

        return folders;
    }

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
            // One attempt for each opened repository, so a history that cannot be read is not tried again before every tab. Held
            // weakly, so that a closed tab's history is not kept by this.
            var tried = new WeakReference<OpenRepository?>(null);
            while (await unmarked.Reader.WaitToReadAsync(stopped.Token))
            {
                await MarkNextAsync(tried);
            }
        }
        catch (OperationCanceledException) when (stopped.IsCancellationRequested)
        {
            // The app is ending.
        }
    }

    /// <summary>A method of its own, so that nothing holds a tab (and its history) while the loop waits for the next one.</summary>
    private async Task MarkNextAsync(WeakReference<OpenRepository?> tried)
    {
        if (!unmarked.Reader.TryRead(out var tab))
        {
            return;
        }

        RepositoryTab? active;
        lock (gate)
        {
            active = tabs.FirstOrDefault(other => other.Id == activeId);
        }

        if (active is { State: TabState.Ready, Repository: { } repository } && !(tried.TryGetTarget(out var last) && last == repository))
        {
            tried.SetTarget(repository);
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

    /// <summary>
    /// The main worktree is the first that git lists; a main worktree's own tab needs no git call. <paramref name="known"/> holds,
    /// for each repository, the main worktree that was already read for another tab. A failed reading is not added to it.
    /// </summary>
    private async Task<TabRepository?> ReadHomeAsync(OpenRepository repository, Dictionary<string, string>? known, CancellationToken cancellationToken)
    {
        var location = repository.Location;
        if (RepositoryPath.AreSame(location.GitFolder, location.CommonFolder))
        {
            return new TabRepository(location.CommonFolder, location.TopFolder);
        }

        if (known is not null && known.TryGetValue(location.Key, out var main))
        {
            return new TabRepository(location.CommonFolder, main);
        }

        try
        {
            var worktrees = await repository.ReadWorktreesAsync(cancellationToken);
            if (worktrees.Count == 0)
            {
                return null;
            }

            known?.TryAdd(location.Key, worktrees[0].Path);
            return new TabRepository(location.CommonFolder, worktrees[0].Path);
        }
        catch (Exception e) when (e is GitException or System.ComponentModel.Win32Exception or IOException)
        {
            // The tab opens without a group.
            GitFailureLog.Unreachable(log, "(opening)", e);
            return null;
        }
    }

    /// <summary>Keeps the tabs of each repository together and gives a new group its color. Called with the lock held.</summary>
    private void Group()
    {
        var ordered = TabGroups.Order(tabs, tab => tab.Place);
        tabs.Clear();
        tabs.AddRange(ordered);
        ChooseColors();
    }

    /// <summary>
    /// A repository that forms a group and has no color gets one that no other open group or single tab has while one is free, else one
    /// that the fewest open groups have, and keeps it. A single tab gets none here. Called with the lock held.
    /// </summary>
    private void ChooseColors()
    {
        var labels = TabGroups.Label([.. tabs.Select(tab => tab.Place)]);
        var groups = tabs.Select((tab, i) => (tab, labels[i].Group)).Where(entry => entry.Group is not null)
            .DistinctBy(entry => entry.Group).Select(entry => entry.tab.Home!.CommonFolder).ToList();
        var saved = options.Preferences.Current.GroupColors;
        var uses = new int[Preferences.GroupColorCount];
        foreach (var color in groups.Select(folder => ColorOf(saved, folder)).OfType<int>())
        {
            uses[color]++;
        }

        // The colors of the single tabs count too, but only between colors that equally many groups have.
        var single = new bool[Preferences.GroupColorCount];
        foreach (var home in tabs.Where((_, i) => labels[i].Group is null).Select(tab => tab.Home).OfType<TabRepository>())
        {
            if (ColorOf(saved, home.CommonFolder) is { } color)
            {
                single[color] = true;
            }
        }

        var chosen = new Dictionary<string, int>();
        foreach (var folder in groups.Where(folder => ColorOf(saved, folder) is null))
        {
            var color = Enumerable.Range(0, uses.Length).MinBy(number => (uses[number], single[number]));
            uses[color]++;
            chosen[RepositoryPath.Normalize(folder)] = color;
        }

        if (chosen.Count == 0)
        {
            return;
        }

        try
        {
            options.Preferences.Update(current =>
            {
                var colors = new Dictionary<string, int>(current.GroupColors ?? []);
                foreach (var (folder, color) in chosen)
                {
                    colors[folder] = color;
                }

                return current with { GroupColors = colors };
            });
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            // The group has no color until a later change of the tabs can save one.
            log.LogWarning("The group color could not be saved: {Type}", e.GetType().Name);
        }
    }

    private static int? ColorOf(Dictionary<string, int>? colors, string commonFolder) =>
        colors?.Where(pair => RepositoryPath.AreSame(pair.Key, commonFolder)).Select(pair => (int?)pair.Value).FirstOrDefault();

    private static TabPlace Named(RepositoryTab tab, Preferences preferences) => tab.Place with
    {
        GivenName = NameOf(preferences.TabNames, tab.Path),
        GivenProjectName = tab.Home is { } home ? NameOf(preferences.ProjectNames, home.CommonFolder) : null,
    };

    private static string? NameOf(Dictionary<string, string>? names, string folder) =>
        names?.FirstOrDefault(pair => RepositoryPath.AreSame(pair.Key, folder)).Value;

    private static bool SameRepository(RepositoryTab tab, TabRepository? repository) =>
        RepositoryPath.AreSame(tab.Home?.CommonFolder, repository?.CommonFolder);

    private RepositoryTab NewTab(string path) =>
        new(path, PublishAsync, ChangedWithoutSaveAsync, log)
        {
            ChangeSources = options.ChangeSources ?? (location => new FileSystemChangeSource(location)),
            Time = options.TimeProvider,
            OpenSpecPlaceSetting = location => OpenSpecPlace.Setting(options.Preferences.Current, location),
            FolderSources = options.FolderSources ?? (folder => new FileSystemChangeSource([folder])),
        };

    internal async Task<GitClient?> CreateClientAsync(CancellationToken cancellationToken)
    {
        var status = await options.Git.CheckAsync(cancellationToken);
        return status is { Found: true, Path: { } path } ? new GitClient(path, options.GitRunner, options.GitEnvironment) : null;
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

    private Task ChangedWithoutSaveAsync() => SendListAsync(hub.Clients.All);

    private async Task SendListAsync(IClientProxy clients)
    {
        await pushing.WaitAsync();
        try
        {
            await clients.SendAsync(TabsMessage, List());
        }
        finally
        {
            pushing.Release();
        }
    }

    private Task PublishAsync(RepositoryTab tab, IReadOnlyList<string> parts, RepositoryChangeSummary summary) =>
        hub.Clients.All.SendAsync(ChangedMessage, new RepositoryChangedDto(tab.Id, tab.Repository?.Snapshot?.Version ?? 0, parts, summary));

    private static TabDto ToDto(RepositoryTab tab, TabLabel label, Dictionary<string, int>? colors) => new(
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
        tab.Removed?.CanOpenMain ?? false,
        tab.Home is { } home ? ColorOf(colors, home.CommonFolder) : null,
        tab.Home?.MainWorktree,
        label.Renamed);
}
