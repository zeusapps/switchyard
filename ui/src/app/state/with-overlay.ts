import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import type { GraphRow, RepositoryTab, Worktree } from "../core/repository-types";
import type { ThemeKind } from "../core/themes/theme-mapping";
import type { ChosenFile } from "./with-changes";

export type MenuTarget =
  | { kind: "mascot" }
  | { kind: "tab"; tab: RepositoryTab }
  | { kind: "commit"; row: GraphRow }
  | { kind: "reference"; row: { hash: string | null; title: string; worktree?: Worktree } }
  | { kind: "file"; file: ChosenFile };

type Overlay =
  | { kind: "question"; id: string }
  | { kind: "commands"; page: ThemeKind | null }
  | { kind: "menu"; target: MenuTarget; x: number; y: number };

export function withOverlay() {
  return signalStoreFeature(
    withState({
      overlay: null as Overlay | null,
      /** The tab of a confirmed question that is still open while the backend closes it. The mascot stays with the question until it is gone. */
      closing: null as string | null,
    }),
    withMethods((store) => {
      function open(overlay: Overlay): void {
        if (!store.overlay()) patchState(store, { overlay });
      }

      return {
        askClose: (id: string) => open({ kind: "question", id }),
        showCommands: (page: ThemeKind | null = null) => open({ kind: "commands", page }),
        showMenu: (target: MenuTarget, x: number, y: number) => open({ kind: "menu", target, x, y }),
        dismissOverlay: () => patchState(store, { overlay: null }),
        holdClosing: (id: string) => patchState(store, { closing: id }),
        /** Ends the hold of that tab. A hold of another tab, which a newer question made, stays. */
        releaseClosing: (id: string) => {
          if (store.closing() === id) patchState(store, { closing: null });
        },
      };
    }),
  );
}
