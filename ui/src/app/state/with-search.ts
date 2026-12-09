import { inject } from "@angular/core";
import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import { RepositoryService } from "../core/repository-service";
import { drop, put } from "./keyed";

export interface SearchState {
  text: string;
  /** Row indices of the matches, in order, for a snapshot version. */
  rows: number[];
  count: number;
  /** The index in `rows` of the current match, or -1. */
  current: number;
}

/** The search of each open repository. The search box and match navigation (step 4.5) build on this. */
export function withSearch() {
  return signalStoreFeature(
    withState({ searches: {} as Record<string, SearchState> }),
    withMethods((store, service = inject(RepositoryService)) => {
      const running = new Map<string, AbortController>();

      return {
        /** Searches the graph of a repository. A newer search for the same repository cancels the one still running. */
        async runSearch(id: string, text: string): Promise<void> {
          running.get(id)?.abort();
          if (text.trim() === "") {
            patchState(store, { searches: drop(store.searches(), id) });
            return;
          }
          const controller = new AbortController();
          running.set(id, controller);
          try {
            const result = await service.search(id, text, controller.signal);
            if (controller.signal.aborted) return;
            patchState(store, { searches: put(store.searches(), id, { text, rows: result.rows, count: result.count, current: -1 }) });
          } catch (error) {
            if (!controller.signal.aborted) console.error(error);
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
