using Microsoft.AspNetCore.Builder;
using ZeusApps.Git.Agents;

namespace ZeusApps.Git.Server.Repositories;

internal sealed record AgentSessionDto(string Name, string Client, string Activity, string? Reason);

internal sealed record WorktreeAgentsDto(string Path, IReadOnlyList<AgentSessionDto> Sessions);

/// <summary>Only the worktrees with at least one session.</summary>
internal sealed record AgentSessionsResponse(IReadOnlyList<WorktreeAgentsDto> Worktrees);

/// <summary>The live agent sessions of the worktrees of the open projects, for the badge. A read that never fails.</summary>
internal static class AgentEndpoints
{
    public static void Map(WebApplication app, RepositoryManager manager, AgentSessionReader reader)
    {
        app.MapGet("/api/agents/sessions", async (CancellationToken cancellationToken) =>
        {
            var sessions = await reader.ReadAsync(cancellationToken);
            if (sessions.Count == 0)
            {
                // No git command runs when there is nothing to place.
                return new AgentSessionsResponse([]);
            }

            var worktrees = await manager.ReadProjectWorktreesAsync(cancellationToken);
            return new AgentSessionsResponse([.. AgentSessionReader.ByWorktree(sessions, worktrees)
                .Select(pair => new WorktreeAgentsDto(pair.Key, [.. pair.Value.Select(session => new AgentSessionDto(session.Name, session.Client, session.Activity, session.Reason))]))]);
        });
    }
}
