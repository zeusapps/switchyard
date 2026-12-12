import { TestBed } from "@angular/core/testing";
import { signalStore } from "@ngrx/signals";
import { RepositoryService, StaleSnapshotError } from "../core/repository-service";
import { FakeService, fakeService, hashOf, page, summaryOf } from "./fake-repository-service";
import { packLine } from "../layout/graph/graph-geometry";
import { PAGE_SIZE, rowAt, withGraph } from "./with-graph";

const Store = signalStore({ providedIn: "root" }, withGraph());

function setup(overrides: Partial<FakeService> = {}) {
  const service = fakeService(overrides);
  TestBed.configureTestingModule({ providers: [{ provide: RepositoryService, useValue: service }] });
  return { store: TestBed.inject(Store), service };
}

describe("withGraph", () => {
  it("reads the first page without a version and knows the row count", async () => {
    const graphPage = vi.fn(async (_id: string, start: number, count: number) => page(start, count, 450));
    const { store } = setup({ graphPage });

    await store.loadGraph("a");

    expect(graphPage).toHaveBeenCalledWith("a", 0, PAGE_SIZE);
    const graph = store.graphs()["a"];
    expect(graph.status).toBe("ready");
    expect(graph.rowCount).toBe(450);
    expect(rowAt(graph, 199)?.row.subject).toBe("Commit 199");
    expect(rowAt(graph, 200)).toBeUndefined();
  });

  it("fetches only the pages that are missing, with the snapshot version", async () => {
    const graphPage = vi.fn(async (_id: string, start: number, count: number, _version?: number) => page(start, count, 450, 7));
    const { store } = setup({ graphPage });
    await store.loadGraph("a");

    await store.ensureRows("a", 150, 420);
    await store.ensureRows("a", 150, 420);

    expect(graphPage.mock.calls.map((call) => [call[1], call[3]])).toEqual([[0, undefined], [200, 7], [400, 7]]);
    expect(rowAt(store.graphs()["a"], 449)?.row.subject).toBe("Commit 449");
  });

  it("gives the first row of a page the lines above it from the page, and the others the row before", async () => {
    const { store } = setup();
    await store.loadGraph("a");
    await store.ensureRows("a", 200, 200);

    expect(rowAt(store.graphs()["a"], 0)?.above).toEqual([]);
    expect(rowAt(store.graphs()["a"], 200)?.above).toEqual([packLine(0, 0, 0, false)]);
    expect(rowAt(store.graphs()["a"], 201)?.above).toEqual(rowAt(store.graphs()["a"], 200)?.layout.lines);
  });

  it("starts again from the current snapshot when a page answers that the history changed", async () => {
    let version = 1;
    const graphPage = vi.fn(async (_id: string, start: number, count: number, asked?: number) => {
      if (asked !== undefined && asked !== version) throw new StaleSnapshotError(version, 450);
      return page(start, count, 450, version);
    });
    const { store } = setup({ graphPage });
    await store.loadGraph("a");
    version = 2;

    await store.ensureRows("a", 200, 200);

    expect(store.graphs()["a"].version).toBe(2);
    expect(rowAt(store.graphs()["a"], 0)).toBeDefined();
    expect(rowAt(store.graphs()["a"], 200)).toBeUndefined();
    await store.ensureRows("a", 200, 200);
    expect(rowAt(store.graphs()["a"], 200)).toBeDefined();
  });

  it("shows a failed read and can read again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    let fail = true;
    const { store } = setup({ graphPage: async (_id, start, count) => (fail ? Promise.reject(new Error("boom")) : page(start, count, 3)) });

    await store.loadGraph("a");
    expect(store.graphs()["a"].status).toBe("failed");
    fail = false;
    await store.loadGraph("a");

    expect(store.graphs()["a"].status).toBe("ready");
  });

  it("selects a row, reads its summary and shows nothing selected when that fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    let fail = false;
    const { store } = setup({ summary: async (_id, hash) => (fail ? Promise.reject(new Error("gone")) : summaryOf(hash)) });
    await store.loadGraph("a");

    await store.selectIndex("a", 3);
    expect(store.selections()["a"]).toEqual({ hash: hashOf(3), index: 3 });
    expect(store.summaries()["a"].summary?.hash).toBe(hashOf(3));

    fail = true;
    await store.selectIndex("a", 4);
    expect(store.selections()["a"]).toBeUndefined();
    expect(store.summaries()["a"]).toBeUndefined();
  });

  it("selects a row beyond the fetched pages by fetching its page first", async () => {
    const { store } = setup();
    await store.loadGraph("a");

    await store.selectIndex("a", 449);

    expect(store.selections()["a"].hash).toBe(hashOf(449));
  });

  it("selects a parent by hash and ignores a hash that is not in the graph", async () => {
    const { store } = setup({ lookup: async (_id, hash) => (hash === hashOf(300) ? 300 : null) });
    await store.loadGraph("a");

    await store.selectHash("a", hashOf(300));
    expect(store.selections()["a"].index).toBe(300);
    await store.selectHash("a", hashOf(999));

    expect(store.selections()["a"].index).toBe(300);
  });

  it("keeps a selection that is still in a new snapshot, and clears it before asking for a summary when it is gone", async () => {
    const summary = vi.fn(async (_id: string, hash: string) => summaryOf(hash));
    let row: number | null = 5;
    const { store } = setup({ summary, lookup: async () => row });
    await store.loadGraph("a");
    await store.selectIndex("a", 2);
    summary.mockClear();

    row = 9;
    await store.loadGraph("a");
    expect(store.selections()["a"]).toEqual({ hash: hashOf(2), index: 9 });

    row = null;
    await store.loadGraph("a");

    expect(store.selections()["a"]).toBeUndefined();
    expect(store.summaries()["a"]).toBeUndefined();
    expect(summary).not.toHaveBeenCalled();
  });

  it("does not let a summary that arrives late replace the one of the newer selection", async () => {
    const waiting = new Map<string, () => void>();
    const { store } = setup({
      summary: (_id, hash) => new Promise((done) => waiting.set(hash, () => done(summaryOf(hash)))),
    });
    await store.loadGraph("a");

    const first = store.selectIndex("a", 1);
    await vi.waitFor(() => expect(waiting.has(hashOf(1))).toBe(true));
    const second = store.selectIndex("a", 2);
    await vi.waitFor(() => expect(waiting.has(hashOf(2))).toBe(true));
    waiting.get(hashOf(2))!();
    await second;
    waiting.get(hashOf(1))!();
    await first;

    expect(store.summaries()["a"].summary?.hash).toBe(hashOf(2));
  });

  it("forgets a closed tab completely", async () => {
    const { store } = setup();
    await store.loadGraph("a");
    await store.loadStatus("a");
    await store.selectIndex("a", 1);

    store.forgetGraph("a");

    expect(store.graphs()).toEqual({});
    expect(store.statuses()).toEqual({});
    expect(store.selections()).toEqual({});
    expect(store.summaries()).toEqual({});
  });

  it("does not let a read that was started for a dropped graph bring it back", async () => {
    let release!: () => void;
    const { store } = setup({ graphPage: (_id, start, count) => new Promise((done) => (release = () => done(page(start, count, 3)))) });

    const loading = store.loadGraph("a");
    store.dropGraph("a");
    release();
    await loading;

    expect(store.graphs()["a"]).toBeUndefined();
  });

  it("does not let a status answer for a dropped or closed tab come back", async () => {
    let release!: () => void;
    const { store } = setup({ status: () => new Promise((done) => (release = () => done({ modified: 1, added: 0, deleted: 0, hasChanges: true }))) });

    const loading = store.loadStatus("a");
    store.dropStatus("a");
    release();
    await loading;
    expect(store.statuses()["a"]).toBeUndefined();

    const closing = store.loadStatus("b");
    store.forgetGraph("b");
    release();
    await closing;
    expect(store.statuses()["b"]).toBeUndefined();
  });

  it("finds the commit at the top of the list again after a new snapshot and asks the list to scroll to it", async () => {
    let row: number | null = 5;
    const lookup = vi.fn(async (_id: string, _hash: string, _version?: number) => row);
    const { store } = setup({ lookup, graphPage: async (_id, start, count) => page(start, count, 450, 4) });
    await store.loadGraph("a");
    store.setPlace("a", { hash: hashOf(3), index: 3 });

    await store.loadGraph("a");

    expect(lookup).toHaveBeenCalledWith("a", hashOf(3), 4);
    expect(store.places()["a"]).toEqual({ hash: hashOf(3), index: 5 });
    expect(store.scrollRequests()["a"]).toMatchObject({ index: 5, mode: "top" });
  });

  it("does not move a list that is at its very top, so a new commit shows", async () => {
    const { store } = setup({ lookup: async () => 8 });
    await store.loadGraph("a");
    store.setPlace("a", { hash: null, index: 0 });

    await store.loadGraph("a");

    expect(store.scrollRequests()["a"]).toBeUndefined();
  });

  it("starts again from the newest snapshot when a lookup answers that the history changed", async () => {
    let version = 1;
    const lookup = vi.fn(async (_id: string, _hash: string, asked?: number) => {
      if (asked !== version) throw new StaleSnapshotError(version, 450);
      return 12;
    });
    const { store } = setup({ lookup, graphPage: async (_id, start, count) => page(start, count, 450, version) });
    await store.loadGraph("a");
    version = 2;

    await store.selectHash("a", hashOf(12));

    expect(store.graphs()["a"].version).toBe(2);
    expect(store.selections()["a"]).toEqual({ hash: hashOf(12), index: 12 });
  });

  it("selects a commit and asks for it to be scrolled into view, also when it is already selected", async () => {
    const { store } = setup({ lookup: async () => 40 });
    await store.loadGraph("a");

    expect(await store.goToHash("a", hashOf(40))).toBe(true);
    const first = store.scrollRequests()["a"];
    await store.goToHash("a", hashOf(40));

    expect(first).toMatchObject({ index: 40, mode: "reveal" });
    expect(store.scrollRequests()["a"].token).toBeGreaterThan(first.token);
    expect(store.selections()["a"].index).toBe(40);
  });

  describe("the uncommitted changes row and the second commit", () => {
    const dirty = { modified: 1, added: 0, deleted: 0, hasChanges: true };

    it("selects the uncommitted changes row in place of a commit, and a commit in place of the row", async () => {
      const { store } = setup({ status: async () => dirty });
      await store.loadGraph("a");
      await store.loadStatus("a");
      await store.selectIndex("a", 2);

      store.selectWorkingTree("a");
      expect(store.workingTreeSelected()["a"]).toBe(true);
      expect(store.selections()["a"]).toBeUndefined();
      expect(store.summaries()["a"]).toBeUndefined();

      await store.selectIndex("a", 1);
      expect(store.workingTreeSelected()["a"]).toBeUndefined();
      expect(store.selections()["a"].index).toBe(1);
    });

    it("does not select a row that is not there, and clears the selection when the working tree becomes clean", async () => {
      let status = dirty;
      const { store } = setup({ status: async () => status });
      await store.loadGraph("a");

      store.selectWorkingTree("a");
      expect(store.workingTreeSelected()["a"]).toBeUndefined();

      await store.loadStatus("a");
      store.selectWorkingTree("a");
      expect(store.workingTreeSelected()["a"]).toBe(true);
      status = { modified: 0, added: 0, deleted: 0, hasChanges: false };
      await store.loadStatus("a");

      expect(store.workingTreeSelected()["a"]).toBeUndefined();
    });

    it("keeps a second hash with its swap flag, and ends the comparison with a plain selection", async () => {
      const { store } = setup();
      await store.loadGraph("a");
      await store.selectIndex("a", 3);

      await store.compareWith("a", 10);
      expect(store.comparisons()["a"]).toEqual({ hash: hashOf(10), index: 10, swapped: false, sinceSplit: false });
      store.swapComparison("a");
      store.setSinceSplit("a", true);
      expect(store.comparisons()["a"]).toMatchObject({ swapped: true, sinceSplit: true });
      expect(store.selections()["a"].index).toBe(3);

      await store.compareWith("a", 3);
      expect(store.comparisons()["a"].hash).toBe(hashOf(10));
      await store.selectIndex("a", 5);
      expect(store.comparisons()["a"]).toBeUndefined();
      expect(store.selections()["a"].index).toBe(5);
    });

    it("only selects when there is no commit to compare with", async () => {
      const { store } = setup();
      await store.loadGraph("a");

      await store.compareWith("a", 4);

      expect(store.comparisons()["a"]).toBeUndefined();
      expect(store.selections()["a"].index).toBe(4);
    });

    it("finds the second commit again in a new snapshot, and ends the comparison when it is gone", async () => {
      let version = 1;
      let gone = false;
      const lookup = vi.fn(async (_id: string, hash: string) => (gone && hash === hashOf(10) ? null : hash === hashOf(10) ? 12 : 3));
      const { store } = setup({ lookup, graphPage: async (_id, start, count) => page(start, count, 450, version) });
      await store.loadGraph("a");
      await store.selectIndex("a", 3);
      await store.compareWith("a", 10);

      version = 2;
      await store.loadGraph("a");
      expect(store.comparisons()["a"].index).toBe(12);

      gone = true;
      version = 3;
      await store.loadGraph("a");
      expect(store.comparisons()["a"]).toBeUndefined();
      expect(store.selections()["a"]).toBeDefined();
    });
  });
});
