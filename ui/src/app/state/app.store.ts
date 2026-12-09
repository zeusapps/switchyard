import { computed, effect } from "@angular/core";
import { signalStore, withComputed, withHooks, withMethods } from "@ngrx/signals";
import { applyTheme } from "../core/document-theme";
import { RepositoryChange, TabList, WorkingTreeStatus } from "../core/repository-types";
import { withAppInfo } from "./with-app-info";
import { withConnection } from "./with-connection";
import { withGitStatus } from "./with-git-status";
import { GraphData, withGraph } from "./with-graph";
import { withPreferences } from "./with-preferences";
import { withReferences } from "./with-references";
import { withRepositories } from "./with-repositories";
import { withSearch } from "./with-search";

export const AppStore = signalStore(
  { providedIn: "root" },
  withAppInfo(),
  withGitStatus(),
  withPreferences(),
  withConnection(),
  withRepositories(),
  withReferences(),
  withGraph(),
  withSearch(),
  withComputed((store) => ({
    /** The graph of the active tab as far as it was read, or undefined before the first page. */
    activeGraph: computed<GraphData | undefined>(() => store.graphs()[store.activeId() ?? ""]),
    activeStatus: computed<WorkingTreeStatus | undefined>(() => store.statuses()[store.activeId() ?? ""]),
    activeSelection: computed(() => store.selections()[store.activeId() ?? ""] ?? null),
    activeSummary: computed(() => store.summaries()[store.activeId() ?? ""] ?? null),
  })),
  withMethods((store) => {
    /** Reads each part of the active tab that is missing: a notice for a tab in the background drops only the part it names. */
    function loadActive(): void {
      const tab = store.activeTab();
      if (!tab || tab.state !== "ready") return;
      if (!store.graphs()[tab.id]) void store.loadGraph(tab.id);
      if (!store.statuses()[tab.id]) void store.loadStatus(tab.id);
      if (!store.references()[tab.id]) void store.loadReferences(tab.id);
    }

    function applyTabList(list: TabList): void {
      const open = new Set(list.tabs.map((tab) => tab.id));
      for (const tab of store.tabs()) {
        if (!open.has(tab.id)) {
          store.forgetGraph(tab.id);
          store.dropReferences(tab.id);
          store.dropSearch(tab.id);
        }
      }
      // A tab that went from missing or error to ready has no data yet. One that is not ready any more drops what it had.
      for (const tab of list.tabs) if (tab.state !== "ready" && store.graphs()[tab.id]) store.dropGraph(tab.id);
      store.applyTabs(list);
      loadActive();
    }

    /** A change notice for an open tab. Notices for repositories that are not open are ignored. */
    function applyChange(change: RepositoryChange): void {
      const tab = store.tabs().find((candidate) => candidate.id === change.id);
      if (!tab || tab.state !== "ready") return;
      const active = tab.id === store.activeId();
      const parts = new Set(change.parts);
      if (parts.has("graph")) {
        // The active tab reads again at once, keeping its place. A tab in the background is read when it becomes active.
        if (active) void store.loadGraph(tab.id);
        else store.dropGraph(tab.id);
      }
      if (parts.has("status")) {
        if (active) void store.loadStatus(tab.id);
        else store.dropStatus(tab.id);
      }
      if (parts.has("sidebar")) {
        if (active) void store.loadReferences(tab.id);
        else store.dropReferences(tab.id);
      }
    }

    /** Reads again what the backend may have changed while the connection was down. */
    async function refresh(): Promise<void> {
      const tab = store.activeTab();
      if (tab?.state === "ready") {
        void store.loadGraph(tab.id);
        void store.loadStatus(tab.id);
        void store.loadReferences(tab.id);
      }
      await Promise.all([store.loadInfo(), store.checkGit(), store.savePending()]);
    }

    return {
      refresh,
      applyTabList,
      applyChange,
      /**
       * Loads what the window shows and starts the live connection. The parts do not wait for each other:
       * a failing git check does not delay the connection, which is what tells the backend that the interface is ready.
       */
      async start(): Promise<void> {
        store.connect(() => void refresh(), {
          repositoriesChanged: applyTabList,
          repositoryChanged: applyChange,
          openFailed: (failure) => store.showOpenFailure(failure),
        });
        await Promise.all([store.loadInfo(), store.checkGit()]);
      },
    };
  }),
  withHooks({
    onInit(store) {
      effect(() => applyTheme(store.theme()));
      // A change that is still waiting for its save goes out when the window is hidden or closed.
      const flush = () => void store.savePending();
      addEventListener("pagehide", flush);
      document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flush());
    },
  }),
);
