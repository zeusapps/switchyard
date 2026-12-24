import { computed, inject } from "@angular/core";
import { patchState, signalStoreFeature, withComputed, withMethods, withState } from "@ngrx/signals";
import { LiveConnection } from "../core/live-connection";
import { DialogUnavailableError, RepositoryService } from "../core/repository-service";
import { movedByStep } from "./tab-order";
import { NameScope, OpenFailure, OpenResponse, RepositoryTab, TabList } from "../core/repository-types";

/** What the user is told when a folder could not be opened. */
export interface OpenMessage {
  text: string;
}

export const NAME_NOT_SAVED_TEXT = "The name was not saved.";

/** Which label a name is for: a tab of a group, or the project, which a single tab carries. */
export interface RenameTarget {
  id: string;
  scope: NameScope;
}

/** The label that is being typed. `original` is the shown name when the typing began. */
export interface Renaming extends RenameTarget {
  original: string;
  text: string;
}

export const DIALOG_UNAVAILABLE_TEXT = "The folder dialog is not available in this window.";

/** The tabs that open repositories. The backend owns the list and the order: this feature changes it only through requests and mirrors what comes back. */
export function withRepositories() {
  return signalStoreFeature(
    withState({
      tabs: [] as RepositoryTab[],
      activeId: null as string | null,
      /** The first tab list has arrived, so "no repository open" is true and not just early. */
      tabsKnown: false,
      openMessage: null as OpenMessage | null,
      /** How many worktrees of a group have no tab, read while the group's menu or the command panel is open; null until then. */
      unopened: null as { group: string; count: number } | null,
      /** Asked from a menu or the command panel; the field opens when that has closed and given the focus back. */
      renameAsked: null as RenameTarget | null,
      renaming: null as Renaming | null,
    }),
    withComputed((store) => ({
      activeTab: computed(() => store.tabs().find((tab) => tab.id === store.activeId()) ?? null),
    })),
    withMethods((store, service = inject(RepositoryService), live = inject(LiveConnection)) => {
      function apply(list: TabList): void {
        patchState(store, { tabs: list.tabs, activeId: list.activeId, tabsKnown: true, renaming: keptRenaming(list.tabs) });
      }

      /** The typing goes on while its tab is open, and a project's while any tab of the project is. */
      function keptRenaming(tabs: readonly RepositoryTab[]): Renaming | null {
        const renaming = store.renaming();
        if (!renaming || tabs.some((tab) => tab.id === renaming.id)) return renaming;
        const main = store.tabs().find((tab) => tab.id === renaming.id)?.mainPath;
        const other = renaming.scope === "project" && main ? tabs.find((tab) => tab.mainPath === main) : undefined;
        return other ? { ...renaming, id: other.id } : null;
      }

      function report(outcome: OpenResponse): void {
        if (outcome.outcome === "refused") patchState(store, { openMessage: { text: outcome.message ?? "The folder could not be opened." } });
        else if (outcome.outcome !== "cancelled") patchState(store, { openMessage: null });
        // The new tab list comes over the live connection.
      }

      /** The new list does not come from the answer but from the live connection, which is the one path that applies a list. */
      async function request(action: () => Promise<TabList>): Promise<void> {
        try {
          await action();
        } catch (error) {
          console.error(error);
        }
      }

      async function openPath(path: string): Promise<void> {
        try {
          report(await service.openPath(path));
        } catch (error) {
          console.error(error);
        }
      }

      /** The group whose unopened worktrees are being read. */
      let wanted: string | null = null;

      const activate = (id: string) => (id === store.activeId() ? Promise.resolve() : request(() => service.activate(id)));

      return {
        /** The list of open repositories, as the live connection pushes it. */
        applyTabs: apply,

        /** Opens the system folder dialog through the backend. Never throws. */
        async openWithDialog(): Promise<void> {
          try {
            report(await service.openDialog());
          } catch (error) {
            if (error instanceof DialogUnavailableError) patchState(store, { openMessage: { text: DIALOG_UNAVAILABLE_TEXT } });
            else console.error(error);
          }
        },

        /** Opens a folder by path. Never throws. */
        openPath,

        /** A folder from the command line or a second launch could not be opened. It is shown, and the backend is told. */
        showOpenFailure(failure: OpenFailure): void {
          patchState(store, { openMessage: { text: `${failure.path}: ${failure.message}` } });
          void live.confirmOpenFailed(failure.path);
        },

        /** A message about a repository that is not in view, above whatever tab is. */
        showMessage(text: string): void {
          patchState(store, { openMessage: { text } });
        },

        /** Reads how many worktrees the group of this key could open. A late answer for another group is dropped. Never throws. */
        async loadUnopened(group: string): Promise<void> {
          const member = store.tabs().find((tab) => tab.group === group);
          wanted = group;
          if (!member) return;
          try {
            const count = await service.unopenedWorktrees(member.id);
            if (wanted === group) patchState(store, { unopened: { group, count } });
          } catch (error) {
            console.error(error);
          }
        },
        clearUnopened(): void {
          wanted = null;
          if (store.unopened()) patchState(store, { unopened: null });
        },

        openWorktrees: (id: string) => request(() => service.openWorktrees(id)),
        closeTabs: (ids: string[]) => request(() => service.closeTabs(ids)),
        setGroupColor: (id: string, color: number | null) => request(() => service.setGroupColor(id, color)),

        askRename(target: RenameTarget): void {
          patchState(store, { renameAsked: target });
        },
        startRename(): void {
          const asked = store.renameAsked();
          if (!asked) return;
          const tab = store.tabs().find((candidate) => candidate.id === asked.id);
          const original = tab && (asked.scope === "project" && tab.group ? tab.groupName! : tab.shortName);
          patchState(store, { renameAsked: null, renaming: original === undefined ? null : { ...asked, original, text: original } });
        },
        typeName(text: string): void {
          const renaming = store.renaming();
          if (renaming) patchState(store, { renaming: { ...renaming, text } });
        },
        cancelRename(): void {
          patchState(store, { renaming: null });
        },
        /** Ends the typing and saves what was typed; a text that was not changed saves nothing. Never throws. */
        async commitRename(): Promise<void> {
          const renaming = store.renaming();
          if (!renaming) return;
          patchState(store, { renaming: null });
          // Pasted text can hold tabs and line breaks, which the server refuses in a name.
          const name = renaming.text.replace(/\r\n|\p{Cc}/gu, " ");
          if (name === renaming.original) return;
          try {
            await service.setName(renaming.id, renaming.scope, name);
          } catch (error) {
            console.error(error);
            patchState(store, { openMessage: { text: NAME_NOT_SAVED_TEXT } });
          }
        },

        dismissOpenMessage(): void {
          patchState(store, { openMessage: null });
        },

        /** Opens the main worktree of a removed worktree's tab, which closes that tab. A refusal is shown and the tab stays. Never throws. */
        async openMain(id: string): Promise<void> {
          try {
            report(await service.openMain(id));
          } catch (error) {
            console.error(error);
          }
        },

        activate,
        /**
         * Makes the tab of a worktree active, or opens it. `tabId` was read with the sidebar or with a menu, and that tab may have
         * closed since then. Never throws.
         */
        showWorktree: ({ path, tabId }: { path: string; tabId: string | null }) => (tabId && store.tabs().some((tab) => tab.id === tabId) ? activate(tabId) : openPath(path)),
        close: (id: string) => request(() => service.close(id)),
        /** Shows the new order at once, so that a dragged tab does not jump back, and then asks the backend, whose list wins. */
        reorder(ids: string[]): Promise<void> {
          const byId = new Map(store.tabs().map((tab) => [tab.id, tab]));
          if (ids.length === byId.size && ids.every((id) => byId.has(id))) patchState(store, { tabs: ids.map((id) => byId.get(id)!) });
          return request(() => service.reorder(ids));
        },

        /** Makes the next (1) or previous (-1) tab active, wrapping around. */
        async activateNeighbor(step: 1 | -1): Promise<void> {
          const tabs = store.tabs();
          const current = tabs.findIndex((tab) => tab.id === store.activeId());
          if (tabs.length < 2 || current < 0) return;
          await request(() => service.activate(tabs[(current + step + tabs.length) % tabs.length].id));
        },

        /** Moves the active tab one place left (-1) or right (1) inside its group; at the edge of the group, the whole group moves. */
        async moveActive(step: 1 | -1): Promise<void> {
          const ids = movedByStep(store.tabs(), store.activeId(), step);
          if (ids) await request(() => service.reorder(ids));
        },
      };
    }),
  );
}
