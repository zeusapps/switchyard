import { TestBed } from "@angular/core/testing";
import { signalStore, signalStoreFeature, withMethods } from "@ngrx/signals";
import { ConflictMarkersError, RepositoryService, WriteError } from "../core/repository-service";
import type { IntegrationOptions, OperationInfo } from "../core/repository-types";
import { fakeService, noOperation } from "./fake-repository-service";
import type { RepoNotice } from "./with-sync";
import { withIntegration } from "./with-integration";

const notices: Record<string, RepoNotice | null> = {};
const Store = signalStore(
  { providedIn: "root", protectedState: false },
  signalStoreFeature(withMethods(() => ({ setNotice: (id: string, notice: RepoNotice | null) => void (notices[id] = notice) }))),
  withIntegration(),
);

const choice = (available = true) => ({ available, branch: "main", checkedOutHere: true, worktree: null });
const options = (overrides: Partial<IntegrationOptions> = {}): IntegrationOptions => ({
  source: "feature", sourceHash: "a", sourceIsRemote: false, target: "main", targetHash: "b", targetIsRemote: false, contained: false, canFastForward: false,
  pushedCommits: 0, sourceCommits: 2, targetCommits: 0, sourceMerges: 0, keptCommits: 0, forcePush: false, fastForward: choice(false), merge: choice(), rebase: choice(), ...overrides,
});
const merging: OperationInfo = { kind: "merge", source: "feature", target: "main", hash: "a", step: null, total: null, conflicted: 2 };

function setup(overrides: Partial<ReturnType<typeof fakeService>> = {}) {
  for (const key of Object.keys(notices)) delete notices[key];
  const service = fakeService(overrides);
  TestBed.configureTestingModule({ providers: [{ provide: RepositoryService, useValue: service }] });
  return { service, store: TestBed.inject(Store) };
}

describe("withIntegration", () => {
  it("keeps a merge that stopped on conflicts as an operation, not as a failure, and reads it again after the write", async () => {
    let reads = 0;
    const { store } = setup({ integrate: async () => ({ state: "conflicts", conflicted: 2 }), operation: async () => (reads++ === 0 ? merging : noOperation) });
    const result = await store.integrate("a", { action: "merge", source: "feature", sourceHash: "a", target: "main", targetHash: "b" });
    expect(result).toEqual({ state: "conflicts", conflicted: 2 });
    expect(notices["a"]).toBeNull();
    await vi.waitFor(() => expect(store.operations()["a"]).toEqual(merging));
    expect(store.integrating()["a"]).toBeUndefined();
  });

  it("keeps the backend's words of a refusal as the tab's notice and answers null", async () => {
    const { store } = setup({ integrate: async () => Promise.reject(new WriteError("The branches changed; look again.")) });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await store.integrate("a", { action: "merge", source: "f", sourceHash: "a", target: "m", targetHash: "b" })).toBeNull();
    expect(notices["a"]).toEqual({ kind: "message", text: "The branches changed; look again." });
    expect(store.integrating()["a"]).toBeUndefined();
  });

  it("reads the operation and forgets one that ended", async () => {
    let current: OperationInfo = merging;
    const { store } = setup({ operation: async () => current });
    await store.loadOperation("a");
    expect(store.operations()["a"]).toEqual(merging);
    current = noOperation;
    await store.loadOperation("a");
    expect(store.operations()["a"]).toBeNull();
    store.dropOperation("a");
    expect("a" in store.operations()).toBe(false);
  });

  it("answers markers when a file still has them, so the caller can ask and send it again with force", async () => {
    const calls: boolean[] = [];
    const { store } = setup({
      markResolved: async (_id, _path, force) => {
        calls.push(force);
        if (!force) throw new ConflictMarkersError("The file still contains conflict markers.");
      },
    });
    expect(await store.markResolved("a", "x.txt", false)).toEqual({ ask: "The file still contains conflict markers.", markers: true });
    expect(notices["a"] ?? null).toBeNull();
    expect(await store.markResolved("a", "x.txt", true)).toBe("done");
    expect(calls).toEqual([false, true]);
  });

  it("shows a refusal to open a file as the notice, and reads the menu options of a branch against the checked-out one", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const asked: string[] = [];
    const { store } = setup({
      openInEditor: async () => Promise.reject(new WriteError("This file type would run, not open. Open it from your editor.")),
      integration: async (_id, source, target) => (asked.push(`${source}>${target}`), options({ source, target })),
    });
    await store.openInEditor("a", "run.exe");
    expect(notices["a"]).toEqual({ kind: "message", text: "This file type would run, not open. Open it from your editor." });
    await store.loadBranchMenu("a", "feature", "main");
    expect(asked.sort()).toEqual(["feature>main", "main>feature"]);
    expect(store.branchMenu()?.intoHead?.source).toBe("feature");
    expect(store.branchMenu()?.headOnto?.source).toBe("main");
    store.clearBranchMenu();
    expect(store.branchMenu()).toBeNull();
  });
});
