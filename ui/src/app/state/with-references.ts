import { inject } from "@angular/core";
import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import { RepositoryService } from "../core/repository-service";
import { samePath } from "../core/same-path";
import { References, SidebarState } from "../core/repository-types";
import { drop, put } from "./keyed";
import { errorText } from "./notice";

const NOTHING_COLLAPSED: SidebarState = { collapsedSections: [], collapsedFolders: [] };

/** The saves of one repository while one of them runs. */
interface Saves {
  /** The newest state that waits behind the running save. */
  next?: SidebarState;
  /** The state that a flush already sent beside the running save, and the end of the requests sent that way. */
  sentEarly?: SidebarState;
  early?: Promise<unknown>;
}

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
      /** The number of changed files of each worktree of a repository, by path, as last read for the sidebar. Null when unknown. */
      worktreeChanges: {} as Record<string, Record<string, number | null>>,
    }),
    withMethods((store, service = inject(RepositoryService)) => {
      /** A late answer for a dropped or newer read is thrown away. */
      const reads = new Map<string, number>();
      const next = (id: string) => {
        const read = (reads.get(id) ?? 0) + 1;
        reads.set(id, read);
        return read;
      };
      const changeReads = new Map<string, number>();
      const nextChange = (id: string) => {
        const read = (changeReads.get(id) ?? 0) + 1;
        changeReads.set(id, read);
        return read;
      };

      /** Never throws. A read that fails shows no mark and no error. A repository with one worktree has its tab's own number. */
      async function loadWorktreeChanges(id: string): Promise<void> {
        if ((store.references()[id]?.worktrees.length ?? 0) < 2) return;
        const read = nextChange(id);
        try {
          const answer = await service.worktreeChanges(id);
          if (changeReads.get(id) !== read) return;
          const counts = Object.fromEntries(answer.worktrees.map((tree) => [tree.path, tree.changedFiles]));
          patchState(store, { worktreeChanges: put(store.worktreeChanges(), id, counts) });
        } catch (error) {
          console.error(error);
          if (changeReads.get(id) === read) patchState(store, { worktreeChanges: drop(store.worktreeChanges(), id) });
        }
      }
      /**
       * Saves go one after the other, so that an older state never arrives after a newer one. Only the newest state waits behind a
       * running save. A flush sends it at once, because a page that goes away never gets to the end of the running one.
       */
      const saves = new Map<string, Saves>();
      const send = (id: string, state: SidebarState): Promise<unknown> => service.saveSidebarState(id, state).catch((error) => console.error(error));

      async function save(id: string, first: SidebarState): Promise<void> {
        const own: Saves = {};
        saves.set(id, own);
        // A page that stays (it was only hidden) sends a flushed state once more here, after the older requests have ended.
        for (let state: SidebarState | undefined = first; state; state = own.next) {
          own.next = undefined;
          await send(id, state);
          await own.early;
        }
        saves.delete(id);
      }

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
        const running = saves.get(id);
        if (running) running.next = state;
        else void save(id, state);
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
            if (reads.get(id) !== read) return;
            patchState(store, { references: put(store.references(), id, references), referenceErrors: drop(store.referenceErrors(), id) });
            void loadWorktreeChanges(id);
          } catch (error) {
            console.error(error);
            if (reads.get(id) === read) patchState(store, { referenceErrors: put(store.referenceErrors(), id, errorText(error)) });
          }
        },
        loadWorktreeChanges,
        /** The last number of a tab that closed stays with its worktree, which from now on has no tab to follow. */
        keepWorktreeChanges(path: string, changedFiles: number | null): void {
          const kept = Object.entries(store.worktreeChanges()).map(([id, counts]) => [
            id,
            Object.fromEntries(Object.entries(counts).map(([tree, count]) => [tree, samePath(tree, path) ? changedFiles : count])),
          ]);
          patchState(store, { worktreeChanges: Object.fromEntries(kept) });
        },
        setReferenceFilter: (text: string) => patchState(store, { referenceFilter: text }),
        toggleSection: (id: string, key: string) => change(id, (state) => ({ ...state, collapsedSections: toggled(state.collapsedSections, key) })),
        toggleFolder: (id: string, key: string) => change(id, (state) => ({ ...state, collapsedFolders: toggled(state.collapsedFolders, key) })),
        /** Sends every state that still waits, when the page is being hidden or closed. */
        flushSidebarStates(): void {
          for (const [id, own] of saves) {
            if (!own.next || own.next === own.sentEarly) continue;
            own.sentEarly = own.next;
            own.early = Promise.all([own.early, send(id, own.next)]);
          }
        },
        dropReferences(id: string): void {
          next(id);
          nextChange(id);
          patchState(store, { references: drop(store.references(), id), referenceErrors: drop(store.referenceErrors(), id), worktreeChanges: drop(store.worktreeChanges(), id) });
        },
        /** Forgets everything about a repository whose tab closed. */
        forgetReferences(id: string): void {
          next(id);
          nextChange(id);
          patchState(store, { references: drop(store.references(), id), referenceErrors: drop(store.referenceErrors(), id), sidebarStates: drop(store.sidebarStates(), id), worktreeChanges: drop(store.worktreeChanges(), id) });
        },
      };
    }),
  );
}
