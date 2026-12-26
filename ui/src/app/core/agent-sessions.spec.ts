import { describe, expect, it } from "vitest";
import { agentLook, sessionLine, workingLine } from "./agent-sessions";
import type { AgentSession } from "./repository-types";

const session = (activity: string, reason: string | null = null, client = "codex", name = "login fix"): AgentSession => ({ name, client, activity, reason });

describe("agent sessions", () => {
  it("takes waiting over working and working over open, whatever the activity of the waiting one is", () => {
    expect(agentLook([session("idle"), session("background work")])).toBe("working");
    expect(agentLook([session("working"), session("idle", "question")])).toBe("waiting");
    expect(agentLook([session("background work", "permission")])).toBe("waiting");
    expect(agentLook([session("pondering", "error")])).toBe("waiting");
    expect(agentLook([session("idle", "done"), session("unavailable"), session("pondering")])).toBe("open");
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

  it.each([
    ["question", "waiting", "waits for an answer"],
    ["permission", "waiting", "waits for a permission"],
    ["error", "waiting", "had an error"],
    ["done", "working", "works"],
    [null, "working", "works"],
  ])("lets the reason %s of a working session decide: %s", (reason, look, words) => {
    expect(agentLook([session("working", reason)])).toBe(look);
    expect(sessionLine(session("working", reason))).toBe(`login fix (Codex): ${words}`);
  });

  it("has a line for a question only for the sessions that work", () => {
    expect(workingLine([session("idle")])).toBeNull();
    expect(workingLine([session("idle"), session("working", null, "claude", "shop")])).toBe("An agent works here now: shop (Claude Code).");
    // The line follows the activity, so an agent that asks in the middle of its turn still has it.
    expect(workingLine([session("working", "question")])).toBe("An agent works here now: login fix (Codex).");
  });
});
