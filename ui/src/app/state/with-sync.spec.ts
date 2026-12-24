import { TestBed } from "@angular/core/testing";
import { signalStore } from "@ngrx/signals";
import { SyncService, SyncStartError } from "../core/sync-service";
import type { SyncFinished, SyncKind, SyncProgress, SyncState } from "../core/repository-types";
import { OUTCOME_SHOWN_MS, QUIET_AFTER_MS, progressText, waitingText, withSync } from "./with-sync";

const Store = signalStore({ providedIn: "root", protectedState: false }, withSync());

class FakeSync {
  starts: unknown[] = [];
  cancels: string[] = [];
  nextStart: () => Promise<string> = async () => "op1";
  current: SyncState = { running: false };
  cancelAnswer = true;
  async start(_id: string, request: unknown) { this.starts.push(request); return this.nextStart(); }
  async state() { return this.current; }
  async cancel(_id: string, operationId: string) { this.cancels.push(operationId); return this.cancelAnswer; }
}

const finished = (overrides: Partial<SyncFinished> = {}): SyncFinished => ({
  id: "a", operationId: "op1", kind: "push", outcome: "done", message: "Pushed.", remoteBranch: null, remoteHash: null, ...overrides,
});
const progress = (overrides: Partial<SyncProgress> = {}): SyncProgress => ({ id: "a", operationId: "op1", kind: "push", phase: "Writing objects", percent: 40, ...overrides });

function setup() {
  const service = new FakeSync();
  TestBed.configureTestingModule({ providers: [{ provide: SyncService, useValue: service }] });
  return { service, store: TestBed.inject(Store) };
}

describe("withSync", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("runs one operation, shows its progress and ends it with a short outcome that goes away", async () => {
    const { store } = setup();
    expect(await store.startSync("a", { kind: "push" })).toBe(true);
    expect(store.syncRuns()["a"]).toMatchObject({ kind: "push", operationId: "op1", phase: null });
    expect(progressText(store.syncRuns()["a"])).toBe("Pushing…");
    store.applySyncProgress(progress());
    expect(progressText(store.syncRuns()["a"])).toBe("Pushing: Writing objects 40%");
    store.applySyncFinished(finished());
    expect(store.syncRuns()["a"]).toBeUndefined();
    expect(store.syncNotes()["a"].text).toBe("Pushed.");
    vi.advanceTimersByTime(OUTCOME_SHOWN_MS);
    expect(store.syncNotes()["a"]).toBeUndefined();
  });

  it("does not start a second operation in a tab", async () => {
    const { store, service } = setup();
    await store.startSync("a", { kind: "fetch" });
    expect(await store.startSync("a", { kind: "pull" })).toBe(false);
    expect(service.starts).toHaveLength(1);
  });

  it("ends the operation when its finish arrives before the 202 answer, and the late answer changes nothing", async () => {
    const { store, service } = setup();
    let answer!: (id: string) => void;
    service.nextStart = () => new Promise<string>((done) => (answer = done));
    const started = store.startSync("a", { kind: "fetch" });
    store.applySyncProgress(progress({ kind: "fetch", operationId: "op9", phase: "Receiving objects", percent: 10 }));
    expect(store.syncRuns()["a"]).toMatchObject({ operationId: "op9", percent: 10 });
    store.applySyncFinished(finished({ kind: "fetch", operationId: "op9", message: "Fetched." }));
    expect(store.syncRuns()["a"]).toBeUndefined();
    answer("op9");
    expect(await started).toBe(true);
    expect(store.syncRuns()["a"]).toBeUndefined();
    expect(store.syncNotes()["a"].text).toBe("Fetched.");
  });

  it("takes the operation ID from the answer when no message came first, and ignores messages of another operation", async () => {
    const { store } = setup();
    await store.startSync("a", { kind: "push" });
    store.applySyncProgress(progress({ operationId: "other", percent: 99 }));
    expect(store.syncRuns()["a"].percent).toBeNull();
    store.applySyncFinished(finished({ operationId: "other" }));
    expect(store.syncRuns()["a"]).toBeDefined();
  });

  it("keeps a refusal as the notice, with the backend's words", async () => {
    const { store, service } = setup();
    service.nextStart = async () => {
      throw new SyncStartError("The branch has no upstream.");
    };
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await store.startSync("a", { kind: "pull" })).toBe(false);
    expect(store.syncRuns()["a"]).toBeUndefined();
    expect(store.notices()["a"]).toEqual({ kind: "message", text: "The branch has no upstream." });
  });

  it("asks the backend when another tab of the repository holds the operation", async () => {
    const { store, service } = setup();
    service.nextStart = async () => {
      throw new SyncStartError("A network operation is already running in this repository.");
    };
    service.current = { running: true, operationId: "op5", kind: "fetch" };
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await store.startSync("a", { kind: "push" });
    await vi.advanceTimersByTimeAsync(0);
    expect(store.syncRuns()["a"]).toMatchObject({ kind: "fetch", operationId: "op5" });
    service.current = { running: false };
    await store.readSync("a");
    expect(store.syncRuns()["a"]).toBeUndefined();
  });

  it("turns each outcome into a note or a notice, and a rejected push keeps what the force-push question needs", async () => {
    const { store } = setup();
    await store.startSync("a", { kind: "pull" });
    store.applySyncFinished(finished({ kind: "pull", outcome: "diverged", message: "The branch has diverged." }));
    expect(store.notices()["a"]).toEqual({ kind: "diverged", text: "The branch has diverged." });
    await store.startSync("a", { kind: "push" });
    expect(store.notices()["a"]).toBeUndefined();
    store.applySyncFinished(finished({ outcome: "rejected", message: "rejected", remoteBranch: "origin/main", remoteHash: "c".repeat(40) }));
    expect(store.notices()["a"]).toMatchObject({ kind: "rejected", remoteBranch: "origin/main", remoteHash: "c".repeat(40) });
    store.dismissNotice("a");
    expect(store.notices()["a"]).toBeUndefined();
    await store.startSync("a", { kind: "fetch" });
    store.applySyncFinished(finished({ kind: "fetch", outcome: "cancelled", message: null }));
    expect(store.syncNotes()["a"].text).toBe("Cancelled.");
  });

  it("keeps the result of the check before a force push for the question, once, and shows no note for it", async () => {
    const { store } = setup();
    await store.startSync("a", { kind: "prepareForcePush" });
    store.applySyncFinished(finished({ kind: "prepareForcePush", message: null, remoteBranch: "origin/main", remoteHash: "d".repeat(40), lostCount: 7, lostSubjects: ["One", "Two"] }));
    expect(store.syncNotes()["a"]).toBeUndefined();
    expect(store.takePreparedForcePush("a")).toEqual({ remoteBranch: "origin/main", remoteHash: "d".repeat(40), lostCount: 7, lostSubjects: ["One", "Two"], newBranch: false });
    expect(store.takePreparedForcePush("a")).toBeNull();
  });

  it("carries a push to a new branch through the rejected notice to the prepared force push", async () => {
    const { store } = setup();
    await store.startSync("a", { kind: "push", newBranch: true, upstream: "origin/develop" });
    store.applySyncFinished(finished({ outcome: "rejected", message: "rejected", remoteBranch: "origin/feature/x", remoteHash: null }));
    expect(store.notices()["a"]).toMatchObject({ kind: "rejected", newBranch: true });
    await store.startSync("a", { kind: "prepareForcePush", newBranch: true });
    store.applySyncFinished(finished({ kind: "prepareForcePush", message: null, remoteBranch: "origin/feature/x", remoteHash: "d".repeat(40) }));
    expect(store.takePreparedForcePush("a")).toMatchObject({ remoteBranch: "origin/feature/x", newBranch: true });
    await store.startSync("a", { kind: "push" });
    store.applySyncFinished(finished({ outcome: "rejected", message: "rejected", remoteBranch: "origin/develop", remoteHash: null }));
    expect(store.notices()["a"]).not.toHaveProperty("newBranch");
  });

  it.each([
    ["the user dismisses the notice", (store: ReturnType<typeof setup>["store"]) => store.dismissNotice("a")],
    ["a branch action clears the notice", (store: ReturnType<typeof setup>["store"]) => store.setNotice("a", null)],
  ])("keeps the new-branch choice of the request when %s while the check runs", async (_, clear) => {
    const { store } = setup();
    await store.startSync("a", { kind: "push", newBranch: true, upstream: "origin/develop" });
    store.applySyncFinished(finished({ outcome: "rejected", message: "rejected", remoteBranch: "origin/feature/x", remoteHash: null }));
    await store.startSync("a", { kind: "prepareForcePush", newBranch: true });
    clear(store);
    expect(store.notices()["a"]).toBeUndefined();
    store.applySyncFinished(finished({ kind: "prepareForcePush", message: null, remoteBranch: "origin/feature/x", remoteHash: "d".repeat(40) }));
    expect(store.takePreparedForcePush("a")).toMatchObject({ remoteBranch: "origin/feature/x", newBranch: true });
  });

  it("shows a failed check as a notice and prepares nothing", async () => {
    const { store } = setup();
    await store.startSync("a", { kind: "prepareForcePush" });
    store.applySyncFinished(finished({ kind: "prepareForcePush", outcome: "failed", message: "Could not read the remote." }));
    expect(store.notices()["a"]).toEqual({ kind: "message", text: "Could not read the remote." });
    expect(store.takePreparedForcePush("a")).toBeNull();
  });

  it("cancels by the operation ID, and cancels at once when the answer was late", async () => {
    const { store, service } = setup();
    await store.startSync("a", { kind: "fetch" });
    await store.cancelSync("a");
    expect(service.cancels).toEqual(["op1"]);
    expect(store.syncRuns()["a"].cancelling).toBe(true);

    let answer!: (id: string) => void;
    service.nextStart = () => new Promise<string>((done) => (answer = done));
    store.applySyncFinished(finished({ kind: "fetch", outcome: "cancelled" }));
    const started = store.startSync("a", { kind: "pull" });
    await store.cancelSync("a");
    answer("op2");
    await started;
    expect(service.cancels).toEqual(["op1", "op2"]);
  });

  it("sends the cancel when the operation ID came from a progress message before the 202 answer, and only once", async () => {
    const { store, service } = setup();
    let answer!: (id: string) => void;
    service.nextStart = () => new Promise<string>((done) => (answer = done));
    const started = store.startSync("a", { kind: "push" });
    await store.cancelSync("a");
    expect(service.cancels).toEqual([]);
    store.applySyncProgress(progress({ operationId: "op9" }));
    await vi.advanceTimersByTimeAsync(0);
    expect(service.cancels).toEqual(["op9"]);
    answer("op9");
    await started;
    expect(service.cancels).toEqual(["op9"]);
  });

  it("shows a tab that adopted the operation through the backend its progress and its end", async () => {
    const { store, service } = setup();
    service.current = { running: true, operationId: "op5", kind: "fetch" };
    await store.readSync("b");
    expect(store.syncRuns()["b"]).toMatchObject({ kind: "fetch", operationId: "op5" });
    store.applySyncProgress(progress({ id: "a", operationId: "op5", kind: "fetch", phase: "Receiving objects", percent: 20 }));
    expect(store.syncRuns()["b"]).toMatchObject({ phase: "Receiving objects", percent: 20 });
    store.applySyncFinished(finished({ id: "a", operationId: "op5", kind: "fetch", message: "Fetched." }));
    expect(store.syncRuns()["b"]).toBeUndefined();
    expect(store.syncNotes()["b"].text).toBe("Fetched.");
    expect(store.notices()["b"]).toBeUndefined();
  });

  it("keeps the rejected notice while the force push is prepared, until it is acted on", async () => {
    const { store } = setup();
    await store.startSync("a", { kind: "push" });
    store.applySyncFinished(finished({ outcome: "rejected", message: "rejected", remoteBranch: "origin/main", remoteHash: "c".repeat(40) }));
    await store.startSync("a", { kind: "prepareForcePush" });
    store.applySyncFinished(finished({ kind: "prepareForcePush", message: null, remoteBranch: "origin/main", remoteHash: "c".repeat(40), lostCount: 1, lostSubjects: ["One"] }));
    expect(store.notices()["a"]).toMatchObject({ kind: "rejected" });
    expect(store.takePreparedForcePush("a")).not.toBeNull();
    expect(store.notices()["a"]).toMatchObject({ kind: "rejected" });
    await store.startSync("a", { kind: "forcePush", lease: "c".repeat(40) });
    expect(store.notices()["a"]).toBeUndefined();
  });

  it("says that git may be waiting for a sign-in after five seconds without progress, and progress clears it", async () => {
    const { store } = setup();
    await store.startSync("a", { kind: "push" });
    vi.advanceTimersByTime(QUIET_AFTER_MS - 1);
    expect(store.syncRuns()["a"].quiet).toBe(false);
    vi.advanceTimersByTime(1);
    expect(store.syncRuns()["a"].quiet).toBe(true);
    store.applySyncProgress(progress());
    expect(store.syncRuns()["a"].quiet).toBe(false);
  });

  it("names what a waiting write waits for", () => {
    const kinds: [SyncKind, string][] = [["push", "Waiting for push…"], ["forcePush", "Waiting for push…"], ["fetch", "Waiting for fetch…"], ["pull", "Waiting for pull…"]];
    for (const [kind, text] of kinds) expect(waitingText(kind)).toBe(text);
  });

  it("offers Pull and merge, and Pull and rebase, in the notice of a diverged pull, and says a stop on conflicts on the status bar only", async () => {
    const { store } = setup();
    await store.startSync("a", { kind: "pullMerge" });
    expect(progressText(store.syncRuns()["a"])).toBe("Pulling and merging…");
    expect(waitingText("pullRebase")).toBe("Waiting for pull…");
    store.applySyncFinished(finished({ kind: "pullMerge", outcome: "conflicts", message: null, conflicted: 2 }));
    expect(store.notices()["a"]).toBeUndefined();
    expect(store.syncNotes()["a"]).toEqual({ kind: "pullMerge", text: "Stopped on 2 conflicted files." });
    await store.startSync("a", { kind: "pullRebase" });
    store.applySyncFinished(finished({ operationId: "op1", kind: "pullRebase", outcome: "conflicts", message: null, conflicted: 1 }));
    expect(store.syncNotes()["a"].text).toBe("Stopped on 1 conflicted file.");
  });
});

describe("the end of work on a named branch and of Update all", () => {
  it("names the branch in the status bar and in the notice, and keeps what a force push needs", async () => {
    const { store } = setup();
    const named = { branch: "feature", hash: "h", upstream: "origin/feature" };
    await store.startSync("a", { kind: "pull", ...named });
    store.applySyncFinished(finished({ kind: "pull", outcome: "upToDate", message: "Already up to date.", branch: "feature" }));
    expect(store.syncNotes()["a"].text).toBe("feature: Already up to date.");
    await store.startSync("a", { kind: "pull", ...named });
    store.applySyncFinished(finished({ kind: "pull", outcome: "diverged", message: "The branch 'feature' has diverged from origin/feature and was not moved.", branch: "feature" }));
    expect(store.notices()["a"]).toEqual({ kind: "diverged", text: "The branch 'feature' has diverged from origin/feature and was not moved.", branch: "feature" });
    await store.startSync("a", { kind: "push", ...named });
    store.applySyncFinished(finished({ outcome: "rejected", message: "rejected (fetch first)", branch: "feature" }));
    expect(store.notices()["a"]).toMatchObject({ kind: "rejected", branch: "feature", text: "feature: rejected (fetch first)" });
    await store.startSync("a", { kind: "prepareForcePush", ...named });
    store.applySyncFinished(finished({ kind: "prepareForcePush", branch: "feature" }));
    expect(store.takePreparedForcePush("a")?.named).toEqual(named);
  });

  it("says how many branches Update all moved and keeps the ones left out in a notice", async () => {
    const { store } = setup();
    const leftOut = [{ branch: "feature/b", reason: "diverged" as const, message: "It has diverged from its upstream.", worktree: null }];
    await store.startSync("a", { kind: "updateAll" });
    store.applySyncFinished(finished({ kind: "updateAll", message: "Updated 1 branch.", updated: ["feature/a"], leftOut }));
    expect(store.syncNotes()["a"].text).toBe("Updated 1 branch.");
    expect(store.notices()["a"]).toEqual({ kind: "leftOut", text: "Not updated:", leftOut });
    await store.startSync("a", { kind: "updateAll" });
    store.applySyncFinished(finished({ kind: "updateAll", outcome: "upToDate", message: "All branches are up to date.", updated: [], leftOut: [] }));
    expect(store.notices()["a"]).toBeUndefined();
  });
});
