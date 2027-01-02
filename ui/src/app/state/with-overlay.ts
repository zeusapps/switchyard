import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import type { GraphRow, IntegrationOptions, RepositoryTab, Worktree, WorktreeStart, WorkingLink } from "../core/repository-types";
import type { ThemeKind } from "../core/themes/theme-mapping";
import type { ChangesData, ChosenFile } from "./with-changes";

export type MenuTarget =
  | { kind: "mascot" }
  | { kind: "tab"; tab: RepositoryTab }
  /** The menu of a group of worktrees, by the group's key: its entries follow the tabs as they are now. */
  | { kind: "group"; key: string }
  | { kind: "commit"; row: GraphRow }
  /** The row of the uncommitted changes in the graph. `changes` are its lists as read for the menu; null when that failed. */
  | { kind: "uncommitted"; changes?: ChangesData | null }
  | { kind: "reference"; row: ReferenceRow }
  /**
   * The menu where a branch was dropped on another (step 10): its entries come from what the backend said the two may do in `tab`,
   * the tab of the drop. It goes when another tab becomes active.
   */
  | { kind: "drop"; options: IntegrationOptions; tab: string }
  /** The local branches of one commit, from a double-click on its dot: the menu lists them to check one out. */
  | { kind: "branches"; hash: string; names: string[] }
  /** The menus beside the Pull and the Stash buttons in the toolbar. */
  | { kind: "pull-button" }
  | { kind: "stash-button" }
  | { kind: "file"; file: ChosenFile; /** The entries that were chosen together with it, for the write actions. */ files?: ChosenFile[]; /** Set for a link of All files. */ link?: WorkingLink; inert?: boolean }
  /** The Worktrees section of the sidebar. */
  | { kind: "worktrees" }
  /** A folder of All files that is a link with changes behind it. */
  | { kind: "folder-link"; link: WorkingLink };

/**
 * What a menu of the sidebar's rows and the graph's labels needs to know. `kind` is the row's kind in the sidebar: `local`,
 * `remote-branch`, `tag`, `stash` or `worktree`. `title` is the full name (`origin/feature` for a remote branch, `stash@{0}` for a stash).
 */
export interface ReferenceRow {
  hash: string | null;
  title: string;
  kind?: string;
  worktree?: Worktree;
}

/** What a prompt hands back when it is confirmed. */
export interface PromptResult {
  name: string;
  message: string;
  checked: boolean;
  remote: string | null;
}

/**
 * A prompt (design decision 6) in the same dialog as the question: a title, one or two text fields, an optional check box and an
 * optional choice of remote. The first field has the focus, or the remote choice when there is no field. A name that is checked is
 * sent to the backend as the user types, and the confirm button is off until git accepts it.
 */
export interface Prompt {
  title: string;
  /** Sentences under the title. */
  lines?: string[];
  name?: {
    label: string;
    value: string;
    /** Checks the name against the repository: git's rules and whether it exists. Without it any text is accepted. */
    check?: { id: string; kind: "branch" | "tag" };
    /** The name as it is now, for a rename: it is not a new name, so the confirm button stays off for it. */
    unchanged?: string;
    /** Whether an empty text is accepted (a stash without a message). */
    optional?: boolean;
    /** The name groups of the repository (`feature/`), most common first: chips insert them and the first match completes the typing. */
    groups?: string[];
  };
  message?: { label: string; optional: boolean };
  checkbox?: { label: string; checked: boolean };
  /** The name field can be drafted by an AI client from the changes of this tab (a stash message). */
  draft?: { id: string };
  remotes?: { label: string; names: string[]; selected: string };
  confirm: string;
  /**
   * Does what was confirmed while the prompt is still open. A text says why it was refused: the prompt then stays open and shows it
   * until the typing changes. With null the prompt closes, and `run` follows.
   */
  accept?: (result: PromptResult) => Promise<string | null>;
  run: (result: PromptResult) => void;
}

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
  /** Sentences under the list of items. */
  after?: string[];
  /** The worktree that the answer acts in. The dialog says when an agent works there now. */
  agentsIn?: string;
  confirm: string;
  /** A second way to go on, a button between Cancel and the confirming one (the push question: to a new branch). */
  alternate?: { label: string; run: () => void; /** The risky way: it carries the danger style, whatever its place. */ danger?: boolean };
  /** The confirming button looks like the primary action although the focus stays on Cancel (the push question: the same-named push). */
  primaryConfirm?: boolean;
  /** The confirming button has the focus, so Enter chooses it. For questions whose answer is safe to give by default. */
  defaultConfirm?: boolean;
  /** The mascot's pose in the question. The force-push question has him cover his eyes. */
  pose?: "forcePush";
  run: () => void;
}

/**
 * What the explanation window shows: two branches of the tab `id`, as read when it was opened. `head` is the checked-out branch and
 * `name` the other one (its upstream for a pull). `intoHead` has `name` as the source, `headOnto` has `head` as the source.
 */
export interface Explanation {
  id: string;
  head: string;
  name: string;
  intoHead: IntegrationOptions;
  headOnto: IntegrationOptions;
  /** The buttons are Pull and merge, and Pull and rebase. */
  pull: boolean;
}

/** A page of choices in the command panel: the color themes of light or of dark, or the key layouts. */
export type CommandPage = ThemeKind | "keys";

type Overlay =
  | { kind: "question"; id: string }
  | { kind: "confirm"; confirmation: Confirmation }
  | { kind: "prompt"; prompt: Prompt }
  | { kind: "commands"; page: CommandPage | null }
  /** The keyboard shortcuts screen. */
  | { kind: "shortcuts" }
  /** The client and the instructions of commit message drafts. `focus` is the part that the command asked for. */
  | { kind: "draft"; focus: "client" | "instructions" }
  /** The update panel: the offer, Install update, Restart now and the automatic-check setting. */
  | { kind: "updates" }
  | { kind: "explain"; explanation: Explanation }
  /** The question before a worktree is removed, and how it ended. `id` is a tab of its repository. */
  | { kind: "removal"; id: string; path: string }
  /** New worktree in the repository of the tab `id`. */
  | { kind: "create-worktree"; id: string; start: WorktreeStart }
  /** Clean up worktrees: the finished ones of the repository of the tab `id`. */
  | { kind: "cleanup"; id: string }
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
        askPrompt: (prompt: Prompt) => open({ kind: "prompt", prompt }),
        showCommands: (page: CommandPage | null = null) => open({ kind: "commands", page }),
        showShortcuts: () => open({ kind: "shortcuts" }),
        showUpdates: () => open({ kind: "updates" }),
        showExplanation: (explanation: Explanation) => open({ kind: "explain", explanation }),
        askRemoval: (id: string, path: string) => open({ kind: "removal", id, path }),
        showCleanup: (id: string) => open({ kind: "cleanup", id }),
        askWorktree: (id: string, start: WorktreeStart = { kind: "default" }) => open({ kind: "create-worktree", id, start }),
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
