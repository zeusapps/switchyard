import { inject } from "@angular/core";
import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import { RepositoryService, StaleSnapshotError } from "../core/repository-service";
import { CommitSummary, GraphLayout, GraphLine, GraphPage, GraphRow, Head, WorkingTreeStatus } from "../core/repository-types";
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
  head: Head;
  pages: Record<number, CachedPage>;
  status: "loading" | "ready" | "failed";
  error: string | null;
}

export interface Selection {
  hash: string;
  index: number;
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
}

/** The row at an index, or undefined while its page has not been fetched. */
export function rowAt(data: GraphData | undefined, index: number): RowView | undefined {
  if (!data || index < 0 || index >= data.rowCount) return undefined;
  const pageIndex = Math.floor(index / PAGE_SIZE);
  const page = data.pages[pageIndex];
  const offset = index - pageIndex * PAGE_SIZE;
  const row = page?.rows[offset];
  const layout = page?.layout[offset];
  if (!row || !layout) return undefined;
  return { row, layout, above: offset === 0 ? (page.linesAbove ?? []) : page.layout[offset - 1].lines };
}

/** The history of each open repository, the working tree status, and the selected commit with its summary. */
export function withGraph() {
  return signalStoreFeature(
    withState({
      graphs: {} as Record<string, GraphData>,
      statuses: {} as Record<string, WorkingTreeStatus>,
      selections: {} as Record<string, Selection>,
      summaries: {} as Record<string, SummaryState>,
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
        patchState(store, { selections: drop(store.selections(), id), summaries: drop(store.summaries(), id) });
      }

      /** The selected commit may be gone after a new snapshot: look for it, and clear the selection first when it is not there. */
      async function keepSelection(id: string, loaded: number): Promise<void> {
        const selection = store.selections()[id];
        if (!selection) return;
        let index: number | null = null;
        try {
          index = await service.lookup(id, selection.hash);
        } catch (error) {
          console.error(error);
        }
        if (generation(id) !== loaded || store.selections()[id]?.hash !== selection.hash) return;
        if (index === null) clearSelection(id);
        else patchState(store, { selections: put(store.selections(), id, { hash: selection.hash, index }) });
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
              head: page.head,
              pages: { 0: toCached(page) },
              status: "ready",
              error: null,
            }),
          });
          await keepSelection(id, number);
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
        if (current?.hash === view.row.hash && current.index === index) return;
        patchState(store, { selections: put(store.selections(), id, { hash: view.row.hash, index }) });
        await loadSummary(id, view.row.hash);
      }

      return {
        loadGraph: load,
        ensureRows,

        async loadStatus(id: string): Promise<void> {
          const read = (statusReads.get(id) ?? 0) + 1;
          statusReads.set(id, read);
          try {
            const status = await service.status(id);
            if (statusReads.get(id) === read) patchState(store, { statuses: put(store.statuses(), id, status) });
          } catch (error) {
            console.error(error);
          }
        },

        selectIndex,

        /** Selects a commit by hash, for example a parent. Does nothing when the commit is not in the graph. */
        async selectHash(id: string, hash: string): Promise<void> {
          let index: number | null = null;
          try {
            index = await service.lookup(id, hash);
          } catch (error) {
            console.error(error);
          }
          if (index !== null) await selectIndex(id, index);
        },
        clearSelection,

        dropStatus(id: string): void {
          statusReads.set(id, (statusReads.get(id) ?? 0) + 1);
          patchState(store, { statuses: drop(store.statuses(), id) });
        },

        dropGraph(id: string): void {
          generations.set(id, generation(id) + 1);
          statusReads.set(id, (statusReads.get(id) ?? 0) + 1);
          patchState(store, {
            graphs: drop(store.graphs(), id),
            statuses: drop(store.statuses(), id),
          });
        },

        /** Forgets everything about a repository whose tab closed. */
        forgetGraph(id: string): void {
          generations.set(id, generation(id) + 1);
          statusReads.set(id, (statusReads.get(id) ?? 0) + 1);
          patchState(store, {
            graphs: drop(store.graphs(), id),
            statuses: drop(store.statuses(), id),
            selections: drop(store.selections(), id),
            summaries: drop(store.summaries(), id),
          });
        },
      };
    }),
  );
}

function emptyGraph(): GraphData {
  return { version: 0, rowCount: 0, columnCount: 0, headRow: null, head: { hash: null, branch: null }, pages: {}, status: "loading", error: null };
}
