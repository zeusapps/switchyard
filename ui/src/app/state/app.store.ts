import { computed, effect, inject, untracked } from "@angular/core";
import { signalStore, signalStoreFeature, type, withComputed, withHooks, withMethods } from "@ngrx/signals";
import { FileListMode, Theme } from "../core/api-client";
import { applyTheme } from "../core/document-theme";
import { RepositoryService } from "../core/repository-service";
import { ChangeTarget, RepositoryChange, TabList, WorkingTreeStatus } from "../core/repository-types";
import { withAppInfo } from "./with-app-info";
import { withUpdates } from "./with-updates";
import { withConnection } from "./with-connection";
import { withGitStatus } from "./with-git-status";
import { ChosenFile, targetKey, withChanges } from "./with-changes";
import { messageOf, withWrites } from "./with-writes";
import { draftReason, stashDraftReason, withDrafts } from "./with-drafts";
import { OpenDiff, withDiff } from "./with-diff";
import { Comparison, GraphData, Selection, rowAt, withGraph } from "./with-graph";
import { withOverlay } from "./with-overlay";
import { withColorThemes } from "./with-color-themes";
import { withFileIcons } from "./with-file-icons";
import { withPreferences } from "./with-preferences";
import { withAuthorPictures } from "./with-author-pictures";
import { withReferences } from "./with-references";
import { withRefWrites } from "./with-ref-writes";
import { withIntegration } from "./with-integration";
import { withRemoval } from "./with-removal";
import { withCreation } from "./with-creation";
import { withAgents } from "./with-agents";
import { toolbarState } from "./toolbar-state";
import { waitingText, withSync } from "./with-sync";
import { withRepositories } from "./with-repositories";
import { withSearch } from "./with-search";
import { withMascot } from "./with-mascot";
import { withOpenSpec } from "./with-openspec";

const SEARCH_DELAY_MS = 250;
const CLOSING_GRACE_MS = 1500;
// signalStore takes at most 15 features, so these two are joined in one.
// The app info and the updates of an installed release are joined for the same reason.
const infoAndUpdates = signalStoreFeature(withAppInfo(), withUpdates());
// The pictures of people follow the preference that turns them off, so they are joined with the preferences.
// The OpenSpec folder reads its folders only while the preference of the file list's mode shows it, so it is joined with them too.
const preferencesAndPictures = signalStoreFeature(withPreferences(), withAuthorPictures(), withOpenSpec());
const searchAndOverlay = signalStoreFeature(withSearch(), withOverlay());
// The same limit is why the writes (with-writes.ts) and the commit message drafts (with-drafts.ts) are joined with the changes they follow.
const changesAndWrites = signalStoreFeature(withChanges(), withWrites(), withDrafts());
// The sync of step 8, the writes of branches, tags and stashes, and the merges, rebases and conflicts of step 10 follow the references they change.
const worktrees = signalStoreFeature(withRemoval(), withCreation(), withAgents());
const referencesAndSync = signalStoreFeature(withReferences(), withSync(), withRefWrites(), withIntegration(), worktrees);
// The file icons follow the color mode, so they are joined with the color themes.
const colorThemesAndFileIcons = signalStoreFeature({ state: type<{ theme: Theme; lightTheme: string; darkTheme: string }>() }, withColorThemes(), withFileIcons());

/**
 * What a comparison reads. Two commits are compared from the older (the larger row index) to the newer unless swapped; with the
 * uncommitted changes the commit, which is the selection then, is always the base.
 */
function comparisonTargetOf(selection: Selection, comparison: Comparison): ChangeTarget {
  if (comparison.working) return { kind: "compareWorking", base: selection.hash, sinceSplit: comparison.sinceSplit };
  const [older, newer] = selection.index >= comparison.index ? [selection, comparison] : [comparison, selection];
  const [base, other] = comparison.swapped ? [newer, older] : [older, newer];
  return { kind: "compare", base: base.hash, other: other.hash, sinceSplit: comparison.sinceSplit };
}

export const AppStore = signalStore(
  { providedIn: "root" },
  infoAndUpdates,
  withGitStatus(),
  preferencesAndPictures,
  colorThemesAndFileIcons,
  withConnection(),
  withRepositories(),
  referencesAndSync,
  withGraph(),
  changesAndWrites,
  withDiff(),
  searchAndOverlay,
  withMascot(),
  withComputed((store) => {
    const stagedCount = (id: string) => store.changes()[id]?.parts.find((part) => part.target.kind === "staged")?.list?.files.length ?? 0;
    // The kind alone: a progress message changes the run but not this, so the toolbar and the command list are not rebuilt by it.
    const activeRunKind = computed(() => store.syncRuns()[store.activeId() ?? ""]?.kind ?? null);
    return {
      /** The graph of the active tab as far as it was read, or undefined before the first page. */
      activeGraph: computed<GraphData | undefined>(() => store.graphs()[store.activeId() ?? ""]),
      activeStatus: computed<WorkingTreeStatus | undefined>(() => store.statuses()[store.activeId() ?? ""]),
      activeSelection: computed(() => store.selections()[store.activeId() ?? ""] ?? null),
      activeSummary: computed(() => store.summaries()[store.activeId() ?? ""] ?? null),
      activePlace: computed(() => store.places()[store.activeId() ?? ""] ?? null),
      activeWorkingTreeSelected: computed(() => store.workingTreeSelected()[store.activeId() ?? ""] ?? false),
      activeComparison: computed(() => store.comparisons()[store.activeId() ?? ""] ?? null),
      activeChanges: computed(() => store.changes()[store.activeId() ?? ""]),
      /** The staged files that a commit (or a draft) of the active tab would hold. */
      activeStagedCount: computed(() => stagedCount(store.activeId() ?? "")),
      /** Why Draft is unavailable in the active tab, or null when it can start. */
      activeDraftReason: computed(() => {
        const id = store.activeId() ?? "";
        return draftReason({
          staged: stagedCount(id),
          amend: store.drafts()[id]?.amend ?? false,
          clients: store.draftClients(),
          stashRunning: store.draftRuns()[id]?.kind === "stash",
        });
      }),
      /** Why a stash message cannot be drafted in the active tab, or null when it can. */
      activeStashDraftReason: computed(() =>
        stashDraftReason({
          hasChanges: store.statuses()[store.activeId() ?? ""]?.hasChanges ?? false,
          clients: store.draftClients(),
          commitRunning: store.draftRuns()[store.activeId() ?? ""]?.kind === "commit",
        }),
      ),
      /** A commit message draft runs in the active tab. */
      activeDraftRunning: computed(() => store.draftRuns()[store.activeId() ?? ""]?.kind === "commit"),
      /** The name of the client that a draft would use. */
      draftClientName: computed(() => {
        const clients = store.draftClients();
        return clients?.clients.find((client) => client.id === clients.selected)?.name ?? "The AI client";
      }),
      activeChosen: computed(() => store.chosen()[store.activeId() ?? ""] ?? null),
      /** The network operation of the active tab, and the notice and the last outcome that the tab shows. */
      activeSync: computed(() => store.syncRuns()[store.activeId() ?? ""] ?? null),
      /** What runs there, without its progress: for a view that only asks whether something runs. */
      activeRunKind,
      activeNotice: computed(() => store.notices()[store.activeId() ?? ""] ?? null),
      /** The refs that git cannot read in the active repository; they are left out of the history and the sidebar. */
      activeBrokenReferences: computed(() => store.references()[store.activeId() ?? ""]?.brokenReferences ?? []),
      /** Why the sidebar's last read of the active repository failed, or null. */
      /** A repair of a broken ref runs in the active repository. */
      activeRepairing: computed(() => (store.refWrites()[store.activeId() ?? ""] ?? []).includes("repair")),
      activeReferenceError: computed(() => store.referenceErrors()[store.activeId() ?? ""] ?? null),
      activeSyncNote: computed(() => store.syncNotes()[store.activeId() ?? ""] ?? null),
      /** The toolbar of the active tab: what each button can do now and why not. */
      activeToolbar: computed(() => {
        const id = store.activeId() ?? "";
        return toolbarState({
          references: store.references()[id],
          status: store.statuses()[id],
          running: activeRunKind(),
          writing: store.refWrites()[id] ?? [],
        });
      }),
      /** "Waiting for push…" while a write of the active tab waits behind the network operation, else null. */
      activeWaiting: computed(() => {
        const id = store.activeId() ?? "";
        const run = store.syncRuns()[id];
        const waiting = (store.writes()[id]?.pending.length ?? 0) > 0 || (store.refWrites()[id]?.length ?? 0) > 0;
        return run && waiting ? waitingText(run.kind) : null;
      }),
      activeCollapsedFolders: computed(() => store.collapsedFolders()[store.activeId() ?? ""] ?? []),
      activeExpandedFolders: computed(() => store.expandedFolders()[store.activeId() ?? ""] ?? []),
      activeFolders: computed(() => store.folders()[store.activeId() ?? ""]),
      /** The OpenSpec folder of the active tab, or null when it has none or it was not read yet. */
      activeOpenSpec: computed(() => store.openSpecs()[store.activeId() ?? ""]?.folder ?? null),
      /**
       * The mode that the file list shows: the saved one, except that OpenSpec gives Tree in a tab without an OpenSpec folder. Only
       * a choice of the user changes the saved mode.
       */
      shownFileListMode: computed<FileListMode>(() => {
        const saved = store.fileListMode();
        return saved === "openspec" && !store.openSpecs()[store.activeId() ?? ""]?.folder ? "tree" : saved;
      }),
      /**
       * Whether All files of the selection shows the links of the working folder: in the uncommitted changes, and, while the working
       * folder has no changes and so has no such row, in the checked-out commit.
       */
      activeShowsLinks: computed(() => {
        const id = store.activeId() ?? "";
        if (store.workingTreeSelected()[id] || store.comparisons()[id]?.working) return true;
        const selection = store.selections()[id];
        return !!selection && !store.comparisons()[id] && store.statuses()[id]?.hasChanges === false && store.graphs()[id]?.head.hash === selection.hash;
      }),
      activeDiff: computed(() => store.diffs()[store.activeId() ?? ""] ?? null),
      /**
       * What the selection of the active tab changes: the working tree is two targets, the unstaged and the staged changes; a pair of
       * commits is one comparison, from the older (the larger row index) to the newer unless swapped; one commit or stash is one target.
       */
      activeTargets: computed<ChangeTarget[]>(() => {
        const id = store.activeId() ?? "";
        if (store.workingTreeSelected()[id]) return [{ kind: "unstaged" }, { kind: "staged" }];
        const selection = store.selections()[id];
        if (!selection) return [];
        const comparison = store.comparisons()[id];
        if (comparison) return [comparisonTargetOf(selection, comparison)];
        const kind = rowAt(store.graphs()[id], selection.index)?.row.kind ?? "commit";
        return [{ kind, hash: selection.hash }];
      }, { equal: (a, b) => targetKey(a) === targetKey(b) }),
      /**
       * The searches whose rows belong to an older snapshot than their graph. The key changes only with a new snapshot of a graph,
       * so reading pages does not start a search again.
       */
      staleSearches: computed(
        () => {
          const stale: { id: string; text: string }[] = [];
          for (const [id, search] of Object.entries(store.searches())) {
            const graph = store.graphs()[id];
            if (search.searched !== null && graph?.status === "ready" && search.version < graph.version) stale.push({ id, text: search.searched });
          }
          return stale;
        },
        { equal: (a, b) => a.length === b.length && a.every((entry, index) => entry.id === b[index].id && entry.text === b[index].text) },
      ),
    };
  }),
  withMethods((store, service = inject(RepositoryService)) => {
    const searchTimers = new Map<string, ReturnType<typeof setTimeout>>();
    /** The tabs whose comparison with the files is being followed, and whether a notice came while its read ran. */
    const followed = new Map<string, boolean>();
    /** The searches whose first match waits for the graph to read the snapshot that the match belongs to. */
    const waitingForSnapshot = new Set<string>();

    /** Whether the rows of the search of a tab belong to the snapshot that its graph shows. */
    function matchesGraph(id: string): boolean {
      const found = store.searches()[id];
      const graph = store.graphs()[id];
      return !!found && found.searched !== null && graph?.status === "ready" && found.version === graph.version;
    }

    /** Goes to the first match once the graph shows the snapshot of the search. */
    function selectWaitingMatch(id: string): void {
      if (!waitingForSnapshot.has(id) || !matchesGraph(id)) return;
      waitingForSnapshot.delete(id);
      const found = store.searches()[id];
      if (found.rows.length > 0) void store.goToIndex(id, found.rows[0]);
    }

    /** Reads each part of the active tab that is missing: a notice for a tab in the background drops only the part it names. */
    function loadActive(): void {
      const tab = store.activeTab();
      if (!tab || tab.state !== "ready") return;
      if (!store.graphs()[tab.id]) void store.loadGraph(tab.id);
      if (!store.statuses()[tab.id]) {
        if (followsDisk(tab.id)) void refreshWorkingTree(tab.id);
        else void store.loadStatus(tab.id);
      }
      if (!(tab.id in store.operations())) void store.loadOperation(tab.id);
      if (!store.references()[tab.id]) {
        void store.loadReferences(tab.id);
        // A window that was reloaded while an operation runs shows it.
        void store.readSync(tab.id);
      }
    }

    function applyTabList(list: TabList): void {
      const open = new Set(list.tabs.map((tab) => tab.id));
      for (const tab of store.tabs()) {
        if (!open.has(tab.id)) {
          store.forgetGraph(tab.id);
          store.forgetReferences(tab.id);
          store.keepWorktreeChanges(tab.path, tab.changedFiles);
          stopSearch(tab.id);
          store.clearChanges(tab.id);
          store.forgetOpenSpec(tab.id);
          store.forgetWrites(tab.id);
          store.forgetSync(tab.id);
          store.forgetRefWrites(tab.id);
          store.forgetIntegration(tab.id);
          store.forgetDrafts(tab.id);
          store.closeDiff(tab.id);
        }
      }
      // A tab that is not ready has no data. It reads everything again when it is ready, so it drops all of it whether or not it was cached.
      for (const tab of list.tabs) {
        if (tab.state !== "ready") {
          store.dropGraph(tab.id);
          store.dropReferences(tab.id);
          store.forgetOpenSpec(tab.id);
        }
      }
      const before = store.activeTab();
      store.applyTabs(list);
      // A list that changes only names, order or marks reads nothing: a part that is still being read would be read a second time.
      const after = store.activeTab();
      if (after?.id !== before?.id || after?.state !== before?.state) loadActive();
    }

    /** The fetches that a group's menu started, by tab, with the project's name. */
    const groupFetches = new Map<string, string>();

    /** A group's fetch can run in a tab that is not in view, so its failure is also shown above the tab that is. */
    function reportGroupFetch(id: string): void {
      const project = groupFetches.get(id);
      if (project === undefined || store.syncRuns()[id]) return;
      groupFetches.delete(id);
      const notice = store.notices()[id];
      if (notice && id !== store.activeId()) store.showMessage(`Fetch of ${project} failed: ${notice.text}`);
    }

    function stopSearch(id: string): void {
      clearTimeout(searchTimers.get(id));
      searchTimers.delete(id);
      waitingForSnapshot.delete(id);
      store.dropSearch(id);
    }

    /** Runs the search for what is typed, and marks and selects the first match. */
    async function search(id: string, text: string): Promise<void> {
      waitingForSnapshot.delete(id);
      await store.runSearch(id, text);
      const found = store.searches()[id];
      if (!found || found.searched !== text || found.rows.length === 0) return;
      // The row numbers of a snapshot that the graph has not read yet would select another commit, so the first match waits for it.
      if (matchesGraph(id)) await store.goToIndex(id, found.rows[0]);
      else waitingForSnapshot.add(id);
    }

    /**
     * Reads the OpenSpec folder of a tab again, and the file of it that the main view shows, whatever the selection and the mode
     * of the list are then.
     */
    function followOpenSpec(id: string): void {
      void store.loadOpenSpec(id);
      followOpenSpecFile(id);
    }

    function followOpenSpecFile(id: string): void {
      const file = store.diffs()[id]?.file;
      if (file?.openSpec === undefined) return;
      // After a change of the folder's place the open file belongs to the old one.
      const folder = store.openSpecs()[id]?.folder;
      if (!folder || file.path === `${folder.path}/${file.openSpec}`) void store.followDisk(id, store.ignoreWhitespace());
    }

    /** A change notice for an open tab. Notices for repositories that are not open are ignored. */
    function applyChange(change: RepositoryChange): void {
      const tab = store.tabs().find((candidate) => candidate.id === change.id);
      if (!tab || tab.state !== "ready") return;
      const active = tab.id === store.activeId();
      const parts = new Set(change.parts);
      // The app's own write is shown in the lists, and it is not a change made outside Switchyard.
      if (active && !change.summary?.ownWrite) store.noticeOutsideChange(change);
      if (parts.has("graph")) {
        // The active tab reads again at once, keeping its place. A tab in the background is read when it becomes active.
        if (active) {
          const head = store.graphs()[tab.id]?.head.hash;
          const loaded = store.loadGraph(tab.id);
          // Without a change of the status, a comparison with the files changes only with the checked-out commit.
          if (!parts.has("status") && store.comparisons()[tab.id]?.working) {
            void loaded.then(() => {
              if (store.graphs()[tab.id]?.head.hash !== head) return followComparison(tab.id);
              return undefined;
            });
          }
        } else store.dropGraph(tab.id);
      }
      if (parts.has("status")) {
        if (active) void refreshWorkingTree(tab.id);
        else store.dropStatus(tab.id);
      }
      if (parts.has("sidebar")) {
        if (active) void store.loadReferences(tab.id);
        else store.dropReferences(tab.id);
      }
      // The OpenSpec folder. A file event below it counts while OpenSpec is the chosen mode, also in a tab that shows Tree because
      // the folder is not there yet. Another branch can change which change is the worktree's own, and a checkout can add or
      // remove the folder, with no such event where git ignores it. A tab in the background reads it when it becomes active.
      // An open file of the folder follows the disk in every mode of the list.
      if (active && (parts.has("sidebar") || (parts.has("openspec") && store.fileListMode() === "openspec"))) void store.loadOpenSpec(tab.id);
      if (active && parts.has("openspec")) followOpenSpecFile(tab.id);
      // A merge or rebase began, moved on or ended, here or in a terminal: the bar follows.
      if (parts.has("operation")) {
        if (active) void store.loadOperation(tab.id);
        else store.dropOperation(tab.id);
      }
    }

    /** Reloads the working tree list and its open file after the watcher reports a status change. */
    async function refreshWorkingTree(id: string): Promise<void> {
      const wasSelected = !!store.workingTreeSelected()[id];
      const open = store.diffs()[id];
      // A file of the OpenSpec folder follows the disk on its own, also with another selection.
      const diff = open?.file.openSpec === undefined ? open : undefined;
      const status = store.loadStatus(id);
      // A comparison with the files does not need the status, so a slow one does not hold it back.
      if (store.comparisons()[id]?.working) {
        await Promise.all([status, followComparison(id)]);
        return;
      }
      await status;
      if (store.comparisons()[id]?.working) return followComparison(id);
      if (!store.workingTreeSelected()[id]) {
        if (wasSelected && !store.statuses()[id]?.hasChanges && diff && (diff.target.kind === "unstaged" || diff.target.kind === "staged")) {
          await store.rereadDiff(id, store.ignoreWhitespace());
        }
        return;
      }
      const targets: ChangeTarget[] = [{ kind: "unstaged" }, { kind: "staged" }];
      const reads: Promise<void>[] = [store.loadChanges(id, targets, true)];
      if (diff && targets.some((target) => targetKey([target]) === targetKey([diff.target]))) reads.push(store.rereadDiff(id, store.ignoreWhitespace()));
      await Promise.all(reads);
      // The commit box reads what git says about committing once for each completed refresh: a merge can start or end outside.
      void store.loadCommitState(id);
      noticeNowChanged(id, diff);
    }

    /** A file that was read as unchanged may have a change now. The view says so, and offers to close. */
    function noticeNowChanged(id: string, diff: OpenDiff | undefined): void {
      if (diff?.file.unchanged && store.diffs()[id]?.file.path === diff.file.path) {
        const part = store.changes()[id]?.parts.find((candidate) => targetKey([candidate.target]) === targetKey([diff.target]));
        if (part?.list?.files.some((file) => file.path === diff.file.path)) store.markNowChanged(id);
      }
    }

    /** Whether what a tab shows changes with the files on the disk. */
    function followsDisk(id: string): boolean {
      return !!store.workingTreeSelected()[id] || !!store.comparisons()[id]?.working;
    }

    /**
     * Follows the files for a comparison with the uncommitted changes, one read at a time: a notice does not end a read of the same
     * target, which shows its answer, and one more read follows. A change of the target ends the read where the target is changed.
     */
    async function followComparison(id: string): Promise<void> {
      if (followed.has(id)) {
        followed.set(id, true);
        return;
      }
      followed.set(id, false);
      try {
        do {
          // Also the first list and a diff that was just opened are waited for.
          for (let running = readsOf(id); running.length > 0; running = readsOf(id)) await Promise.all(running);
          // A notice that came up to now is served by the read that starts here.
          followed.set(id, false);
          await readComparison(id);
        } while (followed.get(id));
      } finally {
        followed.delete(id);
      }
    }

    function readsOf(id: string): Promise<void>[] {
      return [store.changesReading(id), store.diffReading(id)].filter((read) => read !== undefined);
    }

    /** Reads the list and the open diff of a comparison with the uncommitted changes again. */
    async function readComparison(id: string): Promise<void> {
      const selection = store.selections()[id];
      const comparison = store.comparisons()[id];
      if (!selection || !comparison?.working) return;
      const target = comparisonTargetOf(selection, comparison);
      const open = store.diffs()[id];
      const diff = open && open.file.openSpec === undefined && targetKey([open.target]) === targetKey([target]) ? open : undefined;
      const reads: Promise<void>[] = [store.loadChanges(id, [target], true)];
      if (diff) reads.push(store.rereadDiff(id, store.ignoreWhitespace()));
      await Promise.all(reads);
      noticeNowChanged(id, diff);
    }

    /** Reads again what the backend may have changed while the connection was down. */
    async function refresh(): Promise<void> {
      const tab = store.activeTab();
      if (tab?.state === "ready") {
        void store.loadGraph(tab.id);
        if (followsDisk(tab.id)) void refreshWorkingTree(tab.id);
        else void store.loadStatus(tab.id);
        void store.loadReferences(tab.id);
        void store.loadOperation(tab.id);
        // The end of an operation may have been sent while the connection was down.
        void store.readSync(tab.id);
        followOpenSpec(tab.id);
      }
      // Events that arrived while the connection was down are lost, so a running draft cannot be waited for any more.
      store.endDraftsAfterLostConnection();
      await Promise.all([store.loadInfo(), store.checkGit(), store.loadUpdates(), store.savePending()]);
    }

    return {
      refresh,
      followOpenSpec,
      selectWaitingMatch,
      applyTabList,
      applyChange,

      /** Selects a file in the list and opens the diff view for that exact target. */
      async openChosenFile(id: string, file: ChosenFile): Promise<void> {
        store.chooseFile(id, file);
        await store.openDiff(id, file.target, file, store.ignoreWhitespace(), store.markdownView());
      },

      /** Opens a file of the OpenSpec folder, read-only, as it is on the disk. `path` is below that folder. */
      async openOpenSpecFile(id: string, path: string): Promise<void> {
        const folder = store.openSpecs()[id]?.folder;
        if (!folder) return;
        // It is no file of the changed files, so none of their commands has it.
        store.chooseFile(id, null);
        const file = { path: `${folder.path}/${path}`, oldPath: null, status: "unchanged" as const, unchanged: true, openSpec: path };
        await store.openDiff(id, { kind: "unstaged" }, file, store.ignoreWhitespace(), store.markdownView());
      },

      /**
       * Commits the index, or amends, with the message of the commit box. After a commit the graph shows the new commit and selects its
       * row only when the uncommitted changes row is empty; otherwise that row stays selected. Answers whether a commit was made.
       */
      async commitStaged(id: string, message: string, amend: boolean): Promise<boolean> {
        const hash = await store.commitNow(id, message, amend);
        if (!hash) return false;
        await Promise.all([store.loadGraph(id), refreshWorkingTree(id)]);
        if (!store.statuses()[id]?.hasChanges) await store.selectHash(id, hash);
        return true;
      },

      /**
       * Drafts a commit message for the tab's staged changes (and the last commit with Amend), unless Draft is unavailable. When the
       * box already holds text it asks first, and Cancel keeps the text.
       */
      requestDraft(id: string): void {
        if (store.draftRuns()[id] || (id === store.activeId() && store.activeDraftReason() !== null)) return;
        const draft = store.drafts()[id];
        const start = () => void store.startDraft(id, draft?.amend ?? false);
        if (!draft || !messageOf(draft)) {
          start();
          return;
        }
        store.askConfirmation({
          title: "Replace the message with a draft?",
          lines: ["The summary and the description you wrote will be replaced when the draft arrives. The staged changes go to the AI client."],
          items: [],
          confirm: "Draft and replace",
          defaultConfirm: true,
          run: start,
        });
      },

      /** Stashes the uncommitted changes. The crate goes onto the shelf once the stash is made. Answers whether it was. */
      async stashChanges(id: string, message?: string): Promise<boolean> {
        const done = await store.writeStash(id, message);
        if (done) store.showCrate();
        return done;
      },

      /** Pops, applies or drops a stash by its index, with the hash that was shown. Only a pop puts the crate down. */
      async stashAction(id: string, action: "pop" | "apply" | "drop", index: number, hash: string): Promise<boolean> {
        const done = await store.writeStashAction(id, action, index, hash);
        if (done && action === "pop") store.showCrate();
        return done;
      },

      /** Try again after a read failed: the history and the sidebar are read once more. */
      retryRead(id: string): void {
        void store.loadGraph(id);
        void store.loadReferences(id);
      },

      /**
       * The window came back to the foreground: the backend looks at the active repository again. Its changes arrive as notices. The
       * worktrees without a tab have no watcher, so their marks are read again too.
       */
      async checkActive(): Promise<void> {
        const id = store.activeId();
        if (!id) return;
        void store.loadWorktreeChanges(id);
        // A change that the watch missed, or a folder that git ignores and that was made meanwhile, sends no notice.
        if (store.activeTab()?.state === "ready") followOpenSpec(id);
        try {
          await service.check(id);
        } catch (error) {
          console.error(error);
        }
      },

      /** The search box of the active tab: typing waits until the keys stop, then the backend searches. */
      typeSearch(id: string, text: string): void {
        store.setSearchText(id, text);
        clearTimeout(searchTimers.get(id));
        searchTimers.set(
          id,
          setTimeout(() => {
            searchTimers.delete(id);
            void search(id, text);
          }, SEARCH_DELAY_MS),
        );
      },

      /** Enter or Shift+Enter: the next or previous match, wrapping at the ends. Text that was not searched yet is searched first. */
      async stepSearch(id: string, step: 1 | -1): Promise<void> {
        const found = store.searches()[id];
        if (!found) return;
        if (searchTimers.has(id) || found.searched !== found.text) {
          clearTimeout(searchTimers.get(id));
          searchTimers.delete(id);
          await search(id, found.text);
          return;
        }
        if (found.rows.length === 0 || !matchesGraph(id)) return;
        // The current match is the selected row, so a selection made by hand or kept over a refresh is where the search goes on from.
        const at = store.selections()[id]?.index ?? -1;
        const rows = found.rows;
        const target = step === 1 ? (rows.find((row) => row > at) ?? rows[0]) : ([...rows].reverse().find((row) => row < at || at < 0) ?? rows[rows.length - 1]);
        await store.goToIndex(id, target);
      },

      closeSearch: stopSearch,

      /** Fetch all remotes of a project, in one of its tabs, which need not be the active one. */
      async fetchGroup(id: string, project: string): Promise<void> {
        if (store.syncRuns()[id]) return;
        groupFetches.set(id, project);
        // A refusal is over at once.
        if (!(await store.startSync(id, { kind: "fetch" }))) reportGroupFetch(id);
      },

      /** Jumps to a branch, tag or stash of the sidebar. */
      jumpTo: (id: string, hash: string) => store.goToHash(id, hash),

      /**
       * Closes the tab of a confirmed question. The mascot stays with the question until the tab is gone from the list, which the live
       * connection delivers, or for a moment after the request ends, so a failed close does not hold him.
       */
      async closeConfirmed(id: string): Promise<void> {
        store.holdClosing(id);
        await store.close(id);
        setTimeout(() => store.releaseClosing(id), CLOSING_GRACE_MS);
      },

      /** Keeps a color theme for one mode: it ends a preview, saves the choice and, for the other mode than the one in use, switches to it. */
      chooseColorTheme(kind: "light" | "dark", id: string): void {
        store.clearColorThemePreview();
        if (kind !== store.shownKind()) store.setTheme(kind);
        if (kind === "light") store.setLightTheme(id);
        else store.setDarkTheme(id);
      },

      /**
       * Loads what the window shows and starts the live connection. The parts do not wait for each other:
       * a failing git check does not delay the connection, which is what tells the backend that the interface is ready.
       */
      async start(): Promise<void> {
        store.connect(() => void refresh(), {
          repositoriesChanged: applyTabList,
          repositoryChanged: applyChange,
          openFailed: (failure) => store.showOpenFailure(failure),
          draftReady: (draft) => {
            if (store.applyDraftReady(draft) && draft.id === store.activeId()) store.showTicket();
          },
          draftFailed: (draft) => store.applyDraftFailed(draft),
          draftCancelled: (draft) => store.applyDraftCancelled(draft),
          syncProgress: (progress) => store.applySyncProgress(progress),
          updatesChanged: (state) => store.applyUpdates(state),
          syncFinished: (result) => {
            store.applySyncFinished(result);
            reportGroupFetch(result.id);
            // Pull and merge or rebase may have stopped on conflicts: the bar reads the state at once. A merge that went through pulls the lever.
            if (result.kind === "pullMerge" || result.kind === "pullRebase") void store.loadOperation(result.id);
            if (result.kind === "pullMerge" && result.outcome === "done" && result.id === store.activeId()) store.showMerge();
          },
        });
        await Promise.all([store.loadInfo(), store.checkGit(), store.loadUpdates()]);
      },
    };
  }),
  withHooks({
    onInit(store) {
      // A tab that becomes active asks whether network work runs in its repository: another tab of it may have started it.
      effect(() => {
        const id = store.activeId();
        untracked(() => id && void store.readSync(id));
      });
      // The question of a closed tab is over once the tab has left the list.
      effect(() => {
        const id = store.closing();
        if (id && !store.tabs().some((tab) => tab.id === id)) untracked(() => store.releaseClosing(id));
      });
      // A previewed theme shows the window in its own mode, whatever the saved mode is.
      effect(() => applyTheme(store.themePreview()?.kind ?? store.theme()));
      // The color themes of the saved choice or of a preview, and the code that follows them.
      effect(() => {
        store.shownKind();
        store.lightTheme();
        store.darkTheme();
        store.themePreview();
        untracked(() => void store.syncColorThemes());
      });
      effect(() => {
        store.codeThemes();
        untracked(() => store.recolorDiffs());
      });
      // Each tab's OpenSpec folder is read when the tab becomes active: it says whether the mode is offered there.
      const readyTab = computed(() => (store.activeTab()?.state === "ready" ? store.activeId() : null));
      effect(() => {
        const id = readyTab();
        untracked(() => id && store.followOpenSpec(id));
      });
      // Entering the mode reads the folder again: the disk may have changed while another mode was shown.
      const entered = computed(() => store.fileListMode() === "openspec");
      effect(() => {
        if (!entered()) return;
        untracked(() => {
          const id = readyTab();
          if (id) store.followOpenSpec(id);
        });
      });
      // The badges of the mode come from the uncommitted changes. While the selection shows something else they are read apart, again
      // with each new status.
      effect(() => {
        const id = store.activeId();
        const wanted = store.shownFileListMode() === "openspec" && store.activeOpenSpec()?.linked === false && !store.activeWorkingTreeSelected();
        store.activeStatus();
        untracked(() => id && wanted && void store.loadOpenSpecMarks(id));
      });
      // All files reads the folders of the version under review: the root and the way to every change, then more when the user opens them.
      effect(() => {
        const id = store.activeId();
        const all = store.fileListMode() === "all";
        const changes = store.activeChanges();
        const linked = store.activeShowsLinks();
        untracked(() => {
          if (!id) return;
          // While the changes are still those of the selection before, the links say nothing about them.
          if (all) void store.syncFolders(id, changes?.key === targetKey(store.activeTargets()) ? linked : undefined);
          else store.forgetFolders(id);
        });
      });
      // The file list follows the selection of the active tab. The same targets are not read again.
      effect(() => {
        const id = store.activeId();
        const targets = store.activeTargets();
        untracked(() => {
          if (!id) return;
          if (targets.length === 0) store.clearChanges(id);
          else void store.loadChanges(id, targets);
        });
      });
      // A new snapshot of the history gives the search new row numbers, so the open search runs again for its text. The selection stays.
      effect(() => {
        for (const { id, text } of store.staleSearches()) untracked(() => void store.runSearch(id, text));
      });
      // A target change invalidates its open diff. This also handles either comparison hash disappearing from a new graph snapshot.
      effect(() => {
        const graphs = store.graphs();
        const selections = store.selections();
        const workingTrees = store.workingTreeSelected();
        const comparisons = store.comparisons();
        const diffs = store.diffs();
        untracked(() => {
          for (const [id, diff] of Object.entries(diffs)) {
            // A file of the OpenSpec folder belongs to the disk and not to the selection: a commit of another program leaves it open.
            if (diff.file.openSpec !== undefined) continue;
            let targets: ChangeTarget[] = [];
            if (workingTrees[id]) targets = [{ kind: "unstaged" }, { kind: "staged" }];
            else {
              const selection = selections[id];
              if (selection) {
                const comparison = comparisons[id];
                if (comparison) targets = [comparisonTargetOf(selection, comparison)];
                else {
                  const kind = rowAt(graphs[id], selection.index)?.row.kind ?? "commit";
                  targets = [{ kind, hash: selection.hash }];
                }
              }
            }
            const unchangedWorkingTreeDiff = targets.length === 0 && !store.statuses()[id]?.hasChanges && (diff.target.kind === "unstaged" || diff.target.kind === "staged");
            if (!unchangedWorkingTreeDiff && !targets.some((target) => targetKey([target]) === targetKey([diff.target]))) {
              store.chooseFile(id, null);
              store.closeDiff(id);
            }
          }
        });
      });
      effect(() => {
        const graphs = store.graphs();
        const searches = store.searches();
        untracked(() => {
          for (const id of Object.keys(searches)) if (graphs[id]) store.selectWaitingMatch(id);
        });
      });
      // Back in the foreground the app checks again, because a change may have happened that the watcher missed.
      const foreground = () => {
        void store.checkActive();
        // The user may have signed in to an AI client meanwhile.
        void store.recheckDraftClients();
      };
      addEventListener("focus", foreground);
      document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && foreground());
      // A change that is still waiting for its save goes out when the window is hidden or closed.
      const flush = () => {
        void store.savePending();
        store.flushSidebarStates();
      };
      addEventListener("pagehide", flush);
      document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flush());
    },
  }),
);
