import type { AgentSession } from "./repository-types";

/** Whether an agent works there now: the badge's working look. Every other activity, also one that is not known, is only open. */
export function isWorking(session: AgentSession): boolean {
  return session.activity === "working" || session.activity === "background work";
}

export type AgentLook = "working" | "open";

export function agentLook(sessions: readonly AgentSession[]): AgentLook {
  return sessions.some(isWorking) ? "working" : "open";
}

/** The built-in pictures of the known agents, for the history and the badge. The files are the interface's assets. */
export const AGENT_PICTURES: Readonly<Record<string, string>> = {
  claude: "agent-pictures/claude.svg",
  codex: "agent-pictures/openai.svg",
};

export interface AgentClient {
  client: "claude" | "codex" | "other";
  look: AgentLook;
}

/** The clients that have a session there, each once and in a fixed order, with the look of its own sessions. */
export function agentClients(sessions: readonly AgentSession[]): AgentClient[] {
  return (["claude", "codex", "other"] as const).flatMap((client) => {
    const own = sessions.filter((session) => (session.client === "claude" || session.client === "codex" ? session.client : "other") === client);
    return own.length === 0 ? [] : [{ client, look: agentLook(own) }];
  });
}

export function clientName(client: string): string {
  return client === "claude" ? "Claude Code" : client === "codex" ? "Codex" : "agent";
}

/** What a session does, in the words of the hover text. A wait or an error says more than the activity does. */
export function sessionDoes(session: AgentSession): string {
  if (session.activity === "unavailable") return "cannot be reached";
  switch (session.reason) {
    case "permission":
      return "waits for a permission";
    case "question":
      return "waits for an answer";
    case "error":
      return "had an error";
  }
  if (isWorking(session)) return "works";
  return session.reason === "done" ? "is done" : "is idle";
}

export function sessionLine(session: AgentSession): string {
  return `${session.name} (${clientName(session.client)}): ${sessionDoes(session)}`;
}

/** The line of a question about a worktree, or null when no agent works there. */
export function workingLine(sessions: readonly AgentSession[]): string | null {
  const names = sessions.filter(isWorking).map((session) => `${session.name} (${clientName(session.client)})`);
  return names.length === 0 ? null : `An agent works here now: ${names.join(", ")}.`;
}
