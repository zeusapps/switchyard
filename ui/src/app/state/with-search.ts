import { inject } from "@angular/core";
import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import { RepositoryService } from "../core/repository-service";
import { drop, put } from "./keyed";

/** The search box of a repository and what it found. A tab that has an entry has its search open. */
export interface SearchState {
  /** What is typed in the box. */
  text: string;
  /** The text the rows were found for, or null before the first answer. */
  searched: string | null;
  /** The snapshot version the row indices belong to. Rows of an older snapshot than the graph's are not shown. */
  version: number;
  /** Row indices of the matches, in order. */
  rows: number[];
  count: number;
  /** An answer is on its way. */
  searching: boolean;
}

function empty(text = ""): SearchState {
  return { text, searched: null, version: 0, rows: [], count: 0, searching: false };
}

/** The search of each open repository. */
export function withSearch() {
  return signalStoreFeature(
    withState({ searches: {} as Record<string, SearchState> }),
    withMethods((store, service = inject(RepositoryService)) => {
      const running = new Map<string, AbortController>();

      function patch(id: string, change: Partial<SearchState>): void {
        const current = store.searches()[id];
        if (current) patchState(store, { searches: put(store.searches(), id, { ...current, ...change }) });
      }

      return {
        /** Opens the search box. An open one stays as it is. */
        openSearch(id: string): void {
          if (!store.searches()[id]) patchState(store, { searches: put(store.searches(), id, empty()) });
        },

        setSearchText: (id: string, text: string) => patch(id, { text }),

        /** Searches the graph of a repository for `text`. A newer search for the same repository cancels the one still running. */
        async runSearch(id: string, text: string): Promise<void> {
          running.get(id)?.abort();
          const before = store.searches()[id];
          if (!before) return;
          if (text.trim() === "") {
            patchState(store, { searches: put(store.searches(), id, empty(before.text)) });
            return;
          }
          const controller = new AbortController();
          running.set(id, controller);
          patch(id, { searching: true });
          try {
            const result = await service.search(id, text, controller.signal);
            if (controller.signal.aborted) return;
            patch(id, { searched: text, version: result.version, rows: result.rows, count: result.count, searching: false });
          } catch (error) {
            if (controller.signal.aborted) return;
            console.error(error);
            patch(id, { searching: false });
          } finally {
            if (running.get(id) === controller) running.delete(id);
          }
        },

        dropSearch(id: string): void {
          running.get(id)?.abort();
          running.delete(id);
          patchState(store, { searches: drop(store.searches(), id) });
        },
      };
    }),
  );
}
