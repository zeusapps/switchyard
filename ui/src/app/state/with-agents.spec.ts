import { TestBed } from "@angular/core/testing";
import { signalStore } from "@ngrx/signals";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RepositoryService } from "../core/repository-service";
import { AGENT_READ_PACE_MS, withAgents } from "./with-agents";

describe("the pace of the list of agent sessions", () => {
  const Store = signalStore(withAgents());
  let focused = true;
  let reads = 0;
  let answer: () => Promise<unknown>;

  beforeEach(() => {
    vi.useFakeTimers();
    focused = true;
    reads = 0;
    answer = async () => ({ worktrees: [{ path: "C:\\work\\Fix-Login\\", sessions: [{ name: "a", client: "codex", activity: "idle", reason: null }] }] });
    vi.spyOn(document, "hasFocus").mockImplementation(() => focused);
    TestBed.configureTestingModule({ providers: [Store, { provide: RepositoryService, useValue: { agentSessions: () => (reads++, answer()) } }] });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function focus(now: boolean): void {
    focused = now;
    window.dispatchEvent(new Event(now ? "focus" : "blur"));
  }

  it("reads at the start, at a slow pace with the focus, not without it, and once when it comes back", async () => {
    const store = TestBed.inject(Store);
    expect(reads).toBe(1);
    await vi.advanceTimersByTimeAsync(AGENT_READ_PACE_MS);
    expect(reads).toBe(2);
    focus(false);
    await vi.advanceTimersByTimeAsync(AGENT_READ_PACE_MS * 3);
    expect(reads).toBe(2);
    focus(true);
    focus(true);
    expect(reads).toBe(3);
    await vi.advanceTimersByTimeAsync(0);
    expect(store.agentsAt("c:/work/fix-login")).toHaveLength(1);
  });

  it("starts no second read while one runs, and shows nothing when a read fails", async () => {
    let fail: (reason: Error) => void = () => undefined;
    answer = () => new Promise((_, reject) => (fail = reject));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const store = TestBed.inject(Store);
    const again = store.loadAgents();
    expect(reads).toBe(1);
    fail(new Error("down"));
    await again;
    expect(store.agents()).toEqual({});
  });
});
