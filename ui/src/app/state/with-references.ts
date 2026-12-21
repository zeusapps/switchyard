import { inject } from "@angular/core";
import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import { RepositoryService } from "../core/repository-service";
import { References, SidebarState } from "../core/repository-types";
import { drop, put } from "./keyed";
import { errorText } from "./notice";

const NOTHING_COLLAPSED: SidebarState = { collapsedSections: [], collapsedFolders: [] };

/** Branches, remotes, tags, stashes and worktrees of each open repository, the sidebar's filter, and what is collapsed. */
export function withReferences() {
  return signalStoreFeature(
    withState({
      references: {} as Record<string, References>,
      referenceFilter: "",
      /** Why the last read of a repository's references failed, by repository. Gone after the next read that succeeds. */
      referenceErrors: {} as Record<string, string>,
      /** What the user collapsed, for each repository. The backend keeps it with the repository's preferences. */
      sidebarStates: {} as Record<string, SidebarState>,
    }),
    withMethods((store, service = inject(RepositoryService)) => {
      /** A late answer for a dropped or newer read is thrown away. */
      const reads = new Map<string, number>();
      const next = (id: string) => {
        const read = (reads.get(id) ?? 0) + 1;
        reads.set(id, read);
        return read;
      };
      /** Saves go one after the other, so that an older state never arrives after a newer one. */
      const saves = new Map<string, Promise<void>>();

      async function loadSidebarState(id: string): Promise<void> {
        try {
          const state = await service.sidebarState(id);
          // A toggle made while the read was running wins.
          if (!store.sidebarStates()[id]) patchState(store, { sidebarStates: put(store.sidebarStates(), id, state) });
        } catch (error) {
          console.error(error);
        }
      }

      function change(id: string, update: (state: SidebarState) => SidebarState): void {
        const state = update(store.sidebarStates()[id] ?? NOTHING_COLLAPSED);
        patchState(store, { sidebarStates: put(store.sidebarStates(), id, state) });
        const previous = saves.get(id) ?? Promise.resolve();
        saves.set(
          id,
          previous.then(() => service.saveSidebarState(id, state)).then(
            () => undefined,
            (error) => console.error(error),
          ),
        );
      }

      const toggled = (list: string[], key: string) => (list.includes(key) ? list.filter((entry) => entry !== key) : [...list, key]);

      return {
        /**
         * Never throws. Without an answer the previous references stay, and the failure's words are kept in `referenceErrors`
         * for the sidebar. The collapsed state is read once for a repository.
         */
        async loadReferences(id: string): Promise<void> {
          const read = next(id);
          if (!store.sidebarStates()[id]) void loadSidebarState(id);
          try {
            const references = await service.references(id);
            if (reads.get(id) === read) patchState(store, { references: put(store.references(), id, references), referenceErrors: drop(store.referenceErrors(), id) });
          } catch (error) {
            console.error(error);
            if (reads.get(id) === read) patchState(store, { referenceErrors: put(store.referenceErrors(), id, errorText(error)) });
          }
        },
        setReferenceFilter: (text: string) => patchState(store, { referenceFilter: text }),
        toggleSection: (id: string, key: string) => change(id, (state) => ({ ...state, collapsedSections: toggled(state.collapsedSections, key) })),
        toggleFolder: (id: string, key: string) => change(id, (state) => ({ ...state, collapsedFolders: toggled(state.collapsedFolders, key) })),
        dropReferences(id: string): void {
          next(id);
          patchState(store, { references: drop(store.references(), id), referenceErrors: drop(store.referenceErrors(), id) });
        },
        /** Forgets everything about a repository whose tab closed. */
        forgetReferences(id: string): void {
          next(id);
          saves.delete(id);
          patchState(store, { references: drop(store.references(), id), referenceErrors: drop(store.referenceErrors(), id), sidebarStates: drop(store.sidebarStates(), id) });
        },
      };
    }),
  );
}
