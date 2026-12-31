import { TestBed } from "@angular/core/testing";
import { signalStore } from "@ngrx/signals";
import { RepositoryService, StaleSnapshotError } from "../core/repository-service";
import { FakeService, fakeService, hashOf, page, summaryOf } from "./fake-repository-service";
import { lineFrom, lineTo, packLine } from "../layout/graph/graph-geometry";
import { GraphLayout } from "../core/repository-types";
import { GraphData, PAGE_SIZE, rowAt, withGraph } from "./with-graph";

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

    it("compares a commit with the uncommitted changes in either order, and ending leaves what was chosen first", async () => {
      const { store } = setup({ status: async () => dirty });
      await store.loadGraph("a");
      await store.loadStatus("a");
      const working = (order: string) => ({ hash: "", index: -1, swapped: false, sinceSplit: false, working: order });

      await store.selectIndex("a", 3);
      store.compareWorking("a");
      expect(store.comparisons()["a"]).toEqual(working("second"));
      expect(store.selections()["a"].index).toBe(3);
      store.compareWorking("a");
      expect(store.comparisons()["a"]).toBeUndefined();
      expect(store.selections()["a"].index).toBe(3);

      store.selectWorkingTree("a");
      await store.compareWith("a", 5);
      expect(store.comparisons()["a"]).toEqual(working("first"));
      expect(store.selections()["a"].index).toBe(5);
      expect(store.workingTreeSelected()["a"]).toBeUndefined();
      // The row that was chosen first does nothing again, as the selected commit does.
      store.compareWorking("a");
      expect(store.comparisons()["a"]).toEqual(working("first"));
      // Another commit takes the second side, and it again ends the comparison.
      await store.compareWith("a", 7);
      expect(store.selections()["a"].index).toBe(7);
      await store.compareWith("a", 7);
      expect(store.comparisons()["a"]).toBeUndefined();
      expect(store.workingTreeSelected()["a"]).toBe(true);
    });

    it("keeps a comparison with the uncommitted changes when the working tree becomes clean", async () => {
      let status = dirty;
      const { store } = setup({ status: async () => status });
      await store.loadGraph("a");
      await store.loadStatus("a");
      store.selectWorkingTree("a");
      await store.compareWith("a", 5);

      status = { modified: 0, added: 0, deleted: 0, hasChanges: false };
      await store.loadStatus("a");
      expect(store.comparisons()["a"].working).toBe("first");

      // There is no row to go back to, so the commit stays selected.
      store.endComparison("a");
      expect(store.comparisons()["a"]).toBeUndefined();
      expect(store.selections()["a"].index).toBe(5);
    });

    it("puts a second commit in place of the uncommitted changes, and never swaps them", async () => {
      const { store } = setup({ status: async () => dirty });
      await store.loadGraph("a");
      await store.loadStatus("a");
      await store.selectIndex("a", 3);
      store.compareWorking("a");

      store.swapComparison("a");
      expect(store.comparisons()["a"].swapped).toBe(false);

      await store.compareWith("a", 10);
      expect(store.comparisons()["a"]).toEqual({ hash: hashOf(10), index: 10, swapped: false, sinceSplit: false });
    });
  });
});

describe("rowAt with uncommitted changes", () => {
  const node = (column: number, ...lines: [number, number][]): GraphLayout => ({ column, color: 0, missingParent: false, lines: lines.map(([from, to]) => packLine(from, to, 0, false)) });
  const pairs = (lines: number[]) => lines.map((line) => [lineFrom(line), lineTo(line)]);
  /** Rows of the given layouts split into pages of PAGE_SIZE; `linesBefore` gives the lines above the first row of every page after the first. */
  function history(layouts: GraphLayout[], headRow: number | null, headColumn: number | null): GraphData {
    const pages: GraphData["pages"] = {};
    for (let start = 0; start < layouts.length; start += PAGE_SIZE) {
      const made = page(start, PAGE_SIZE, layouts.length);
      pages[start / PAGE_SIZE] = { rows: made.rows, layout: layouts.slice(start, start + PAGE_SIZE), linesAbove: start > 0 ? layouts[start - 1].lines : null };
    }
    return { version: 1, rowCount: layouts.length, columnCount: 3, headRow, headColumn, head: { hash: null, branch: "main" }, pages, status: "ready", error: null };
  }
  // A topic commit, a feature commit on a lane right of HEAD, HEAD in lane 0, and the root that the feature lane joins.
  const parallel = [node(0, [0, 0]), node(1, [0, 0], [1, 1]), node(0, [0, 0], [1, 1]), node(0, [0, 0], [1, 0])];

  it("moves the lanes at and right of HEAD's lane one to the right above HEAD, and the feature lane steps back at HEAD's row", () => {
    const data = history(parallel, 2, 0);
    const views = [0, 1, 2, 3].map((index) => rowAt(data, index, true)!);

    expect(views.map((view) => view.layout.column)).toEqual([1, 2, 0, 0]);
    expect(pairs(views[0].layout.lines)).toEqual([[1, 1]]);
    // The row above HEAD keeps the lower ends of its lines: the chain bends into HEAD's lane and the feature lane steps back to its usual one.
    expect(pairs(views[1].layout.lines)).toEqual([[1, 0], [2, 1]]);
    expect(views.map((view) => view.nextColumn)).toEqual([2, 0, 0, null]);
    expect(pairs(views[2].above)).toEqual([[1, 0], [2, 1]]);
    // HEAD's row and the rows below it are the usual ones.
    expect(views[2].layout).toBe(parallel[2]);
    expect(views[3].layout).toBe(parallel[3]);
    expect(views[3].above).toBe(parallel[2].lines);
  });

  it("keeps lanes left of HEAD's lane where they are", () => {
    const data = history([node(0, [0, 0], [1, 1]), node(1, [0, 0], [1, 1]), node(1, [0, 0], [1, 1])], 2, 1);

    const [top, middle] = [0, 1].map((index) => rowAt(data, index, true)!);

    expect(top.layout.column).toBe(0);
    expect(pairs(top.layout.lines)).toEqual([[0, 0], [2, 2]]);
    expect(middle.layout.column).toBe(2);
    expect(pairs(middle.layout.lines)).toEqual([[0, 0], [2, 1]]);
  });

  it("is the usual layout without uncommitted changes, with HEAD at the top and without HEAD", () => {
    const data = history(parallel, 2, 0);
    for (const index of [0, 1, 2, 3]) expect(rowAt(data, index)?.layout).toBe(parallel[index]);
    expect(rowAt(history(parallel, 0, 0), 1, true)?.layout).toBe(parallel[1]);
    expect(rowAt(history(parallel, null, null), 1, true)?.layout).toBe(parallel[1]);
  });

  it("moves the rows above HEAD across a page boundary, with the lines above the first row of a page", () => {
    const straight = Array.from({ length: 450 }, () => node(0, [0, 0]));
    const data = history(straight, 250, 0);

    expect(rowAt(data, 199, true)?.layout.column).toBe(1);
    expect(pairs(rowAt(data, 200, true)!.above)).toEqual([[1, 1]]);
    expect(pairs(rowAt(data, 249, true)!.layout.lines)).toEqual([[1, 0]]);
    expect(rowAt(data, 249, true)?.nextColumn).toBe(0);
    expect(pairs(rowAt(data, 250, true)!.above)).toEqual([[1, 0]]);
    expect(rowAt(data, 251, true)?.layout.column).toBe(0);
    // HEAD is the first row of its page: the page's lines above it are those of the last row above HEAD.
    const first = history(straight, 200, 0);
    expect(pairs(rowAt(first, 200, true)!.above)).toEqual([[1, 0]]);
    expect(pairs(rowAt(first, 199, true)!.layout.lines)).toEqual([[1, 0]]);
    expect(rowAt(first, 199, true)?.nextColumn).toBe(0);
  });
});
