import { TestBed } from "@angular/core/testing";
import { signalStore } from "@ngrx/signals";
import { RepositoryService } from "../core/repository-service";
import { References } from "../core/repository-types";
import { FakeService, fakeService } from "./fake-repository-service";
import { withReferences } from "./with-references";
import { withSearch } from "./with-search";

const Store = signalStore({ providedIn: "root" }, withReferences(), withSearch());

function setup(overrides: Partial<FakeService> = {}) {
  TestBed.configureTestingModule({ providers: [{ provide: RepositoryService, useValue: fakeService(overrides) }] });
  return TestBed.inject(Store);
}

const empty: References = { version: 1, head: { hash: null, branch: null }, local: [], remotes: [], tags: [], stashes: [], worktrees: [], brokenReferences: [] };

describe("withReferences", () => {
  it("keeps the references of each tab and forgets them", async () => {
    const store = setup({ references: async () => empty });

    await store.loadReferences("a");
    expect(store.references()["a"]).toBe(empty);
    store.dropReferences("a");

    expect(store.references()).toEqual({});
  });

  it("keeps the previous references when a read fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    let fail = false;
    const store = setup({ references: async () => (fail ? Promise.reject(new Error("500")) : empty) });
    await store.loadReferences("a");
    fail = true;

    await store.loadReferences("a");

    expect(store.references()["a"]).toBe(empty);
  });
});

describe("withReferences changes of worktrees", () => {
  const tree = (path: string) => ({ path, name: path, head: null, branch: null, missing: false, isCurrent: false, tabId: null });
  const two: References = { ...empty, worktrees: [tree("/a"), tree("/b")] };
  const answer = (count: number) => ({ worktrees: [{ path: "/b", changedFiles: count }] });

  it("reads them after the sidebar, keeps the newest answer of each repository, and shows none after a failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const waiting: { id: string; end: (count: number) => void; fail: () => void }[] = [];
    const store = setup({
      references: async () => two,
      worktreeChanges: (id) => new Promise((done, failed) => waiting.push({ id, end: (count) => done(answer(count)), fail: () => failed(new Error("500")) })),
    });
    await store.loadReferences("a");
    await store.loadReferences("b");
    const newer = store.loadWorktreeChanges("a");

    waiting[2].end(2);
    await newer;
    // The older read of the same repository answers late, and the other repository answers for itself.
    waiting[0].end(9);
    waiting[1].end(5);
    await vi.waitFor(() => expect(store.worktreeChanges()).toEqual({ a: { "/b": 2 }, b: { "/b": 5 } }));

    store.keepWorktreeChanges("\\B\\", 7);
    expect(store.worktreeChanges()["a"]).toEqual({ "/b": 7 });

    const failing = store.loadWorktreeChanges("a");
    waiting[3].fail();
    await failing;
    expect(store.worktreeChanges()["a"]).toBeUndefined();
    store.forgetReferences("b");
    expect(store.worktreeChanges()).toEqual({});
  });

  it("asks nothing for a repository with one worktree", async () => {
    const worktreeChanges = vi.fn(async () => answer(1));
    const store = setup({ references: async () => ({ ...empty, worktrees: [tree("/a")] }), worktreeChanges });

    await store.loadReferences("a");

    expect(worktreeChanges).not.toHaveBeenCalled();
  });
});

describe("withReferences read failures", () => {
  it("keeps the words of a failed read for the sidebar until a read succeeds, and forgets them with the tab", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    let fail: string | null = "fatal: bad object origin/HEAD";
    const store = setup({ references: async () => (fail ? Promise.reject(new Error(fail)) : empty) });

    await store.loadReferences("a");
    expect(store.referenceErrors()).toEqual({ a: "fatal: bad object origin/HEAD" });
    expect(store.references()["a"]).toBeUndefined();
    fail = null;
    await store.loadReferences("a");

    expect(store.referenceErrors()).toEqual({});
    expect(store.references()["a"]).toBe(empty);
  });
});

describe("withReferences sidebar state", () => {
  /** A service whose saves end only when the test ends them. */
  function heldSaves() {
    const sent: { id: string; sections: string[]; end: (error?: Error) => void }[] = [];
    const store = setup({
      saveSidebarState: (id, state) =>
        new Promise((resolve, reject) => sent.push({ id, sections: state.collapsedSections, end: (error) => (error ? reject(error) : resolve(state)) })),
    });
    const states = () => sent.map((save) => `${save.id}:${save.sections.join("+")}`);
    return { store, sent, states };
  }

  it("keeps only the newest state behind a running save, for each repository, also after a failed save", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { store, sent, states } = heldSaves();

    store.toggleSection("a", "tags");
    store.toggleSection("a", "stashes");
    store.toggleSection("a", "remotes");
    store.toggleSection("b", "tags");
    expect(states()).toEqual(["a:tags", "b:tags"]);
    sent[0].end(new Error("500"));

    await vi.waitFor(() => expect(states()).toEqual(["a:tags", "b:tags", "a:tags+stashes+remotes"]));
  });

  it("sends what waits at once on a flush, and again after the running save for a page that stays", async () => {
    const { store, sent, states } = heldSaves();
    store.toggleSection("a", "tags");
    store.toggleSection("a", "stashes");
    store.toggleSection("b", "tags");
    store.toggleSection("b", "stashes");

    store.flushSidebarStates();
    store.flushSidebarStates(); // hidden, then closed: nothing is sent twice by the flush

    expect(states()).toEqual(["a:tags", "b:tags", "a:tags+stashes", "b:tags+stashes"]);
    // The running save ends first, so the older state may still be the last to arrive: the newest one goes again, after both.
    sent[0].end();
    await new Promise((resolve) => setTimeout(resolve));
    expect(states()).toHaveLength(4);
    sent[2].end();
    await vi.waitFor(() => expect(states().slice(4)).toEqual(["a:tags+stashes"]));
  });

  it("reads what is collapsed once, and saves each change in order", async () => {
    const saved: unknown[] = [];
    const sidebarState = vi.fn(async () => ({ collapsedSections: ["tags"], collapsedFolders: [] }));
    const store = setup({ references: async () => empty, sidebarState, saveSidebarState: async (_id, state) => (saved.push(state), state) });

    await store.loadReferences("a");
    await vi.waitFor(() => expect(store.sidebarStates()["a"]).toBeDefined());
    await store.loadReferences("a");
    store.toggleFolder("a", "local:feature");
    store.toggleSection("a", "tags");
    await vi.waitFor(() => expect(saved).toHaveLength(2));

    expect(sidebarState).toHaveBeenCalledOnce();
    expect(saved).toEqual([
      { collapsedSections: ["tags"], collapsedFolders: ["local:feature"] },
      { collapsedSections: [], collapsedFolders: ["local:feature"] },
    ]);
  });
});

describe("withSearch", () => {
  it("keeps the matches of a search with the snapshot they belong to, and clears them for empty text", async () => {
    const store = setup({ search: async () => ({ version: 3, count: 2, rows: [4, 9] }) });
    store.openSearch("a");

    await store.runSearch("a", "fix");
    expect(store.searches()["a"]).toEqual({ text: "", searched: "fix", version: 3, rows: [4, 9], count: 2, searching: false });
    await store.runSearch("a", "  ");

    expect(store.searches()["a"]).toMatchObject({ searched: null, rows: [], count: 0 });
  });

  it("cancels the search that is still running when a newer one starts, and ignores its answer", async () => {
    const signals: AbortSignal[] = [];
    const store = setup({
      search: (_id, text, signal) => {
        signals.push(signal!);
        if (text === "two") return Promise.resolve({ version: 1, count: 1, rows: [7] });
        return new Promise((done) => signal!.addEventListener("abort", () => done({ version: 1, count: 1, rows: [0] })));
      },
    });
    store.openSearch("a");

    const first = store.runSearch("a", "one");
    await store.runSearch("a", "two");
    await first;

    expect(signals[0].aborted).toBe(true);
    expect(store.searches()["a"]).toMatchObject({ searched: "two", rows: [7] });
  });
});
