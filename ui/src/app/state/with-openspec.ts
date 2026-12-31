import { inject } from "@angular/core";
import { patchState, signalStoreFeature, type, withMethods, withState } from "@ngrx/signals";
import { FileListMode } from "../core/api-client";
import { ChangeReadError, RepositoryService } from "../core/repository-service";
import { ChangedFile, OpenSpec, OpenSpecEntry } from "../core/repository-types";
import { openSpecRows, shownFolders } from "../layout/openspec-list/openspec-rows";
import { drop, put } from "./keyed";

/** One folder below the OpenSpec folder, as far as it was read. */
export interface OpenSpecRead {
  status: "loading" | "ready" | "failed";
  entries: OpenSpecEntry[];
  /** The message when the read failed. */
  error: string | null;
}

/** The uncommitted changes of a tab, read for the badges while the selection shows something else. */
export interface OpenSpecMarks {
  unstaged: ChangedFile[];
  staged: ChangedFile[];
}

/**
 * The OpenSpec folder of each tab: the overview, the folders that were read and what the user folded. Folds are by the path below the
 * folder. The folder is read from the disk and nothing is written into it; the only write is the setting of its place.
 */
export function withOpenSpec() {
  return signalStoreFeature(
    { state: type<{ fileListMode: FileListMode }>() },
    withState({
      /** No entry: not read yet. */
      openSpecs: {} as Record<string, OpenSpec>,
      openSpecReads: {} as Record<string, Record<string, OpenSpecRead>>,
      /** What the user opened (true) or closed (false). Without an entry only the change of the worktree is open. */
      openSpecFolds: {} as Record<string, Record<string, boolean>>,
      openSpecMarks: {} as Record<string, OpenSpecMarks>,
    }),
    withMethods((store, service = inject(RepositoryService)) => {
      /** The newest request of each thing that is read: an older answer never replaces a newer one. */
      const newest = new Map<string, number>();
      let requests = 0;

      function begin(key: string): () => boolean {
        const mine = ++requests;
        newest.set(key, mine);
        return () => newest.get(key) === mine;
      }

      function patchRead(id: string, folder: string, read: OpenSpecRead): void {
        patchState(store, { openSpecReads: put(store.openSpecReads(), id, { ...store.openSpecReads()[id], [folder]: read }) });
      }

      /** Reads a folder. What is shown of it stays until the answer comes. */
      async function readFolder(id: string, folder: string): Promise<void> {
        const current = begin(`${id}\0${folder}`);
        const shown = store.openSpecReads()[id]?.[folder];
        if (shown?.status !== "ready") patchRead(id, folder, { status: "loading", entries: [], error: null });
        try {
          const entries = await service.openSpecFolder(id, folder);
          if (current()) patchRead(id, folder, { status: "ready", entries, error: null });
        } catch (error) {
          if (!current()) return;
          // A folder that went before the overview said so is no fault of the app.
          if (!(error instanceof ChangeReadError && error.status === 404)) console.error(error);
          patchRead(id, folder, { status: "failed", entries: [], error: error instanceof Error ? error.message : String(error) });
        }
      }

      /** The folders that a row of the list shows now. */
      function shown(id: string): string[] {
        const folder = store.openSpecs()[id]?.folder;
        return folder ? shownFolders(openSpecRows(folder, store.openSpecReads()[id] ?? {}, store.openSpecFolds()[id] ?? {})) : [];
      }

      /**
       * Reads the shown folders that are not in `done`, each one after the folder that holds it: its new contents say whether the
       * folder below it is still there.
       */
      async function readShown(id: string, done: Set<string>): Promise<void> {
        for (;;) {
          const waiting = shown(id).filter((folder) => !done.has(folder));
          const next = waiting.filter((folder) => !waiting.some((other) => folder.startsWith(`${other}/`)));
          if (next.length === 0) return;
          for (const folder of next) done.add(folder);
          await Promise.all(next.map((folder) => readFolder(id, folder)));
        }
      }

      function forgetReads(id: string): void {
        for (const key of newest.keys()) if (key.startsWith(`${id}\0`)) newest.delete(key);
        patchState(store, { openSpecReads: drop(store.openSpecReads(), id) });
      }

      /** The reads of a whole tab that run, and whether one more is wanted after each. */
      const loading = new Map<string, { again: boolean; done: Promise<void> }>();

      /**
       * Reads a tab, one read at a time: whatever asks while one runs, however often, is answered by one more read after it, so that a
       * program that writes many files gives few reads.
       */
      function load(id: string): Promise<void> {
        const running = loading.get(id);
        if (running) {
          running.again = true;
          return running.done;
        }
        const mine = { again: false, done: Promise.resolve() };
        loading.set(id, mine);
        mine.done = (async () => {
          try {
            do {
              mine.again = false;
              await read(id);
              // A tab that was forgotten meanwhile is not read again.
            } while (mine.again && loading.get(id) === mine);
          } finally {
            if (loading.get(id) === mine) loading.delete(id);
          }
        })();
        return mine.done;
      }

      /**
       * Reads the overview of a tab and, while the mode is shown, the folders that its rows show. A failed read leaves what was
       * read before.
       */
      async function read(id: string): Promise<void> {
        const current = begin(id);
        let answer: OpenSpec;
        try {
          answer = await service.openSpec(id);
        } catch (error) {
          console.error(error);
          return;
        }
        if (!current()) return;
        const before = store.openSpecs()[id]?.folder;
        patchState(store, { openSpecs: put(store.openSpecs(), id, answer) });
        // Another folder has nothing to do with what was read of the one before.
        if (!answer.folder || (before && before.path !== answer.folder.path)) forgetReads(id);
        if (store.fileListMode() !== "openspec") return;
        await readShown(id, new Set());
        const reads = store.openSpecReads()[id];
        if (!current() || !reads) return;
        // What no row shows is read again when it is shown, so nothing of it is kept.
        const open = new Set(shown(id));
        patchState(store, { openSpecReads: put(store.openSpecReads(), id, Object.fromEntries(Object.entries(reads).filter(([folder]) => open.has(folder)))) });
      }

      return {
        loadOpenSpec: load,

        /**
         * Sets or, with an empty text, clears the place of the OpenSpec folder of the tab's repository, and reads the tab again.
         * Answers with null, or with the reason why the place was refused; the setting is then as before.
         */
        async setOpenSpecPlace(id: string, place: string): Promise<string | null> {
          try {
            await service.setOpenSpecPlace(id, place);
          } catch (error) {
            console.error(error);
            return error instanceof Error ? error.message : String(error);
          }
          void load(id);
          return null;
        },

        /**
         * The user opens or closes a row. A folder is read each time it opens, because the disk may have changed, and so are the
         * open folders below it, which it shows again.
         */
        async setOpenSpecFold(id: string, key: string, open: boolean): Promise<void> {
          const before = new Set(shown(id));
          patchState(store, { openSpecFolds: put(store.openSpecFolds(), id, { ...store.openSpecFolds()[id], [key]: open }) });
          if (open) await readShown(id, before);
        },

        async loadOpenSpecMarks(id: string): Promise<void> {
          const current = begin(`${id}\0\0marks`);
          try {
            const [unstaged, staged] = await Promise.all([service.changes(id, { kind: "unstaged" }), service.changes(id, { kind: "staged" })]);
            if (current()) patchState(store, { openSpecMarks: put(store.openSpecMarks(), id, { unstaged: unstaged.files, staged: staged.files }) });
          } catch (error) {
            // The rows keep the badges they had.
            console.error(error);
          }
        },

        /** For a tab that closed or is not ready. */
        forgetOpenSpec(id: string): void {
          newest.delete(id);
          loading.delete(id);
          forgetReads(id);
          patchState(store, {
            openSpecs: drop(store.openSpecs(), id),
            openSpecFolds: drop(store.openSpecFolds(), id),
            openSpecMarks: drop(store.openSpecMarks(), id),
          });
        },
      };
    }),
  );
}
