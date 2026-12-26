import { describe, expect, it } from "vitest";
import { agentLook, sessionLine, workingLine } from "./agent-sessions";
import type { AgentSession } from "./repository-types";

const session = (activity: string, reason: string | null = null, client = "codex", name = "login fix"): AgentSession => ({ name, client, activity, reason });

describe("agent sessions", () => {
  it("has the working look when at least one session works or has background work", () => {
    expect(agentLook([session("working")])).toBe("working");
    expect(agentLook([session("idle"), session("background work")])).toBe("working");
    expect(agentLook([session("idle", "permission"), session("unavailable"), session("pondering")])).toBe("open");
  });

  it("says the name, the client and what the session does", () => {
    expect(sessionLine(session("working"))).toBe("login fix (Codex): works");
    expect(sessionLine(session("background work", "done", "claude"))).toBe("login fix (Claude Code): works");
    expect(sessionLine(session("idle", "permission", "other"))).toBe("login fix (agent): waits for a permission");
    expect(sessionLine(session("idle", "question"))).toContain("waits for an answer");
    expect(sessionLine(session("idle", "done"))).toContain("is done");
    expect(sessionLine(session("idle", "error"))).toContain("had an error");
    expect(sessionLine(session("idle"))).toContain("is idle");
    expect(sessionLine(session("unavailable", "done"))).toContain("cannot be reached");
  });

  it("has a line for a question only for the sessions that work", () => {
    expect(workingLine([session("idle")])).toBeNull();
    expect(workingLine([session("idle"), session("working", null, "claude", "shop")])).toBe("An agent works here now: shop (Claude Code).");
  });
});
