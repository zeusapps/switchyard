using System.Collections.Concurrent;
using System.Threading.Channels;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Server.Repositories;

/// <summary><c>id</c> is the tab, <c>phase</c> git's own word (<c>Receiving objects</c>), and <c>percent</c> is null when git gives none.</summary>
internal sealed record SyncProgressDto(string Id, string OperationId, string Kind, string Phase, int? Percent);

/// <summary>
/// The end of an operation. <c>outcome</c> is <c>done</c>, <c>upToDate</c>, <c>diverged</c>, <c>rejected</c>, <c>conflicts</c>, <c>failed</c> or <c>cancelled</c>.
/// <c>conflicts</c> (a <c>pullMerge</c> or <c>pullRebase</c> that stopped) reports <c>conflicted</c>, the number of conflicted files; the merge or rebase is in progress then.
/// For <c>rejected</c> and for a finished <c>prepareForcePush</c>, <c>remoteBranch</c> (<c>origin/main</c>) and <c>remoteHash</c> (the hash of that
/// remote-tracking branch, or null) say what to force push against. Only <c>prepareForcePush</c> reports <c>lostCount</c> and
/// <c>lostSubjects</c> (at most five, newest first): the commits of the remote branch that a force push would remove.
/// <c>branch</c> is the local branch that the request named, or null. Only a finished <c>updateAll</c> that got past its fetch reports <c>updated</c>,
/// the names of the branches that moved, and <c>leftOut</c>, the branches that are behind and did not move.
/// </summary>
internal sealed record SyncFinishedDto(string Id, string OperationId, string Kind, string Outcome, string? Message, string? RemoteBranch, string? RemoteHash, int? LostCount, IReadOnlyList<string>? LostSubjects, int? Conflicted, string? Branch, IReadOnlyList<string>? Updated, IReadOnlyList<LeftOutBranch>? LeftOut);

/// <summary>The operation that runs in a repository now, for a client that connects while it runs.</summary>
internal sealed record SyncStateDto(bool Running, string? OperationId, string? Kind);

/// <summary>
/// Decision 1 of step 8: network work starts with a request that answers at once and reports over the live connection, as a draft
/// does. It holds the repository's write queue from its start to its end, so quick writes wait behind it. One runs per repository
/// (all worktrees share it). Nothing it sends or logs holds the user info of a URL.
/// </summary>
public sealed class SyncManager : IHostedService, IDisposable
{
    public const string ProgressMessage = "SyncProgress";
    public const string FinishedMessage = "SyncFinished";

    private static readonly TimeSpan CancelWait = TimeSpan.FromSeconds(5);

    private readonly LocalServerOptions options;
    private readonly IHubContext<AppHub> hub;
    private readonly ILogger log;
    private readonly ConcurrentDictionary<string, ActiveSync> active = new(RepositoryPath.Comparer);

    public SyncManager(LocalServerOptions options, IHubContext<AppHub> hub, RepositoryManager repositories, IHostApplicationLifetime lifetime, ILogger<SyncManager> log)
    {
        this.options = options;
        this.hub = hub;
        this.log = log;
        repositories.TabClosed += CancelFor;
        // Network work ends as soon as the app starts stopping, not only when this object is disposed at the very end.
        lifetime.ApplicationStopping.Register(CancelAll);
    }

    Task IHostedService.StartAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    /// <summary>Cancels what still runs and waits (within the host's shutdown time) until each operation has sent its end.</summary>
    async Task IHostedService.StopAsync(CancellationToken cancellationToken)
    {
        CancelAll();
        var running = active.Values.Select(operation => operation.Task).OfType<Task>().ToArray();
        try
        {
            await Task.WhenAll(running).WaitAsync(cancellationToken);
        }
        catch (Exception e) when (e is OperationCanceledException or TimeoutException)
        {
            // The host's time is up.
        }
    }

    internal static string KindName(SyncKind kind) => kind switch
    {
        SyncKind.Fetch => "fetch",
        SyncKind.Pull => "pull",
        SyncKind.Push => "push",
        SyncKind.ForcePush => "forcePush",
        SyncKind.PrepareForcePush => "prepareForcePush",
        SyncKind.PushTag => "pushTag",
        SyncKind.PullMerge => "pullMerge",
        SyncKind.PullRebase => "pullRebase",
        SyncKind.UpdateAll => "updateAll",
        _ => "deleteRemoteBranch",
    };

    internal static SyncKind? ParseKind(string? name) => name switch
    {
        "fetch" => SyncKind.Fetch,
        "pull" => SyncKind.Pull,
        "push" => SyncKind.Push,
        "forcePush" => SyncKind.ForcePush,
        "prepareForcePush" => SyncKind.PrepareForcePush,
        "pushTag" => SyncKind.PushTag,
        "deleteRemoteBranch" => SyncKind.DeleteRemoteBranch,
        "pullMerge" => SyncKind.PullMerge,
        "pullRebase" => SyncKind.PullRebase,
        "updateAll" => SyncKind.UpdateAll,
        _ => null,
    };

    private static string OutcomeName(SyncOutcomeKind kind) => kind switch
    {
        SyncOutcomeKind.Done => "done",
        SyncOutcomeKind.UpToDate => "upToDate",
        SyncOutcomeKind.Diverged => "diverged",
        SyncOutcomeKind.Rejected => "rejected",
        SyncOutcomeKind.Cancelled => "cancelled",
        SyncOutcomeKind.Conflicts => "conflicts",
        _ => "failed",
    };

    internal SyncStateDto StateOf(RepositoryTab tab) =>
        tab.Repository is { } repository && active.TryGetValue(repository.Location.Key, out var running)
            ? new SyncStateDto(true, running.Id, KindName(running.Kind))
            : new SyncStateDto(false, null, null);

    /// <summary>
    /// Starts the operation and returns its ID. Refuses (<see cref="WriteRefusedException"/>, a 409) when one already runs in the
    /// repository or when the request cannot run now (no remote, no upstream, a name or hash that changed); a request that is not
    /// well formed is an <see cref="ArgumentException"/>. The request's token only covers this call: the operation ends by cancel.
    /// </summary>
    internal async Task<string> StartAsync(RepositoryTab tab, SyncRequest request, CancellationToken cancellationToken)
    {
        var repository = tab.Repository ?? throw new WriteRefusedException("The repository is not open.");
        var operation = new ActiveSync(Guid.NewGuid().ToString("N"), tab.Id, request.Kind);
        if (!active.TryAdd(repository.Location.Key, operation))
        {
            operation.Dispose();
            throw new WriteRefusedException("A network operation is already running in this repository.");
        }

        try
        {
            await repository.CheckSyncAsync(request, cancellationToken);
        }
        catch
        {
            Remove(repository, operation);
            throw;
        }

        log.LogInformation("Sync {OperationId} ({Kind}) started", operation.Id, KindName(request.Kind));
        operation.Task = Task.Run(() => RunAsync(tab, repository, operation, request));
        return operation.Id;
    }

    /// <summary>Cancels the operation and waits until it has ended. False when the repository has no such operation.</summary>
    internal async Task<bool> CancelAsync(RepositoryTab tab, string operationId)
    {
        if (tab.Repository is not { } repository || !active.TryGetValue(repository.Location.Key, out var operation) || operation.Id != operationId)
        {
            return false;
        }

        operation.Cancel();
        try
        {
            if (operation.Task is { } running)
            {
                await running.WaitAsync(CancelWait);
            }
        }
        catch (TimeoutException)
        {
            // The event still follows when git has ended.
        }

        return true;
    }

    private void CancelFor(string tabId)
    {
        foreach (var operation in active.Values.Where(operation => operation.TabId == tabId))
        {
            operation.Cancel();
        }
    }

    private void Remove(OpenRepository repository, ActiveSync operation)
    {
        active.TryRemove(new KeyValuePair<string, ActiveSync>(repository.Location.Key, operation));
        operation.Dispose();
    }

    /// <summary>
    /// Runs the operation in the repository's write queue and sends progress, then exactly one <c>SyncFinished</c>. The repository is
    /// free, and its lists are current, before the final message goes out, so a request that follows it is not refused.
    /// </summary>
    private async Task RunAsync(RepositoryTab tab, OpenRepository repository, ActiveSync operation, SyncRequest request)
    {
        var kind = KindName(request.Kind);
        var messages = Channel.CreateUnbounded<(string Name, object Payload)>();
        var sender = Task.Run(async () =>
        {
            await foreach (var (name, payload) in messages.Reader.ReadAllAsync())
            {
                try
                {
                    await hub.Clients.All.SendAsync(name, payload);
                }
                catch (Exception e)
                {
                    log.LogWarning("Sync {OperationId}: the {Event} message could not be sent: {Kind}", operation.Id, name, e.GetType().Name);
                }
            }
        });
        var throttle = new ProgressThrottle(options.TimeProvider);
        SyncOutcome outcome;
        try
        {
            outcome = await repository.SyncAsync(
                request,
                info =>
                {
                    if (throttle.ShouldSend(info))
                    {
                        messages.Writer.TryWrite((ProgressMessage, new SyncProgressDto(tab.Id, operation.Id, kind, info.Phase, info.Percent)));
                    }
                },
                operation.Token);
        }
        catch (OperationCanceledException) when (operation.Token.IsCancellationRequested)
        {
            outcome = new SyncOutcome(SyncOutcomeKind.Cancelled, "Cancelled.");
        }
        catch (Exception e) when (e is WriteRefusedException or ArgumentException or GitException or System.ComponentModel.Win32Exception or IOException)
        {
            outcome = new SyncOutcome(SyncOutcomeKind.Failed, e.Message);
        }
        catch (Exception e)
        {
            log.LogWarning("Sync {OperationId} failed: {Kind}", operation.Id, e.GetType().Name);
            outcome = new SyncOutcome(SyncOutcomeKind.Failed, "The operation could not be run. Try again.");
        }

        var message = outcome.Message is null ? null : UrlRedactor.Redact(outcome.Message);
        if (outcome.Kind == SyncOutcomeKind.Failed)
        {
            log.LogWarning("Sync {OperationId} ({Kind}) failed: {Message}", operation.Id, kind, message);
        }
        else
        {
            log.LogInformation("Sync {OperationId} ({Kind}) ended: {Outcome}", operation.Id, kind, OutcomeName(outcome.Kind));
        }
        Remove(repository, operation);

        messages.Writer.TryWrite((FinishedMessage, new SyncFinishedDto(tab.Id, operation.Id, kind, OutcomeName(outcome.Kind), message, outcome.RemoteBranch, outcome.RemoteHash, outcome.LostCount, outcome.LostSubjects, outcome.Conflicted, NamedBranchOf(request), outcome.Updated, outcome.LeftOut)));
        messages.Writer.Complete();
        await sender;
    }

    /// <summary>The local branch that a pull or push request named; a delete on a remote and a tag push name something else.</summary>
    private static string? NamedBranchOf(SyncRequest request) =>
        request.Kind is SyncKind.Pull or SyncKind.Push or SyncKind.ForcePush or SyncKind.PrepareForcePush ? request.Branch : null;

    private void CancelAll()
    {
        foreach (var operation in active.Values)
        {
            operation.Cancel();
        }
    }

    public void Dispose() => CancelAll();

    private sealed class ActiveSync(string id, string tabId, SyncKind kind) : IDisposable
    {
        private readonly CancellationTokenSource source = new();

        public string Id { get; } = id;

        public string TabId { get; } = tabId;

        public SyncKind Kind { get; } = kind;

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
                // The operation has ended.
            }
        }

        public void Dispose() => source.Dispose();
    }
}
