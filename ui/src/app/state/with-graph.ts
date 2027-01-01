import { inject } from "@angular/core";
import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import { RepositoryService, StaleSnapshotError } from "../core/repository-service";
import { CommitSummary, GraphLayout, GraphLine, GraphPage, GraphRow, Head, WorkingTreeStatus } from "../core/repository-types";
import { lineColor, lineDashed, lineFrom, lineTo, packLine } from "../layout/graph/graph-geometry";
import { drop, put } from "./keyed";

export const PAGE_SIZE = 200;

interface CachedPage {
  rows: GraphRow[];
  layout: GraphLayout[];
  /** The lines of the row above the page's first row. */
  linesAbove: GraphLine[] | null;
}

/** The graph of one repository as far as it was read: a snapshot version and the pages of rows that were fetched. */
export interface GraphData {
  version: number;
  rowCount: number;
  columnCount: number;
  headRow: number | null;
  headColumn: number | null;
  head: Head;
  pages: Record<number, CachedPage>;
  status: "loading" | "ready" | "failed";
  error: string | null;
}

export interface Selection {
  hash: string;
  index: number;
}

/**
 * The second side of a comparison, chosen with Ctrl+click or Cmd+click: a commit, or the uncommitted changes. `swapped` flips which of
 * two commits is the base.
 */
export interface Comparison {
  hash: string;
  index: number;
  swapped: boolean;
  /** Compare from the commits' merge base, not from the base commit itself. */
  sinceSplit: boolean;
  /**
   * Set when one side is the uncommitted changes: whether their row was chosen first or second. The commit is then the tab's
   * selection in both orders and always the base, and `hash` and `index` name nothing.
   */
  working?: "first" | "second";
}

/** The row at the top of the visible list, kept for each tab. `hash` is null when the list is at its very top, so new commits show. */
export interface Place {
  hash: string | null;
  index: number;
}

/** A request to the graph view to scroll: the row at `index` to the top, or just into view. A new `token` is a new request. */
export interface ScrollRequest {
  index: number;
  mode: "top" | "reveal";
  token: number;
}

export interface SummaryState {
  hash: string;
  summary: CommitSummary | null;
}

export interface RowView {
  row: GraphRow;
  layout: GraphLayout;
  /** The lines that come into this row from the row above. */
  above: GraphLine[];
  /** The node column of the next row, or null at the end of the list and while the next page is not fetched. The lines that go down need it. */
  nextColumn: number | null;
}

/**
 * The row at an index, or undefined while its page has not been fetched. With `wip` (uncommitted changes) and HEAD below the top
 * row, the rows above HEAD are the usual layout with every lane at or right of HEAD's lane moved one to the right, so that
 * HEAD's lane above HEAD is free for the dashed line of the uncommitted changes. HEAD's row and the rows below stay as they are.
 */
export function rowAt(data: GraphData | undefined, index: number, wip = false): RowView | undefined {
  if (!data || index < 0 || index >= data.rowCount) return undefined;
  const pageIndex = Math.floor(index / PAGE_SIZE);
  const page = data.pages[pageIndex];
  const offset = index - pageIndex * PAGE_SIZE;
  const row = page?.rows[offset];
  const usual = page?.layout[offset];
  if (!row || !usual) return undefined;
  const head = wip && data.headRow !== null && data.headColumn !== null ? { row: data.headRow, column: data.headColumn } : null;
  const at = (layout: GraphLayout | undefined, rowIndex: number) => (layout && head && rowIndex < head.row ? shifted(layout, head.column, rowIndex === head.row - 1) : layout);
  const next = at(offset + 1 < page.layout.length ? page.layout[offset + 1] : data.pages[pageIndex + 1]?.layout[0], index + 1);
  const above =
    offset > 0
      ? (at(page.layout[offset - 1], index - 1) as GraphLayout).lines
      : head && page.linesAbove && index - 1 < head.row
        ? shiftedLines(page.linesAbove, head.column, index === head.row)
        : (page.linesAbove ?? []);
  return { row, layout: at(usual, index) as GraphLayout, above, nextColumn: next?.column ?? null };
}

const shiftedLayouts = new WeakMap<GraphLayout, { column: number; last: boolean; result: GraphLayout }>();
const shiftedLineLists = new WeakMap<GraphLine[], { column: number; last: boolean; result: GraphLine[] }>();

function shifted(layout: GraphLayout, column: number, last: boolean): GraphLayout {
  const known = shiftedLayouts.get(layout);
  if (known?.column === column && known.last === last) return known.result;
  const result = { ...layout, column: layout.column >= column ? layout.column + 1 : layout.column, lines: shiftedLines(layout.lines, column, last) };
  shiftedLayouts.set(layout, { column, last, result });
  return result;
}

/** The lines of a row above HEAD. Those of the row just above HEAD (`last`) keep their lower end, which is in HEAD's row. */
function shiftedLines(lines: GraphLine[], column: number, last: boolean): GraphLine[] {
  const known = shiftedLineLists.get(lines);
  if (known?.column === column && known.last === last) return known.result;
  const move = (lane: number) => (lane >= column ? lane + 1 : lane);
  const result = lines.map((line) => packLine(move(lineFrom(line)), last ? lineTo(line) : move(lineTo(line)), lineColor(line), lineDashed(line)));
  shiftedLineLists.set(lines, { column, last, result });
  return result;
}

/** The history of each open repository, the working tree status, and the selected commit with its summary. */
export function withGraph() {
  return signalStoreFeature(
    withState({
      graphs: {} as Record<string, GraphData>,
      statuses: {} as Record<string, WorkingTreeStatus>,
      selections: {} as Record<string, Selection>,
      /** The tabs whose uncommitted changes row is selected. That is a selection of its own: no commit is selected then. */
      workingTreeSelected: {} as Record<string, boolean>,
      comparisons: {} as Record<string, Comparison>,
      summaries: {} as Record<string, SummaryState>,
      places: {} as Record<string, Place>,
      scrollRequests: {} as Record<string, ScrollRequest>,
    }),
    withMethods((store, service = inject(RepositoryService)) => {
      /** Every load of a repository's snapshot gets a number, so that an answer for an older snapshot is thrown away. */
      const generations = new Map<string, number>();
      /** Like `generations`, for the status: a late answer for a dropped or newer read is thrown away. */
      const statusReads = new Map<string, number>();
      const fetching = new Map<string, Promise<void>>();

      const generation = (id: string) => generations.get(id) ?? 0;

      function toCached(page: GraphPage): CachedPage {
        return { rows: page.rows, layout: page.layout, linesAbove: page.linesAbove };
      }

      function patchGraph(id: string, change: Partial<GraphData>): void {
        const current = store.graphs()[id];
        if (current) patchState(store, { graphs: put(store.graphs(), id, { ...current, ...change }) });
      }

      function clearSelection(id: string): void {
        patchState(store, {
          selections: drop(store.selections(), id),
          summaries: drop(store.summaries(), id),
          comparisons: drop(store.comparisons(), id),
        });
      }

      function clearWorkingTreeSelection(id: string): void {
        if (store.workingTreeSelected()[id]) patchState(store, { workingTreeSelected: drop(store.workingTreeSelected(), id) });
      }

      let requests = 0;

      function requestScroll(id: string, index: number, mode: ScrollRequest["mode"]): void {
        patchState(store, { scrollRequests: put(store.scrollRequests(), id, { index, mode, token: ++requests }) });
      }

      /** The graph views of these repositories are being moved to a new snapshot. What they show is the old place until that is done. */
      const keeping = new Set<string>();

      function putPlace(id: string, place: Place | null): void {
        const current = store.places()[id];
        if (place === null) {
          if (current) patchState(store, { places: drop(store.places(), id) });
        } else if (current?.hash !== place.hash || current.index !== place.index) {
          patchState(store, { places: put(store.places(), id, place) });
        }
      }

      /** The row of a hash in the snapshot with this version. `stale` means that a newer snapshot exists. A failure counts as not found. */
      async function lookupAt(id: string, hash: string, version: number): Promise<number | null | "stale"> {
        try {
          return await service.lookup(id, hash, version);
        } catch (error) {
          if (error instanceof StaleSnapshotError) return "stale";
          console.error(error);
          return null;
        }
      }

      /** The row of a hash in the current snapshot. A newer snapshot is read first, once. */
      async function lookupNow(id: string, hash: string): Promise<number | null> {
        for (let attempt = 0; attempt < 2; attempt++) {
          const data = store.graphs()[id];
          if (!data) return null;
          const index = await lookupAt(id, hash, data.version);
          if (index !== "stale") return index;
          await load(id);
        }
        return null;
      }

      /** After a new snapshot: finds the selected commit and the commit at the top of the list again, and clears the selection when it is gone. */
      async function keepPlace(id: string, loaded: number, version: number): Promise<void> {
        const selection = store.selections()[id];
        const place = store.places()[id];
        const comparison = store.comparisons()[id];
        const [selected, top, second] = await Promise.all([
          selection ? lookupAt(id, selection.hash, version) : Promise.resolve(undefined),
          place?.hash ? lookupAt(id, place.hash, version) : Promise.resolve(undefined),
          comparison && !comparison.working ? lookupAt(id, comparison.hash, version) : Promise.resolve(undefined),
        ]);
        if (generation(id) !== loaded) return;
        if (selected === "stale" || top === "stale" || second === "stale") {
          // An even newer snapshot exists. Start again from it.
          await load(id);
          return;
        }
        const selectionIsCurrent = !!selection && store.selections()[id]?.hash === selection.hash;
        const comparisonIsCurrent = !!comparison && store.comparisons()[id]?.hash === comparison.hash;
        let promoted: { hash: string; index: number } | null = null;
        if (selection && selected !== undefined && selectionIsCurrent) {
          if (selected === null) {
            if (comparison && second !== null && second !== undefined && comparisonIsCurrent) {
              promoted = { hash: comparison.hash, index: second };
              patchState(store, {
                selections: put(store.selections(), id, promoted),
                summaries: drop(store.summaries(), id),
                comparisons: drop(store.comparisons(), id),
              });
            } else {
              clearSelection(id);
              // The uncommitted changes row was chosen first: the selection goes back to it.
              if (comparison?.working === "first") selectWorkingTree(id);
            }
          } else {
            patchState(store, { selections: put(store.selections(), id, { hash: selection.hash, index: selected }) });
          }
        }
        if (!promoted && comparison && second !== undefined && comparisonIsCurrent) {
          if (second === null) patchState(store, { comparisons: drop(store.comparisons(), id) });
          else patchState(store, { comparisons: put(store.comparisons(), id, { ...comparison, index: second }) });
        }
        if (promoted) await loadSummary(id, promoted.hash);
        const current = store.places()[id];
        if (place && top !== undefined && current?.hash === place.hash) {
          const index = top ?? Math.min(place.index, Math.max(0, (store.graphs()[id]?.rowCount ?? 1) - 1));
          if (top !== null) putPlace(id, { hash: place.hash, index });
          if (index !== place.index) requestScroll(id, index, "top");
        }
      }

      async function fetchPage(id: string, pageIndex: number): Promise<void> {
        const loaded = generation(id);
        const key = `${id}:${loaded}:${pageIndex}`;
        const running = fetching.get(key);
        if (running) return running;
        const work = (async () => {
          const data = store.graphs()[id];
          if (!data || data.pages[pageIndex]) return;
          try {
            const page = await service.graphPage(id, pageIndex * PAGE_SIZE, PAGE_SIZE, data.version);
            const now = store.graphs()[id];
            if (generation(id) !== loaded || !now) return;
            patchGraph(id, { pages: { ...now.pages, [pageIndex]: toCached(page) } });
          } catch (error) {
            if (generation(id) !== loaded) return;
            if (error instanceof StaleSnapshotError) {
              // The history changed since the first page. Start again from the current snapshot.
              await load(id);
              return;
            }
            console.error(error);
            patchGraph(id, { error: error instanceof Error ? error.message : String(error) });
          }
        })().finally(() => fetching.delete(key));
        fetching.set(key, work);
        return work;
      }

      /** Reads the first page without a version, which starts a new snapshot view and drops every cached page. */
      async function load(id: string): Promise<void> {
        const number = generation(id) + 1;
        generations.set(id, number);
        const previous = store.graphs()[id];
        // The rows already shown stay until the new first page arrives.
        patchState(store, {
          graphs: put(store.graphs(), id, previous ? { ...previous, status: "loading", error: null } : emptyGraph()),
        });
        try {
          const page = await service.graphPage(id, 0, PAGE_SIZE);
          if (generation(id) !== number) return;
          patchState(store, {
            graphs: put(store.graphs(), id, {
              version: page.version,
              rowCount: page.rowCount,
              columnCount: page.columnCount,
              headRow: page.headRow,
              headColumn: page.headColumn,
              head: page.head,
              pages: { 0: toCached(page) },
              status: "ready",
              error: null,
            }),
          });
          keeping.add(id);
          try {
            await keepPlace(id, number, page.version);
          } finally {
            if (generation(id) === number) keeping.delete(id);
          }
        } catch (error) {
          if (generation(id) !== number) return;
          console.error(error);
          patchGraph(id, { status: "failed", error: error instanceof Error ? error.message : String(error) });
        }
      }

      async function loadSummary(id: string, hash: string): Promise<void> {
        patchState(store, { summaries: put(store.summaries(), id, { hash, summary: null }) });
        try {
          const summary = await service.summary(id, hash);
          if (store.selections()[id]?.hash !== hash) return;
          patchState(store, { summaries: put(store.summaries(), id, { hash, summary }) });
        } catch (error) {
          console.error(error);
          // A summary that cannot be read means nothing is selected, and no selected row stays without details.
          if (store.selections()[id]?.hash === hash) clearSelection(id);
        }
      }

      async function ensureRows(id: string, first: number, last: number): Promise<void> {
        const data = store.graphs()[id];
        if (!data || data.status !== "ready") return;
        const from = Math.max(0, Math.floor(first / PAGE_SIZE));
        const to = Math.min(Math.floor(Math.max(data.rowCount - 1, 0) / PAGE_SIZE), Math.floor(Math.max(last, 0) / PAGE_SIZE));
        const wanted: Promise<void>[] = [];
        for (let page = from; page <= to; page++) if (!data.pages[page]) wanted.push(fetchPage(id, page));
        await Promise.all(wanted);
      }

      /** Selects the row at an index, fetching its page first when needed. */
      async function selectIndex(id: string, index: number): Promise<void> {
        await ensureRows(id, index, index);
        const view = rowAt(store.graphs()[id], index);
        if (!view) return;
        const current = store.selections()[id];
        const alone = !store.comparisons()[id] && !store.workingTreeSelected()[id];
        if (alone && current?.hash === view.row.hash && current.index === index) return;
        clearWorkingTreeSelection(id);
        patchState(store, {
          selections: put(store.selections(), id, { hash: view.row.hash, index }),
          comparisons: drop(store.comparisons(), id),
        });
        await loadSummary(id, view.row.hash);
      }

      /** Selects the uncommitted changes row. No commit is selected then, so the details panel shows the working tree. */
      function selectWorkingTree(id: string): void {
        if (!store.statuses()[id]?.hasChanges) return;
        patchState(store, {
          workingTreeSelected: put(store.workingTreeSelected(), id, true),
          selections: drop(store.selections(), id),
          summaries: drop(store.summaries(), id),
          comparisons: drop(store.comparisons(), id),
        });
      }

      /** Ends the comparison. What was chosen first stays selected; the uncommitted changes row only while it is there. */
      function endComparison(id: string): void {
        if (store.comparisons()[id]?.working === "first" && store.statuses()[id]?.hasChanges) selectWorkingTree(id);
        else patchState(store, { comparisons: drop(store.comparisons(), id) });
      }

      const workingComparison = (order: "first" | "second"): Comparison => ({ hash: "", index: -1, swapped: false, sinceSplit: false, working: order });

      /** Selects the commit at an index as the base of a comparison with the uncommitted changes, whose row was chosen as `order` says. */
      async function compareBase(id: string, index: number, hash: string, order: "first" | "second"): Promise<void> {
        clearWorkingTreeSelection(id);
        patchState(store, {
          selections: put(store.selections(), id, { hash, index }),
          comparisons: put(store.comparisons(), id, workingComparison(order)),
        });
        requestScroll(id, index, "reveal");
        await loadSummary(id, hash);
      }

      /** Makes a commit the other side of a comparison with what is selected. With nothing selected it only selects. */
      async function compareWith(id: string, index: number): Promise<void> {
        const existing = store.comparisons()[id];
        if (existing && !existing.working && existing.index === index && existing.hash === rowAt(store.graphs()[id], index)?.row.hash) {
          endComparison(id);
          return;
        }
        if (!store.selections()[id] && !store.workingTreeSelected()[id]) return selectIndex(id, index);
        await ensureRows(id, index, index);
        const view = rowAt(store.graphs()[id], index);
        if (!view) return;
        const hash = view.row.hash;
        if (store.workingTreeSelected()[id]) return compareBase(id, index, hash, "first");
        const selection = store.selections()[id];
        const comparison = store.comparisons()[id];
        if (!selection) return;
        if (comparison?.working === "first") {
          // The commit is the second side here: again it ends the comparison, and another one takes its place.
          if (hash === selection.hash) endComparison(id);
          else await compareBase(id, index, hash, "first");
          return;
        }
        if (hash === selection.hash) return;
        if (comparison?.hash === hash) {
          endComparison(id);
          return;
        }
        patchState(store, { comparisons: put(store.comparisons(), id, { hash, index, swapped: false, sinceSplit: false }) });
        requestScroll(id, index, "reveal");
      }

      /** Ctrl+click or Cmd+click on the uncommitted changes row: with a commit selected, it becomes the other side. */
      function compareWorking(id: string): void {
        const comparison = store.comparisons()[id];
        if (comparison?.working) {
          if (comparison.working === "second") endComparison(id);
        } else if (!store.selections()[id]) selectWorkingTree(id);
        else if (store.statuses()[id]?.hasChanges) patchState(store, { comparisons: put(store.comparisons(), id, workingComparison("second")) });
      }

      /** Compares a commit, by hash, with the uncommitted changes, whatever is selected. For the menus. */
      async function compareHashWithWorking(id: string, hash: string): Promise<void> {
        const index = await lookupNow(id, hash);
        if (index === null || !store.statuses()[id]?.hasChanges) return;
        await compareBase(id, index, hash, "second");
      }

      /** Resolves a sidebar reference before making it the second comparison side. */
      async function compareHash(id: string, hash: string): Promise<void> {
        const index = await lookupNow(id, hash);
        if (index !== null) await compareWith(id, index);
      }

      return {
        loadGraph: load,
        ensureRows,

        async loadStatus(id: string): Promise<void> {
          const read = (statusReads.get(id) ?? 0) + 1;
          statusReads.set(id, read);
          try {
            const status = await service.status(id);
            if (statusReads.get(id) !== read) return;
            patchState(store, { statuses: put(store.statuses(), id, status) });
            // A clean working tree has no row, so nothing stays selected.
            if (!status.hasChanges) clearWorkingTreeSelection(id);
          } catch (error) {
            console.error(error);
          }
        },

        selectIndex,
        selectWorkingTree,
        compareWith,
        compareHash,
        compareWorking,
        compareHashWithWorking,

        /** Flips which of the two compared commits is the base. */
        swapComparison(id: string): void {
          const comparison = store.comparisons()[id];
          if (comparison && !comparison.working) patchState(store, { comparisons: put(store.comparisons(), id, { ...comparison, swapped: !comparison.swapped }) });
        },

        setSinceSplit(id: string, sinceSplit: boolean): void {
          const comparison = store.comparisons()[id];
          if (comparison) patchState(store, { comparisons: put(store.comparisons(), id, { ...comparison, sinceSplit }) });
        },

        endComparison,

        /** Selects a commit by hash, for example a parent. Does nothing when the commit is not in the graph. */
        async selectHash(id: string, hash: string): Promise<void> {
          const index = await lookupNow(id, hash);
          if (index !== null) await selectIndex(id, index);
        },

        /** Selects the row at an index and scrolls it into view, wherever the list is now. For the sidebar and the search. */
        async goToIndex(id: string, index: number): Promise<void> {
          await selectIndex(id, index);
          requestScroll(id, index, "reveal");
        },

        /** Like `goToIndex`, for a commit or stash by hash. Returns false when it is not in the graph. */
        async goToHash(id: string, hash: string): Promise<boolean> {
          const index = await lookupNow(id, hash);
          if (index === null) return false;
          await selectIndex(id, index);
          requestScroll(id, index, "reveal");
          return true;
        },

        /** Written by the graph view from what it shows. Ignored while a new snapshot is being matched to the old place. */
        setPlace(id: string, place: Place): void {
          if (!keeping.has(id)) putPlace(id, place);
        },

        clearSelection,

        dropStatus(id: string): void {
          statusReads.set(id, (statusReads.get(id) ?? 0) + 1);
          patchState(store, { statuses: drop(store.statuses(), id) });
        },

        dropGraph(id: string): void {
          keeping.delete(id);
          generations.set(id, generation(id) + 1);
          statusReads.set(id, (statusReads.get(id) ?? 0) + 1);
          patchState(store, {
            graphs: drop(store.graphs(), id),
            statuses: drop(store.statuses(), id),
          });
        },

        /** Forgets everything about a repository whose tab closed. */
        forgetGraph(id: string): void {
          keeping.delete(id);
          generations.set(id, generation(id) + 1);
          statusReads.set(id, (statusReads.get(id) ?? 0) + 1);
          patchState(store, {
            graphs: drop(store.graphs(), id),
            statuses: drop(store.statuses(), id),
            selections: drop(store.selections(), id),
            workingTreeSelected: drop(store.workingTreeSelected(), id),
            comparisons: drop(store.comparisons(), id),
            summaries: drop(store.summaries(), id),
            places: drop(store.places(), id),
            scrollRequests: drop(store.scrollRequests(), id),
          });
        },
      };
    }),
  );
}

function emptyGraph(): GraphData {
  return { version: 0, rowCount: 0, columnCount: 0, headRow: null, headColumn: null, head: { hash: null, branch: null }, pages: {}, status: "loading", error: null };
}
