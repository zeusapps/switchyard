import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vitest";
import type { AgentSession } from "../../core/repository-types";
import { AgentMark } from "./agent-mark";

const session = (client: string, activity = "working", reason: string | null = null): AgentSession => ({ name: "login fix", client, activity, reason });

/** What the badge shows for these sessions: for each client its picture, or "plain", its look, and whether it has the waiting mark. */
function badge(...sessions: AgentSession[]) {
  const fixture = TestBed.createComponent(AgentMark);
  fixture.componentRef.setInput("sessions", sessions);
  fixture.detectChanges();
  return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('[data-testid="agent-client"]'), (own) => [
    own.querySelector("img")?.getAttribute("src") ?? (own.querySelector('[data-testid="agent-plain"]') ? "plain" : "nothing"),
    own.getAttribute("data-look"),
    own.querySelector('[data-testid="agent-waiting"]') ? "mark" : "no mark",
  ]);
}

const CLAUDE = "agent-pictures/claude.svg";
const CODEX = "agent-pictures/openai.svg";

describe("AgentMark", () => {
  it("is the client's built-in picture with the working look", () => {
    expect(badge(session("claude"))).toEqual([[CLAUDE, "working", "no mark"]]);
    expect(badge(session("claude", "background work"))).toEqual([[CLAUDE, "working", "no mark"]]);
  });

  it.each(["permission", "question", "error"])("has the mark for a session that stopped with: %s", (reason) => {
    expect(badge(session("claude", "idle", reason))).toEqual([[CLAUDE, "waiting", "mark"]]);
  });

  it("has the mark for a session that asks while it works or has background work", () => {
    expect(badge(session("claude", "working", "question"))).toEqual([[CLAUDE, "waiting", "mark"]]);
    expect(badge(session("claude", "background work", "permission"))).toEqual([[CLAUDE, "waiting", "mark"]]);
  });

  it("is the picture alone for a session that is done or idle, or does something unknown", () => {
    for (const own of [session("claude", "idle", "done"), session("claude", "idle"), session("claude", "pondering")]) {
      expect(badge(own)).toEqual([[CLAUDE, "open", "no mark"]]);
    }
  });

  it("shows both clients, each with the look of its own sessions", () => {
    expect(badge(session("codex"), session("claude", "idle"))).toEqual([
      [CLAUDE, "open", "no mark"],
      [CODEX, "working", "no mark"],
    ]);
  });

  it("shows one picture for two sessions of one client: working over open, waiting over working", () => {
    expect(badge(session("codex", "idle", "done"), session("codex"))).toEqual([[CODEX, "working", "no mark"]]);
    expect(badge(session("codex"), session("codex", "idle", "question"))).toEqual([[CODEX, "waiting", "mark"]]);
  });

  it("has a plain mark with the same three looks for a client that is not known", () => {
    expect(badge(session("other", "idle"))).toEqual([["plain", "open", "no mark"]]);
    expect(badge(session("other"))).toEqual([["plain", "working", "no mark"]]);
    expect(badge(session("other", "idle", "error"))).toEqual([["plain", "waiting", "mark"]]);
  });
});
