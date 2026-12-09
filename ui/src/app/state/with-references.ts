import { inject } from "@angular/core";
import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import { RepositoryService } from "../core/repository-service";
import { References } from "../core/repository-types";
import { drop, put } from "./keyed";

/** Branches, remotes, tags, stashes and worktrees of each open repository. The sidebar (step 4.4) builds on this. */
export function withReferences() {
  return signalStoreFeature(
    withState({
      references: {} as Record<string, References>,
      referenceFilter: "",
    }),
    withMethods((store, service = inject(RepositoryService)) => {
      /** A late answer for a dropped or newer read is thrown away. */
      const reads = new Map<string, number>();
      const next = (id: string) => {
        const read = (reads.get(id) ?? 0) + 1;
        reads.set(id, read);
        return read;
      };

      return {
        /** Never throws. Without an answer the previous references stay. */
        async loadReferences(id: string): Promise<void> {
          const read = next(id);
          try {
            const references = await service.references(id);
            if (reads.get(id) === read) patchState(store, { references: put(store.references(), id, references) });
          } catch (error) {
            console.error(error);
          }
        },
        setReferenceFilter: (text: string) => patchState(store, { referenceFilter: text }),
        dropReferences(id: string): void {
          next(id);
          patchState(store, { references: drop(store.references(), id) });
        },
      };
    }),
  );
}
