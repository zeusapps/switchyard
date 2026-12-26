using System.Text.Json;
using ZeusApps.Git.Drafts;
using ZeusApps.Git.Processes;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Agents;

/// <summary>
/// A live agent session as Bell Tower lists it. <paramref name="Client"/> is <c>claude</c>, <c>codex</c> or <c>other</c>;
/// <paramref name="Activity"/> is Bell Tower's word; <paramref name="Reason"/> is its reason in lower case, or null.
/// </summary>
public sealed record AgentSession(string Client, string Folder, string Name, string Activity, string? Reason);

/// <summary>
/// Reads the live agent sessions with <c>bell-tower list</c>, which only reads. A missing, slow or broken list is an empty list and
/// never an error. One read runs at a time, and its answer is kept for <see cref="Keep"/>. Nothing is written anywhere.
/// </summary>
public sealed class AgentSessionReader(BellTowerEnvironment environment, ProcessRunner? runner = null, TimeProvider? time = null) : IDisposable
{
    /// <summary>A read that takes longer is ended. It is long, because the real command runs git for each session and no action waits for it.</summary>
    public static readonly TimeSpan Limit = TimeSpan.FromSeconds(10);

    public static readonly TimeSpan Keep = TimeSpan.FromSeconds(3);

    private const string UnnamedSession = "Session";

    private readonly ProcessRunner runner = runner ?? new ProcessRunner();
    private readonly TimeProvider time = time ?? TimeProvider.System;
    private readonly CancellationTokenSource closing = new();
    private readonly Lock gate = new();
    private Task<IReadOnlyList<AgentSession>>? read;
    private long readAt;
    private ResolvedProgram? program;

    public Task<IReadOnlyList<AgentSession>> ReadAsync(CancellationToken cancellationToken = default)
    {
        Task<IReadOnlyList<AgentSession>> current;
        lock (gate)
        {
            if (read is null || (read.IsCompleted && time.GetElapsedTime(readAt) >= Keep))
            {
                // The read is shared, so no caller's cancellation ends it.
                read = Task.Run(ReadNowAsync, CancellationToken.None);
            }

            current = read;
        }

        return current.WaitAsync(cancellationToken);
    }

    public void Dispose()
    {
        closing.Cancel();
    }

    private async Task<IReadOnlyList<AgentSession>> ReadNowAsync()
    {
        try
        {
            // A program that was found stays the one until its file is gone. A miss is searched again at the next read.
            if (program is null || !environment.Path.FileExists(program.Path))
            {
                program = await BellTowerLocator.FindAsync(environment, closing.Token);
            }

            if (program is null)
            {
                return [];
            }

            using var limit = new CancellationTokenSource(Limit, time);
            using var ending = CancellationTokenSource.CreateLinkedTokenSource(limit.Token, closing.Token);
            var request = ProgramCommand.Create(program, ["list"], Path.GetDirectoryName(program.Path), search: environment.Path) with { DisableOptionalLocks = true };
            var result = await runner.RunAsync(request, ending.Token);
            return result.ExitCode == 0 ? Parse(result.StandardOutputText) : [];
        }
        catch (Exception e) when (e is not OutOfMemoryException)
        {
            // Another program's output and another program's start: whatever goes wrong, there is no badge and no error.
            return [];
        }
        finally
        {
            lock (gate)
            {
                readAt = time.GetTimestamp();
            }
        }
    }

    /// <summary>
    /// The sessions of the output. An entry without a key or a full folder path is left out, and fields that are not read are ignored.
    /// Output that is not a JSON array throws.
    /// </summary>
    internal static IReadOnlyList<AgentSession> Parse(string output)
    {
        using var document = JsonDocument.Parse(output.TrimStart('\uFEFF'));
        var sessions = new List<AgentSession>();
        foreach (var entry in document.RootElement.EnumerateArray())
        {
            if (entry.ValueKind != JsonValueKind.Object
                || Text(entry, "key") is not { } key
                || Text(entry, "checkout") is not { } folder
                || !Path.IsPathFullyQualified(folder))
            {
                continue;
            }

            var colon = key.IndexOf(':');
            var client = colon < 0 ? "other" : key[..colon] is "claude" or "codex" ? key[..colon] : "other";
            string? name = null;
            if (entry.TryGetProperty("identity", out var identity) && identity.ValueKind == JsonValueKind.Object)
            {
                // "name" is the one that Bell Tower itself shows.
                name = Text(identity, "name") ?? Text(identity, "manualName") ?? Text(identity, "nativeTitle") ?? Text(identity, "defaultName");
            }

            sessions.Add(new AgentSession(client, folder, name ?? UnnamedSession, Text(entry, "activity") ?? string.Empty, Text(entry, "reason")?.ToLowerInvariant()));
        }

        return sessions;
    }

    private static string? Text(JsonElement element, string name) =>
        element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String && value.GetString() is { } text && !string.IsNullOrWhiteSpace(text) ? text : null;

    /// <summary>
    /// Gives each session the worktree whose folder is its folder or the nearest folder above it, by the full paths and without
    /// following a link. A session outside every worktree is dropped.
    /// </summary>
    public static IReadOnlyDictionary<string, IReadOnlyList<AgentSession>> ByWorktree(IReadOnlyList<AgentSession> sessions, IEnumerable<string> worktrees)
    {
        var deepestFirst = worktrees.Distinct(RepositoryPath.Comparer).OrderByDescending(path => RepositoryPath.Normalize(path).Length).ToList();
        var found = new Dictionary<string, List<AgentSession>>(RepositoryPath.Comparer);
        foreach (var session in sessions)
        {
            try
            {
                if (deepestFirst.FirstOrDefault(worktree => RepositoryPath.IsInside(session.Folder, worktree)) is not { } own)
                {
                    continue;
                }

                if (!found.TryGetValue(own, out var list))
                {
                    found[own] = list = [];
                }

                list.Add(session);
            }
            catch (Exception e) when (e is ArgumentException or NotSupportedException or PathTooLongException)
            {
                // A folder that is not a path of this system.
            }
        }

        return found.ToDictionary(pair => pair.Key, pair => (IReadOnlyList<AgentSession>)pair.Value, RepositoryPath.Comparer);
    }
}
