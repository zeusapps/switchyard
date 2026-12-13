import { inject } from "@angular/core";
import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import { RepositoryService } from "../core/repository-service";
import { ChangeList, ChangeStatus, ChangeTarget, ChangedFile, DiffFile } from "../core/repository-types";
import { drop, put } from "./keyed";

/** The parts of a file list. A commit, stash or comparison has one, `files`; the working tree has up to three. */
export type FileGroupId = "files" | "conflicted" | "unstaged" | "staged";

export interface ChangePart {
  target: ChangeTarget;
  status: "loading" | "ready" | "failed";
  list: ChangeList | null;
  /** Git's message when the read failed. */
  error: string | null;
}

/** The changes of the active target of a tab, as far as they were read. `key` names the targets. */
export interface ChangesData {
  key: string;
  parts: ChangePart[];
}

/** The file that the user chose in the list. The diff view that opens it is a later task. */
export interface ChosenFile extends DiffFile {
  status: ChangeStatus;
  untracked: boolean;
  conflicted: boolean;
  /** The list it was chosen in: the same path can be in the unstaged and the staged group. */
  group: FileGroupId;
  /** The target whose diff this file has. */
  target: ChangeTarget;
}

/** One group of a file list, for the details panel. */
export interface FileGroup {
  id: FileGroupId;
  title: string | null;
  target: ChangeTarget;
  files: ChangedFile[];
  added: number;
  removed: number;
}

export function targetKey(targets: readonly ChangeTarget[]): string {
  return targets
    .map((target) => (target.kind === "compare" ? `compare:${target.base}:${target.other}:${target.sinceSplit}` : "hash" in target ? `${target.kind}:${target.hash}` : target.kind))
    .join("|");
}

function totals(files: readonly ChangedFile[]): { added: number; removed: number } {
  let added = 0;
  let removed = 0;
  for (const file of files) {
    added += file.added ?? 0;
    removed += file.removed ?? 0;
  }
  return { added, removed };
}

/**
 * The groups of the files that were read. A single target is one untitled group. The working tree is a conflicted group, an unstaged
 * group and a staged group, and an empty group is left out. A part that is not read yet gives no group.
 */
export function groupsOf(data: ChangesData | undefined): FileGroup[] {
  if (!data) return [];
  const [first, second] = data.parts;
  if (first?.target.kind !== "unstaged") {
    const list = first?.list;
    return list && list.files.length > 0 ? [{ id: "files", title: null, target: first.target, files: list.files, added: list.added, removed: list.removed }] : [];
  }
  const groups: FileGroup[] = [];
  const unstaged = first.list?.files ?? [];
  const staged = second?.list?.files ?? [];
  const add = (id: FileGroupId, title: string, target: ChangeTarget, files: ChangedFile[]) => {
    if (files.length > 0) groups.push({ id, title, target, files, ...totals(files) });
  };
  add("conflicted", "Conflicted", first.target, unstaged.filter((file) => file.conflicted));
  add("unstaged", "Unstaged", first.target, unstaged.filter((file) => !file.conflicted));
  if (second) add("staged", "Staged", second.target, staged);
  return groups;
}

/**
 * The file lists of each open repository: what the active target changed, the file the user chose and the folders collapsed in the
 * tree. The target comes from the selection (the store's composition decides it) and the lists are read by `RepositoryService`.
 */
export function withChanges() {
  return signalStoreFeature(
    withState({
      changes: {} as Record<string, ChangesData>,
      chosen: {} as Record<string, ChosenFile>,
      /** Keys of the folders collapsed in the tree, `<group>:<folder path>`. They are forgotten when the target changes. */
      collapsedFolders: {} as Record<string, string[]>,
    }),
    withMethods((store, service = inject(RepositoryService)) => {
      /** A newer request for a tab ends the older one: its answer is thrown away and its git process stopped. */
      const running = new Map<string, AbortController>();

      function stop(id: string): void {
        running.get(id)?.abort();
        running.delete(id);
      }

      function patchPart(id: string, key: string, index: number, change: Partial<ChangePart>): void {
        const data = store.changes()[id];
        if (!data || data.key !== key) return;
        const parts = data.parts.map((part, at) => (at === index ? { ...part, ...change } : part));
        patchState(store, { changes: put(store.changes(), id, { key, parts }) });
      }

      async function readPart(id: string, key: string, index: number, target: ChangeTarget, signal: AbortSignal): Promise<void> {
        try {
          const list = await service.changes(id, target, signal);
          if (!signal.aborted) patchPart(id, key, index, { status: "ready", list, error: null });
        } catch (error) {
          if (signal.aborted) return;
          console.error(error);
          patchPart(id, key, index, { status: "failed", list: null, error: error instanceof Error ? error.message : String(error) });
        }
      }

      return {
        /**
         * Reads the files of these targets for a tab. The same targets again do nothing, because commits are immutable; `reread` reads
         * them anyway, keeping what is shown until the answer comes (for the working tree).
         */
        async loadChanges(id: string, targets: readonly ChangeTarget[], reread = false): Promise<void> {
          const key = targetKey(targets);
          const current = store.changes()[id];
          if (current?.key === key && !reread && current.parts.every((part) => part.status !== "failed")) return;
          stop(id);
          const controller = new AbortController();
          running.set(id, controller);
          const same = current?.key === key;
          patchState(store, {
            changes: put(
              store.changes(),
              id,
              same ? { key, parts: current.parts.map((part) => (part.status === "failed" ? { ...part, status: "loading" as const, error: null } : part)) } : { key, parts: targets.map((target) => ({ target, status: "loading" as const, list: null, error: null })) },
            ),
          });
          if (!same) patchState(store, { chosen: drop(store.chosen(), id), collapsedFolders: drop(store.collapsedFolders(), id) });
          await Promise.all(targets.map((target, index) => readPart(id, key, index, target, controller.signal)));
          if (running.get(id) === controller) running.delete(id);
        },

        /** Forgets the file lists of a tab, when nothing is selected or the tab closed. */
        clearChanges(id: string): void {
          stop(id);
          patchState(store, { changes: drop(store.changes(), id), chosen: drop(store.chosen(), id), collapsedFolders: drop(store.collapsedFolders(), id) });
        },

        chooseFile(id: string, file: ChosenFile | null): void {
          patchState(store, { chosen: file ? put(store.chosen(), id, file) : drop(store.chosen(), id) });
        },

        setFolderCollapsed(id: string, folderKey: string, collapsed: boolean): void {
          const keys = store.collapsedFolders()[id] ?? [];
          if (keys.includes(folderKey) === collapsed) return;
          patchState(store, {
            collapsedFolders: put(store.collapsedFolders(), id, collapsed ? [...keys, folderKey] : keys.filter((key) => key !== folderKey)),
          });
        },
        setFoldersCollapsed(id: string, folderKeys: string[]): void {
          patchState(store, { collapsedFolders: put(store.collapsedFolders(), id, folderKeys) });
        },
      };
    }),
  );
}
