import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import type { GraphRow, RepositoryTab, Worktree } from "../core/repository-types";
import type { ThemeKind } from "../core/themes/theme-mapping";
import type { ChosenFile } from "./with-changes";

export type MenuTarget =
  | { kind: "mascot" }
  | { kind: "tab"; tab: RepositoryTab }
  | { kind: "commit"; row: GraphRow }
  | { kind: "reference"; row: { hash: string | null; title: string; worktree?: Worktree } }
  | { kind: "file"; file: ChosenFile; /** The entries that were chosen together with it, for the write actions. */ files?: ChosenFile[] };

/**
 * A question before something that cannot be undone, in the question dialog of step 5. The destructive button is never the one that
 * has the focus when the dialog opens.
 */
export interface Confirmation {
  title: string;
  /** Sentences under the title. */
  lines: string[];
  /** What is lost, one entry each. */
  items: string[];
  confirm: string;
  /** The confirming button has the focus, so Enter chooses it. For questions whose answer is safe to give by default. */
  defaultConfirm?: boolean;
  run: () => void;
}

type Overlay =
  | { kind: "question"; id: string }
  | { kind: "confirm"; confirmation: Confirmation }
  | { kind: "commands"; page: ThemeKind | null }
  /** The client and the instructions of commit message drafts. `focus` is the part that the command asked for. */
  | { kind: "draft"; focus: "client" | "instructions" }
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
        askConfirmation: (confirmation: Confirmation) => open({ kind: "confirm", confirmation }),
        showCommands: (page: ThemeKind | null = null) => open({ kind: "commands", page }),
        showDraftSettings: (focus: "client" | "instructions" = "client") => open({ kind: "draft", focus }),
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
