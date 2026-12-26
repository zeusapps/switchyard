import type { AgentSession } from "./repository-types";

/** Whether an agent works there now. An activity that is not known is not work. */
export function isWorking(session: AgentSession): boolean {
  return session.activity === "working" || session.activity === "background work";
}

/** Whether a session waits for the user: it stopped with a question, for a permission or with an error. A session that works never waits. */
export function isWaiting(session: AgentSession): boolean {
  return !isWorking(session) && (session.reason === "question" || session.reason === "permission" || session.reason === "error");
}

export type AgentLook = "working" | "waiting" | "open";

/** The one look for several sessions: waiting wins over working, because a working agent needs nothing from the user. */
export function agentLook(sessions: readonly AgentSession[]): AgentLook {
  if (sessions.some(isWaiting)) return "waiting";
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

/** What a session does, in the words of the hover text. For a session that does not work, a wait or an error says more than the activity. */
export function sessionDoes(session: AgentSession): string {
  if (session.activity === "unavailable") return "cannot be reached";
  // A session that works is never waiting, so the words agree with the look.
  if (isWorking(session)) return "works";
  switch (session.reason) {
    case "permission":
      return "waits for a permission";
    case "question":
      return "waits for an answer";
    case "error":
      return "had an error";
  }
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
