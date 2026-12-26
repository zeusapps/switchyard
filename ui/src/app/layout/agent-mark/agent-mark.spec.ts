import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vitest";
import type { AgentSession } from "../../core/repository-types";
import { AgentMark } from "./agent-mark";

const session = (client: string, activity = "working"): AgentSession => ({ name: "login fix", client, activity, reason: null });

/** What the badge shows for these sessions: for each client its picture, or "plain", and whether it has the working mark. */
function badge(...sessions: AgentSession[]) {
  const fixture = TestBed.createComponent(AgentMark);
  fixture.componentRef.setInput("sessions", sessions);
  fixture.detectChanges();
  return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('[data-testid="agent-client"]'), (own) => [
    own.querySelector("img")?.getAttribute("src") ?? (own.querySelector('[data-testid="agent-plain"]') ? "plain" : "nothing"),
    own.querySelector('[data-testid="agent-working"]') ? "working" : "open",
  ]);
}

describe("AgentMark", () => {
  it("is the client's built-in picture with the working mark", () => {
    expect(badge(session("claude"))).toEqual([["agent-pictures/claude.svg", "working"]]);
  });

  it("shows both clients, each with the look of its own sessions", () => {
    expect(badge(session("codex"), session("claude", "idle"))).toEqual([
      ["agent-pictures/claude.svg", "open"],
      ["agent-pictures/openai.svg", "working"],
    ]);
  });

  it("shows one picture for two sessions of one client, with the working mark when one works", () => {
    expect(badge(session("codex", "idle"), session("codex"))).toEqual([["agent-pictures/openai.svg", "working"]]);
  });

  it("has a plain mark for a client that is not known", () => {
    expect(badge(session("other", "idle"))).toEqual([["plain", "open"]]);
  });
});
