using System.Collections.Concurrent;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Logging;
using ZeusApps.Git.Drafts;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Server.Repositories;

/// <summary>What the server needs to find and run the clients. Tests replace the members; the defaults are the real clients.</summary>
public sealed record DraftOptions
{
    public IReadOnlyList<IDraftClient>? Clients { get; init; }

    public ProgramSearchEnvironment? Search { get; init; }

    /// <summary>The folder under which a draft's empty working folder is made. Null is the system temporary folder.</summary>
    public string? TemporaryRoot { get; init; }

    public TimeSpan Timeout { get; init; } = DraftRunner.DefaultTimeout;
}

internal sealed record DraftReadyDto(string Id, string DraftId, string Summary, string Description);

internal sealed record DraftFailedDto(string Id, string DraftId, string Message);

internal sealed record DraftCancelledDto(string Id, string DraftId);

/// <summary>A draft was not started. The message is shown to the user as it is.</summary>
internal sealed record DraftRefusal(string Message);

/// <summary>
/// Decision 3: a draft starts with a request that answers at once and reports over the live connection. One draft runs per tab. A
/// draft reads the repository and writes nothing, so it does not wait in the write queue. Nothing the client says is logged.
/// </summary>
public sealed class DraftManager : IDisposable
{
    public const string ReadyMessage = "DraftReady";
    public const string FailedMessage = "DraftFailed";
    public const string CancelledMessage = "DraftCancelled";

    private static readonly TimeSpan CancelWait = TimeSpan.FromSeconds(5);

    private readonly LocalServerOptions options;
    private readonly IHubContext<AppHub> hub;
    private readonly ILogger log;
    private readonly DraftRunner runner;
    private readonly TimeSpan timeout;
    private readonly ConcurrentDictionary<string, ActiveDraft> active = new();

    public DraftManager(LocalServerOptions options, IHubContext<AppHub> hub, RepositoryManager repositories, ILogger<DraftManager> log)
    {
        this.options = options;
        this.hub = hub;
        this.log = log;
        var drafts = options.Drafts ?? new DraftOptions();
        Clients = new DraftClientService(drafts.Clients, new ProgramLocator(drafts.Search));
        timeout = drafts.Timeout;
        var root = drafts.TemporaryRoot;
        runner = new DraftRunner(temporaryRoot: root is null ? null : () => root, search: drafts.Search);
        repositories.TabClosed += CancelFor;
    }

    public DraftClientService Clients { get; }

    /// <summary>The client that a draft uses: the user's choice, or the first one installed. Null when none is.</summary>
    internal DraftClientStatus? Selected(IReadOnlyList<DraftClientStatus> statuses)
    {
        var chosen = options.Preferences.Current.DraftClient;
        return Clients.Find(chosen) is { } client
            ? statuses.FirstOrDefault(status => status.Id == client.Id)
            : statuses.FirstOrDefault(status => status.Installed);
    }

    internal async Task<(string? DraftId, DraftRefusal? Refusal)> StartAsync(RepositoryTab tab, bool amend, CancellationToken cancellationToken, DraftKind kind = DraftKind.Commit)
    {
        var statuses = await Clients.GetAsync(cancellationToken);
        var selected = Selected(statuses);
        if (selected is not { Usable: true })
        {
            // The user may have installed or signed in since the last look.
            statuses = await Clients.RefreshAsync(cancellationToken);
            selected = Selected(statuses);
        }

        if (selected is null)
        {
            return (null, new DraftRefusal("No AI client was found. " + string.Join(' ', Clients.Clients.Select(client => client.InstallHint))));
        }

        if (!selected.Usable)
        {
            return (null, new DraftRefusal(selected.Message ?? selected.Name + " cannot be used."));
        }

        var client = Clients.Find(selected.Id)!;
        var program = await Clients.FindProgramAsync(client, cancellationToken);
        if (program is null)
        {
            return (null, new DraftRefusal(client.InstallHint));
        }

        var draft = new ActiveDraft(Guid.NewGuid().ToString("N"));
        if (!active.TryAdd(tab.Id, draft))
        {
            draft.Dispose();
            return (null, new DraftRefusal("A draft is already running in this tab."));
        }

        log.LogInformation("Draft {DraftId} started with {Client}", draft.Id, client.Id);
        draft.Task = Task.Run(() => RunAsync(tab, draft, client, program, amend, kind));
        return (draft.Id, null);
    }

    /// <summary>Cancels the draft and waits until its process has ended. False when the tab has no such draft.</summary>
    internal async Task<bool> CancelAsync(string tabId, string draftId)
    {
        if (!active.TryGetValue(tabId, out var draft) || draft.Id != draftId)
        {
            return false;
        }

        draft.Cancel();
        try
        {
            if (draft.Task is { } running)
            {
                await running.WaitAsync(CancelWait);
            }
        }
        catch (TimeoutException)
        {
            // The event still follows when the process ends.
        }

        return true;
    }

    private void CancelFor(string tabId)
    {
        if (active.TryGetValue(tabId, out var draft))
        {
            draft.Cancel();
        }
    }

    /// <summary>
    /// Runs the draft and sends exactly one final event: ready, cancelled or failed. The tab is freed before the event goes out, so a
    /// start that follows the event is not refused. A failure's message is ours and holds no exception text, path or account detail.
    /// </summary>
    private async Task RunAsync(RepositoryTab tab, ActiveDraft draft, IDraftClient client, ResolvedProgram program, bool amend, DraftKind draftKind)
    {
        var started = TimeProvider.System.GetTimestamp();
        string name;
        object final;
        var refresh = false;
        try
        {
            var repository = tab.Repository ?? throw new DraftException(DraftFailureKind.Failed, "The repository is not open.");
            var current = options.Preferences.Current;

            // The time limit covers reading the changes too, not only the client.
            using var inputLimit = CancellationTokenSource.CreateLinkedTokenSource(draft.Token);
            inputLimit.CancelAfter(timeout);
            DraftInput input;
            try
            {
                input = draftKind == DraftKind.Stash
                    ? await repository.ReadStashDraftInputAsync(inputLimit.Token)
                    : await repository.ReadDraftInputAsync(
                        new DraftInputRequest(amend, current.DraftInstructions, InstructionsOf(current, repository.Location)),
                        inputLimit.Token);
            }
            catch (OperationCanceledException) when (!draft.Token.IsCancellationRequested)
            {
                throw new DraftException(DraftFailureKind.TimedOut, $"{client.Name} took longer than {timeout.TotalMinutes:0.##} minutes. Try again.");
            }

            var answer = await runner.RunAsync(client, program, input.Text, timeout, draft.Token);

            // A stash message is one short line, whatever more the client wrote.
            var (summary, description) = draftKind == DraftKind.Stash ? (DraftText.StashLine(answer.Text), string.Empty) : DraftText.Split(answer.Text);

            // A cancel that came after the answer was read still wins: the box stays as it was.
            draft.Token.ThrowIfCancellationRequested();
            log.LogInformation("Draft {DraftId} finished in {Seconds:0.0} s", draft.Id, TimeProvider.System.GetElapsedTime(started).TotalSeconds);
            (name, final) = (ReadyMessage, new DraftReadyDto(tab.Id, draft.Id, summary, description));
        }
        catch (OperationCanceledException) when (draft.Token.IsCancellationRequested)
        {
            log.LogInformation("Draft {DraftId} was cancelled", draft.Id);
            (name, final) = (CancelledMessage, new DraftCancelledDto(tab.Id, draft.Id));
        }
        catch (Exception e)
        {
            var kind = (e as DraftException)?.Kind;
            log.LogWarning("Draft {DraftId} failed: {Kind}", draft.Id, kind?.ToString() ?? e.GetType().Name);
            var message = e switch
            {
                DraftException => e.Message,
                GitException or System.ComponentModel.Win32Exception or IOException => draftKind == DraftKind.Stash ? "The changes could not be read. Try again." : "The staged changes could not be read. Try again.",
                _ => "The draft could not be made. Try again.",
            };
            (name, final) = (FailedMessage, new DraftFailedDto(tab.Id, draft.Id, message));

            // The client may have been removed or signed out: look again the next time the interface asks.
            refresh = kind is DraftFailureKind.Failed or null;
        }

        active.TryRemove(new KeyValuePair<string, ActiveDraft>(tab.Id, draft));
        draft.Dispose();
        try
        {
            await hub.Clients.All.SendAsync(name, final);
        }
        catch (Exception e)
        {
            log.LogWarning("Draft {DraftId}: the {Event} event could not be sent: {Kind}", draft.Id, name, e.GetType().Name);
        }

        if (refresh)
        {
            _ = Clients.RefreshAsync().ContinueWith(_ => { }, TaskScheduler.Default);
        }
    }

    internal static string? InstructionsOf(Preferences preferences, RepositoryLocation location) =>
        (preferences.DraftInstructionsByRepository ?? []).FirstOrDefault(pair => RepositoryPath.AreSame(pair.Key, location.CommonFolder)).Value;

    internal string? GetRepositoryInstructions(RepositoryTab tab) => InstructionsOf(options.Preferences.Current, tab.Repository!.Location);

    internal void SetRepositoryInstructions(RepositoryTab tab, string text)
    {
        var location = tab.Repository!.Location;
        options.Preferences.Update(current =>
        {
            var all = (current.DraftInstructionsByRepository ?? []).Where(pair => !RepositoryPath.AreSame(pair.Key, location.CommonFolder)).ToDictionary(pair => pair.Key, pair => pair.Value);
            if (text.Trim().Length > 0)
            {
                all[RepositoryPath.Normalize(location.CommonFolder)] = text;
            }

            return current with { DraftInstructionsByRepository = all };
        });
    }

    public void Dispose()
    {
        foreach (var draft in active.Values)
        {
            draft.Cancel();
        }
    }

    private sealed class ActiveDraft(string id) : IDisposable
    {
        private readonly CancellationTokenSource source = new();

        public string Id { get; } = id;

        public Task? Task { get; set; }

        public CancellationToken Token => source.Token;

        public void Cancel()
        {
            try
            {
                source.Cancel();
            }
            catch (ObjectDisposedException)
            {
                // The draft has ended.
            }
        }

        public void Dispose() => source.Dispose();
    }
}
