using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Logging.Abstractions;
using ZeusApps.Git.Processes;
using ZeusApps.Git.Server;
using ZeusApps.Git.Server.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>The interface applies the last tab list that arrives, so no older list may be sent after a newer one.</summary>
public sealed class TabListOrderTests
{
    [Fact]
    public async Task A_slow_send_of_an_older_list_does_not_arrive_after_a_newer_one()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base");
        using var other = new GitTestRepo();
        other.Commit("base");
        using var folder = new TempFolder();
        var git = new GitVersionCheck(new GitLocator(), new ProcessRunner());
        var options = new LocalServerOptions(new PreferencesStore(folder.File("preferences.json")), git) { GitEnvironment = repo.BaseEnvironment() };
        var hub = new HeldHub();
        using var repositories = new RepositoryManager(options, hub, NullLogger<RepositoryManager>.Instance);
        await repositories.OpenAsync(repo.Path);
        var first = repositories.List().ActiveId!;
        await repositories.OpenAsync(other.Path);
        var second = repositories.List().ActiveId!;
        // Nothing of the tabs' own first reads is left to send.
        foreach (var id in new[] { first, second })
        {
            var tab = repositories.Find(id)!;
            await tab.GetSnapshotAsync(CancellationToken.None);
            await tab.WhenIdleAsync();
        }

        for (var tries = 0; repositories.List().Tabs.Any(tab => tab.ChangedFiles is null); tries++)
        {
            Assert.True(tries < 500, "The tabs were not marked.");
            await Task.Delay(20);
        }

        var release = hub.HoldNext();
        var older = repositories.ActivateAsync(first);
        var newer = repositories.ActivateAsync(second);
        // Without the lock the newer list arrives during this time; with it, it waits for the older one.
        await Task.WhenAny(newer, Task.Delay(500));
        release.SetResult();
        await Task.WhenAll(older, newer);

        Assert.Equal(second, hub.Delivered[^1].ActiveId);
    }

    /// <summary>A live connection that records the lists in the order in which they arrive, and can hold one back.</summary>
    private sealed class HeldHub : IHubContext<AppHub>, IHubClients, IClientProxy
    {
        private readonly List<TabListDto> delivered = [];
        private TaskCompletionSource? hold;

        public IReadOnlyList<TabListDto> Delivered
        {
            get
            {
                lock (delivered)
                {
                    return [.. delivered];
                }
            }
        }

        public TaskCompletionSource HoldNext() => hold = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public async Task SendCoreAsync(string method, object?[] args, CancellationToken cancellationToken = default)
        {
            if (method != RepositoryManager.TabsMessage)
            {
                return;
            }

            if (Interlocked.Exchange(ref hold, null) is { } held)
            {
                await held.Task;
            }

            lock (delivered)
            {
                delivered.Add((TabListDto)args[0]!);
            }
        }

        public IHubClients Clients => this;

        public IGroupManager Groups => throw new NotSupportedException();

        public IClientProxy All => this;

        public IClientProxy AllExcept(IReadOnlyList<string> excludedConnectionIds) => this;

        public IClientProxy Client(string connectionId) => this;

        IClientProxy IHubClients<IClientProxy>.Clients(IReadOnlyList<string> connectionIds) => this;

        public IClientProxy Group(string groupName) => this;

        public IClientProxy GroupExcept(string groupName, IReadOnlyList<string> excludedConnectionIds) => this;

        IClientProxy IHubClients<IClientProxy>.Groups(IReadOnlyList<string> groupNames) => this;

        public IClientProxy User(string userId) => this;

        public IClientProxy Users(IReadOnlyList<string> userIds) => this;
    }
}
