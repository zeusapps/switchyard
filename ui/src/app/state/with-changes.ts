import { inject } from "@angular/core";
import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import { RepositoryService } from "../core/repository-service";
import { ChangeList, ChangeTarget, ChangedFile, DiffFile, FileStatus, FolderEntry, WorkingLink } from "../core/repository-types";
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
  status: FileStatus;
  untracked: boolean;
  conflicted: boolean;
  /** The list it was chosen in: the same path can be in the unstaged and the staged group. */
  group: FileGroupId;
  /** The target whose diff this file has. */
  target: ChangeTarget;
}

/** Whether the staging actions apply to an entry: a changed file of the unstaged or the staged group that is not in conflict. */
export function writable(file: { group: FileGroupId; unchanged?: boolean; conflicted?: boolean }): boolean {
  return !file.unchanged && !file.conflicted && (file.group === "unstaged" || file.group === "staged");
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

/** One folder of the version under review, as far as it was read. */
export interface FolderRead {
  status: "loading" | "ready" | "failed";
  entries: FolderEntry[];
  /** Git's message when the read failed. */
  error: string | null;
}

/** The folders that All files read for the active target of a tab: `reads` is by folder path, the root being the empty path. */
export interface FolderData {
  /** The key of the changes these belong to. */
  key: string;
  /** The target whose version is listed: the unstaged group's target in the working tree. */
  target: ChangeTarget;
  group: FileGroupId;
  reads: Record<string, FolderRead>;
  /** The listing shows the links of the working folder, and reads behind them. */
  linked: boolean;
}

export function targetKey(targets: readonly ChangeTarget[]): string {
  const key = (target: ChangeTarget) => {
    switch (target.kind) {
      case "compare": return `compare:${target.base}:${target.other}:${target.sinceSplit}`;
      case "compareWorking": return `compareWorking:${target.base}:${target.sinceSplit}`;
      case "commit":
      case "stash": return `${target.kind}:${target.hash}`;
      default: return target.kind;
    }
  };
  return targets.map(key).join("|");
}

const WORKING_TREE: readonly ChangeTarget[] = [{ kind: "unstaged" }, { kind: "staged" }];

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
export function groupsOf(data: ChangesData | undefined, withListing = false): FileGroup[] {
  if (!data) return [];
  const [first, second] = data.parts;
  if (first?.target.kind !== "unstaged") {
    const list = first?.list;
    return list && (list.files.length > 0 || withListing)
      ? [{ id: "files", title: null, target: first.target, files: list.files, added: list.added, removed: list.removed }]
      : [];
  }
  const groups: FileGroup[] = [];
  const unstaged = first.list?.files ?? [];
  const staged = second?.list?.files ?? [];
  const add = (id: FileGroupId, title: string, target: ChangeTarget, files: ChangedFile[], always = false) => {
    if (files.length > 0 || always) groups.push({ id, title, target, files, ...totals(files) });
  };
  add("conflicted", "Conflicted", first.target, unstaged.filter((file) => file.conflicted));
  // All files shows the working folder's group even when it has no changes, because the unchanged files are listed in it.
  add("unstaged", "Unstaged", first.target, unstaged.filter((file) => !file.conflicted), withListing && first.status === "ready");
  if (second) add("staged", "Staged", second.target, staged);
  return groups;
}

/** The group whose version All files lists, and its target: the working folder in the uncommitted changes, else the one target. */
export function listingOf(data: ChangesData | undefined): { group: FileGroupId; target: ChangeTarget } | null {
  const first = data?.parts[0];
  if (!first) return null;
  return { group: first.target.kind === "unstaged" ? "unstaged" : "files", target: first.target };
}

/** The folders on the way to the changed files of the listed group: every folder that has a change below it. */
export function changedFolders(data: ChangesData | undefined): string[] {
  const folders = new Set<string>();
  for (const file of data?.parts[0]?.list?.files ?? []) {
    const parts = file.path.split("/").slice(0, -1);
    let path = "";
    for (const part of parts) {
      path = path ? `${path}/${part}` : part;
      folders.add(path);
    }
  }
  return [...folders];
}

/** Whether a link of the working folder opens like a folder in All files: it points at a folder that is there. */
export function opens(link: WorkingLink): boolean {
  return link.folder && !link.missing;
}

/** The link to a folder that a folder of All files is, or is behind. */
export function linkAbove(links: readonly WorkingLink[] | undefined, folder: string): WorkingLink | undefined {
  return links?.find((link) => opens(link) && (folder === link.path || folder.startsWith(`${link.path}/`)));
}

/** Whether a file can be marked as resolved, which stages it: only a conflicted one of the uncommitted changes. */
export function resolvable(file: { group: FileGroupId; conflicted?: boolean }): boolean {
  return file.group === "conflicted" && !!file.conflicted;
}

/**
 * A link with changes starts open in All files only while it has at most this many folders with changes, because each open folder
 * behind a link is a read of its own.
 */
export const LINK_FOLDER_LIMIT = 10;

/** Whether a folder of All files is a link with a missing target, or lies below one. */
function lost(links: readonly WorkingLink[], folder: string): boolean {
  return links.some((link) => link.missing && (folder === link.path || folder.startsWith(`${link.path}/`)));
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
      /** Keys of the folders the user opened without changes in All files, which start collapsed. Same keys as the collapsed ones. */
      expandedFolders: {} as Record<string, string[]>,
      /** The folders of the version under review that All files read for each tab. */
      folders: {} as Record<string, FolderData>,
      /** The links of each tab's working folder, as they were read last. */
      links: {} as Record<string, WorkingLink[]>,
      /** The number of the newest complete read of the current changes of each tab. None for a new target until its first one. */
      changesRead: {} as Record<string, number>,
      /** How many reads of the current changes of each tab have begun: each read has the number that this was when it began. */
      changesBegun: {} as Record<string, number>,
    }),
    withMethods((store, service = inject(RepositoryService)) => {
      /** A newer request for a tab ends the older one: its answer is thrown away and its git process stopped. */
      const running = new Map<string, AbortController>();
      /** The newest `loadChanges` of a tab that reads, from its start to its end. */
      const reading = new Map<string, Promise<void>>();

      function stop(id: string): void {
        running.get(id)?.abort();
        running.delete(id);
      }

      /** The reads of folders of a tab end together when its target changes. */
      const foldersRunning = new Map<string, AbortController>();

      /** The refresh of the open folders is a batch of its own: a newer refresh ends the older one. */
      const refreshing = new Map<string, AbortController>();
      /** What is read behind links after a read of the links. A newer read of the links or a newer refresh ends it. */
      const behind = new Map<string, AbortController>();
      /** The newest request of each folder: an older answer never replaces a newer one, whatever the order they arrive in. */
      const newest = new Map<string, number>();
      let requests = 0;

      function stopFolders(id: string): void {
        foldersRunning.get(id)?.abort();
        foldersRunning.delete(id);
        refreshing.get(id)?.abort();
        refreshing.delete(id);
        behind.get(id)?.abort();
        behind.delete(id);
      }

      /** The links that a tab's listing shows: those of the working folder, or none. */
      function linksOf(id: string): readonly WorkingLink[] {
        return store.folders()[id]?.linked ? (store.links()[id] ?? []) : [];
      }

      function patchFolder(id: string, key: string, folder: string, read: FolderRead): void {
        const data = store.folders()[id];
        if (!data || data.key !== key) return;
        patchState(store, { folders: put(store.folders(), id, { ...data, reads: { ...data.reads, [folder]: read } }) });
      }

      /**
       * Reads one folder. A folder that is read or being read is left alone unless `replace`, which keeps what is shown until the
       * answer comes. A refresh batch passes its own signal.
       */
      async function readFolder(id: string, folder: string, replace: boolean, batch?: AbortSignal): Promise<void> {
        const data = store.folders()[id];
        if (!data) return;
        const existing = data.reads[folder];
        if (!replace && (existing?.status === "loading" || existing?.status === "ready")) return;
        let signal = batch;
        if (!signal) {
          let controller = foldersRunning.get(id);
          if (!controller) foldersRunning.set(id, (controller = new AbortController()));
          signal = controller.signal;
        }
        const request = `${id}\0${folder}`;
        const mine = ++requests;
        newest.set(request, mine);
        const current = () => !signal.aborted && newest.get(request) === mine;
        if (!existing || existing.status === "failed") patchFolder(id, data.key, folder, { status: "loading", entries: [], error: null });
        try {
          const link = linkAbove(linksOf(id), folder);
          const entries = link ? await service.linkFolder(id, link.path, folder.slice(link.path.length + 1), signal) : await service.folder(id, data.target, folder, signal);
          if (current()) patchFolder(id, data.key, folder, { status: "ready", entries, error: null });
        } catch (error) {
          if (!current()) return;
          console.error(error);
          patchFolder(id, data.key, folder, { status: "failed", entries: [], error: error instanceof Error ? error.message : String(error) });
        }
      }

      /** The folders to show open: the root, those with a change and those the user opened, and the folders above them. A collapsed folder is read only when a folder under it is open, so that folder shows its contents when the user opens the collapsed one again. A link without changes behind it starts collapsed, and nothing behind it is read until the user opens it. */
      function openFolders(id: string, group: string): Set<string> {
        const changes = store.changes()[id];
        const closed = new Set(store.collapsedFolders()[id] ?? []);
        const prefix = `${group}:`;
        const open = new Set([""]);
        const candidates = [...changedFolders(changes), ...(store.expandedFolders()[id] ?? []).filter((key) => key.startsWith(prefix)).map((key) => key.slice(prefix.length))];
        for (const folder of candidates) {
          if (closed.has(prefix + folder)) continue;
          for (let at = folder.indexOf("/"); ; at = folder.indexOf("/", at + 1)) {
            open.add(at < 0 ? folder : folder.slice(0, at));
            if (at < 0) break;
          }
        }
        const opened = store.expandedFolders()[id] ?? [];
        const changed = changedFolders(changes);
        /** Whether the link starts closed: nothing changed behind it, or so much that reading it all would take long. */
        const startsClosed = (link: string) => {
          if (!changed.includes(link)) return true;
          return changed.filter((folder) => folder === link || folder.startsWith(`${link}/`)).length > LINK_FOLDER_LIMIT;
        };
        // Until the links are read it is not known which folders are behind one. With very many changed folders only the root is read
        // until then, so that a link's folders are not read for nothing.
        const unknown = !!store.folders()[id]?.linked && !store.links()[id] && changed.length > LINK_FOLDER_LIMIT;
        for (const folder of open) {
          if (unknown && folder) open.delete(folder);
          const link = linkAbove(linksOf(id), folder);
          if (link && (closed.has(prefix + link.path) || (!opened.includes(prefix + link.path) && startsClosed(link.path)))) open.delete(folder);
          // Nothing is read at or behind a link whose target is gone: git would answer with an empty folder, and the row would hide.
          if (!changed.includes(folder) && lost(linksOf(id), folder)) open.delete(folder);
        }
        return open;
      }

      /**
       * A refresh of the working folder: the folders that are open are read again, and every other read is forgotten, so it is read
       * when the user opens it.
       */
      async function refreshFolders(id: string): Promise<void> {
        const data = store.folders()[id];
        const changes = store.changes()[id];
        if (!data || !changes) return;
        const open = openFolders(id, data.group);
        const reads: Record<string, FolderRead> = {};
        for (const [folder, read] of Object.entries(data.reads)) if (open.has(folder)) reads[folder] = read;
        patchState(store, { folders: put(store.folders(), id, { ...data, reads }) });
        refreshing.get(id)?.abort();
        const controller = new AbortController();
        refreshing.set(id, controller);
        // What is behind a link is read again when the links are, which is with every read of the changes (`setLinks`).
        await Promise.all([...open].filter((folder) => !linkAbove(linksOf(id), folder)).map((folder) => readFolder(id, folder, true, controller.signal)));
        if (refreshing.get(id) === controller) refreshing.delete(id);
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
          if (same) {
            refreshing.get(id)?.abort();
            behind.get(id)?.abort();
          }
          patchState(store, {
            changes: put(
              store.changes(),
              id,
              same ? { key, parts: current.parts.map((part) => (part.status === "failed" ? { ...part, status: "loading" as const, error: null } : part)) } : { key, parts: targets.map((target) => ({ target, status: "loading" as const, list: null, error: null })) },
            ),
          });
          if (!same) {
            stopFolders(id);
            patchState(store, {
              chosen: drop(store.chosen(), id),
              collapsedFolders: drop(store.collapsedFolders(), id),
              expandedFolders: drop(store.expandedFolders(), id),
              folders: drop(store.folders(), id),
              changesRead: drop(store.changesRead(), id),
              changesBegun: drop(store.changesBegun(), id),
            });
          }
          const serial = (store.changesBegun()[id] ?? 0) + 1;
          patchState(store, { changesBegun: put(store.changesBegun(), id, serial) });
          const done: Promise<void> = (async () => {
            await Promise.all(targets.map((target, index) => readPart(id, key, index, target, controller.signal)));
            if (running.get(id) === controller) running.delete(id);
            if (!controller.signal.aborted) patchState(store, { changesRead: put(store.changesRead(), id, serial) });
            // A refresh reads the open folders again too, keeping their rows until the answers come.
            if (same && reread && !controller.signal.aborted) await refreshFolders(id);
          })().finally(() => {
            if (reading.get(id) === done) reading.delete(id);
          });
          reading.set(id, done);
          await done;
        },

        /** The lists of a tab's uncommitted changes when they are the shown ones, read in full and not being read again; else null. */
        shownWorkingChanges(id: string): ChangesData | null {
          const data = store.changes()[id];
          return data?.key === targetKey(WORKING_TREE) && !reading.has(id) && data.parts.every((part) => part.status === "ready") ? data : null;
        },

        /** Reads the lists of the uncommitted changes beside what is shown, which stays, as does the selection. */
        async readWorkingChanges(id: string): Promise<ChangesData> {
          const parts = await Promise.all(WORKING_TREE.map(async (target): Promise<ChangePart> => ({ target, status: "ready", list: await service.changes(id, target), error: null })));
          return { key: targetKey(WORKING_TREE), parts };
        },

        /** The end of the read of a tab's lists that runs now, or undefined while none runs. */
        changesReading(id: string): Promise<void> | undefined {
          return reading.get(id);
        },

        /**
         * For All files: reads the root, every folder on the way to a change and the folders the user opened, all at once, for the targets whose changes are read.
         * What was read already is kept; a new target starts again. `linked` says whether the listing shows the links of the working
         * folder; without it the uncommitted changes do and another version does not.
         */
        async syncFolders(id: string, linked?: boolean): Promise<void> {
          const data = store.changes()[id];
          const listing = listingOf(data);
          if (!data || !listing || data.parts[0].status !== "ready") return;
          const current = store.folders()[id];
          const shows = linked ?? listing.target.kind === "unstaged";
          if (!current || current.key !== data.key) {
            stopFolders(id);
            patchState(store, { folders: put(store.folders(), id, { key: data.key, target: listing.target, group: listing.group, reads: {}, linked: shows }) });
          } else if (current.linked !== shows) {
            // The links go away or come back: what was read behind them is forgotten or read through them again.
            const links = store.links()[id];
            const reads = shows ? current.reads : Object.fromEntries(Object.entries(current.reads).filter(([folder]) => !linkAbove(links, folder)));
            patchState(store, { folders: put(store.folders(), id, { ...current, reads, linked: shows }) });
            if (shows) await Promise.all([...openFolders(id, listing.group)].filter((folder) => linkAbove(links, folder)).map((folder) => readFolder(id, folder, true)));
          }
          await Promise.all([...openFolders(id, listing.group)].map((folder) => readFolder(id, folder, false)));
        },

        /**
         * Reads a folder of the listed version when the user opens it. A folder whose read failed is read again. Behind a link it is
         * read again each time, because the app does not watch the target; a link also reads the folders that are open behind it.
         */
        async loadFolder(id: string, folder: string): Promise<void> {
          const link = linkAbove(linksOf(id), folder);
          if (!link) return readFolder(id, folder, false);
          const under = folder === link.path ? [...openFolders(id, store.folders()[id].group)].filter((open) => open.startsWith(`${folder}/`)) : [];
          await Promise.all([folder, ...under].map((open) => readFolder(id, open, true)));
        },

        /**
         * Takes the links of a tab's working folder as they were just read. What is open behind a link is read again, and what was
         * read behind a link that is gone, or whose target is gone, is forgotten. `signal` ends the reads of the folders, as a newer
         * read of the links or a newer refresh does.
         */
        async setLinks(id: string, links: WorkingLink[], signal?: AbortSignal): Promise<void> {
          const previous = linksOf(id);
          patchState(store, { links: put(store.links(), id, links) });
          const data = store.folders()[id];
          if (!data?.linked) return;
          const gone = previous.filter((link) => opens(link) && !links.some((other) => other.path === link.path && opens(other)));
          const wasBehind = (folder: string) => !!linkAbove(gone, folder);
          const changed = changedFolders(store.changes()[id]);
          const kept = Object.entries(data.reads).filter(([folder]) => !wasBehind(folder) && (changed.includes(folder) || !lost(links, folder)));
          if (kept.length < Object.keys(data.reads).length) patchState(store, { folders: put(store.folders(), id, { ...data, reads: Object.fromEntries(kept) }) });
          behind.get(id)?.abort();
          const batch = new AbortController();
          behind.set(id, batch);
          if (signal?.aborted) batch.abort();
          signal?.addEventListener("abort", () => batch.abort(), { once: true });
          // What is behind a link is read again. The other open folders are read only when they were not: before the first read of the links.
          await Promise.all(
            [...openFolders(id, data.group)].map((folder) => (wasBehind(folder) || linkAbove(links, folder) ? readFolder(id, folder, true, batch.signal) : readFolder(id, folder, false))),
          );
        },

        /** Forgets the folders that were read, when All files is not shown any more. The opened and collapsed folders stay. */
        forgetFolders(id: string): void {
          if (!store.folders()[id]) return;
          stopFolders(id);
          patchState(store, { folders: drop(store.folders(), id) });
        },

        /** Forgets the file lists of a tab, when nothing is selected or the tab closed. */
        clearChanges(id: string): void {
          stop(id);
          stopFolders(id);
          patchState(store, {
            changes: drop(store.changes(), id),
            chosen: drop(store.chosen(), id),
            collapsedFolders: drop(store.collapsedFolders(), id),
            expandedFolders: drop(store.expandedFolders(), id),
            folders: drop(store.folders(), id),
            links: drop(store.links(), id),
            changesRead: drop(store.changesRead(), id),
            changesBegun: drop(store.changesBegun(), id),
          });
        },

        chooseFile(id: string, file: ChosenFile | null): void {
          patchState(store, { chosen: file ? put(store.chosen(), id, file) : drop(store.chosen(), id) });
        },

        /** A folder is closed or opened by the user. Both lists are kept: All files starts unchanged folders closed, the tree starts all open. */
        setFolderCollapsed(id: string, folderKey: string, collapsed: boolean): void {
          const closed = store.collapsedFolders()[id] ?? [];
          const opened = store.expandedFolders()[id] ?? [];
          const nextClosed = collapsed ? (closed.includes(folderKey) ? closed : [...closed, folderKey]) : closed.filter((key) => key !== folderKey);
          const nextOpened = collapsed ? opened.filter((key) => key !== folderKey) : opened.includes(folderKey) ? opened : [...opened, folderKey];
          const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((key, at) => key === b[at]);
          const closedChanged = !same(nextClosed, closed);
          const openedChanged = !same(nextOpened, opened);
          if (!closedChanged && !openedChanged) return;
          patchState(store, {
            ...(closedChanged ? { collapsedFolders: put(store.collapsedFolders(), id, nextClosed) } : {}),
            ...(openedChanged ? { expandedFolders: put(store.expandedFolders(), id, nextOpened) } : {}),
          });
        },
        setFoldersCollapsed(id: string, folderKeys: string[], openedKeys: string[] = []): void {
          patchState(store, {
            collapsedFolders: put(store.collapsedFolders(), id, folderKeys),
            expandedFolders: put(store.expandedFolders(), id, openedKeys),
          });
        },
      };
    }),
  );
}
