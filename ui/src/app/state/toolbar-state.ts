import type { References, SyncKind, WorkingTreeStatus } from "../core/repository-types";
import type { RefWriteKey } from "./with-ref-writes";
import { isPush } from "./with-sync";

/** `updateAll` is the entry of the menu beside Pull. */
export type ToolbarButton = "fetch" | "pull" | "updateAll" | "push" | "branch" | "stash" | "pop";

/** One button: whether it can be chosen, why not (the hint of a disabled button), and whether its own operation runs. */
export interface ButtonState {
  enabled: boolean;
  reason: string | null;
  working: boolean;
}

export interface ToolbarState {
  buttons: Record<ToolbarButton, ButtonState>;
  /** Commits that the checked-out branch lacks (Pull) and has (Push); null without an upstream that is still there. */
  behind: number | null;
  ahead: number | null;
}

export interface ToolbarInput {
  references: References | undefined;
  status: WorkingTreeStatus | undefined;
  /** The kind of the network operation that runs in the tab. */
  running: SyncKind | null;
  /** The quick writes that run in the tab. */
  writing: readonly RefWriteKey[];
}

const NO_BRANCH = "No branch is checked out.";
const NO_COMMITS = "The repository has no commits yet.";
const NO_REMOTE = "This repository has no remote.";
const BUSY = "Another network operation is running in this repository.";

/**
 * What the toolbar of the active repository offers (spec: repository-toolbar). A button that cannot run now is disabled, and its
 * reason is the hint. The buttons that write stay usable while the network works: they queue behind it.
 */
export function toolbarState(input: ToolbarInput): ToolbarState {
  const { references, status, running, writing } = input;
  const available = (): ButtonState => ({ enabled: true, reason: null, working: false });
  const off = (reason: string): ButtonState => ({ enabled: false, reason, working: false });
  const buttons: Record<ToolbarButton, ButtonState> = {
    fetch: available(),
    pull: available(),
    updateAll: available(),
    push: available(),
    branch: available(),
    stash: available(),
    pop: available(),
  };
  if (!references) {
    for (const key of Object.keys(buttons) as ToolbarButton[]) buttons[key] = off("Reading the repository.");
    return { buttons, behind: null, ahead: null };
  }

  const hasCommit = references.head.hash !== null;
  const branch = references.head.branch ? references.local.find((candidate) => candidate.name === references.head.branch) : undefined;
  const counted = branch?.upstream && !branch.upstreamGone ? branch : null;
  const remotes = references.remotes.length;

  buttons.fetch = remotes === 0 ? off(NO_REMOTE) : running ? off(BUSY) : available();
  if (remotes === 0) buttons.updateAll = off(NO_REMOTE);
  else if (!hasCommit && references.local.length === 0) buttons.updateAll = off(NO_COMMITS);
  else if (running) buttons.updateAll = off(BUSY);

  if (!references.head.branch) buttons.pull = off(NO_BRANCH);
  else if (!hasCommit) buttons.pull = off(NO_COMMITS);
  else if (!branch?.upstream) buttons.pull = off("The branch has no upstream.");
  else if (branch.upstreamGone) buttons.pull = off(`The upstream ${branch.upstream} is gone.`);
  else if (running) buttons.pull = off(BUSY);

  if (!references.head.branch) buttons.push = off(NO_BRANCH);
  else if (remotes === 0) buttons.push = off(NO_REMOTE);
  else if (!hasCommit) buttons.push = off(NO_COMMITS);
  else if (running) buttons.push = off(BUSY);

  if (!hasCommit) buttons.branch = off(NO_COMMITS);

  if (!status) buttons.stash = off("Reading the repository.");
  else if (!status.hasChanges) buttons.stash = off("There are no changes to stash.");

  if (!hasCommit) buttons.pop = off(NO_COMMITS);
  else if (references.stashes.length === 0) buttons.pop = off("There is no stash to pop.");

  buttons.fetch.working = running === "fetch";
  buttons.pull.working = running === "pull" || running === "pullMerge" || running === "pullRebase" || running === "updateAll";
  buttons.push.working = running !== null && isPush(running);
  buttons.branch.working = writing.includes("branch");
  buttons.stash.working = writing.includes("stash");
  buttons.pop.working = writing.includes("pop");
  return { buttons, behind: counted?.behind ?? null, ahead: counted?.ahead ?? null };
}
