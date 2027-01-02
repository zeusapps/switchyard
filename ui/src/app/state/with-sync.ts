import { inject } from "@angular/core";
import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import { SyncService } from "../core/sync-service";
import type { LeftOutBranch, SyncFinished, SyncKind, SyncProgress, SyncStart } from "../core/repository-types";
import { drop, put } from "./keyed";
import { errorText } from "./notice";

/** Without a word from git for this long, the status bar says that git may be waiting for a sign-in window. */
export const QUIET_AFTER_MS = 5000;
/** How long the status bar keeps the last outcome of an operation that went well. */
export const OUTCOME_SHOWN_MS = 4000;

/** The network operation that runs in a tab. There is at most one per tab (the backend refuses a second). */
export interface SyncRun {
  /** Null until the backend has answered the start. */
  operationId: string | null;
  kind: SyncKind;
  /** Git's phase ("Writing objects"), or null before git has said one. */
  phase: string | null;
  percent: number | null;
  /** When the interface started it, for the mascot's 400 ms and the key of the run. */
  startedAt: number;
  cancelling: boolean;
  /** Five seconds without progress: git may be waiting for a sign-in window that opened behind this one. */
  quiet: boolean;
}

/**
 * What a tab shows above its graph until the user dismisses it. `rejected` is a push that the remote refused; the notice of step 8
 * task 4.2 (Pull, Force push) builds on it, so it keeps what the force-push question needs.
 */
export type RepoNotice =
  /** `ofFiles`: a refused write of files. A later write of files of the tab that works takes it away. */
  | { kind: "message"; text: string; ofFiles?: boolean }
  /**
   * A pull that found the branch diverged. For the checked-out branch the notice offers Pull and merge, and Pull and rebase (step
   * 10); for another one (`branch`), Check out, or the worktree that holds it.
   */
  | { kind: "diverged"; text: string; branch?: string }
  /** The branches that Update all branches left behind. */
  | { kind: "leftOut"; text: string; leftOut: LeftOutBranch[] }
  /** `newBranch`: the push was to a new branch of the local name, so a force push (and its check) goes to that branch too, and Pull is not offered. */
  | { kind: "rejected"; text: string; remoteBranch: string | null; remoteHash: string | null; newBranch?: boolean; branch?: string };

/** What the check before a force push found: the question lists these. `remoteHash` is the lease. */
export interface PreparedForcePush {
  remoteBranch: string | null;
  remoteHash: string | null;
  lostCount: number;
  lostSubjects: string[];
  /** The force push goes to the branch of the local name that a rejected push to a new branch was meant for. */
  newBranch: boolean;
  /** The named branch that was checked, as it was then: the force push sends the same, so a branch that changed is refused. */
  named?: Pick<SyncStart, "branch" | "hash" | "upstream">;
}

/** A short word on the status bar after an operation that went well or was cancelled. */
export interface SyncOutcomeNote {
  /** `checkout` is the word after a branch was checked out. */
  kind: SyncKind | "checkout";
  text: string;
}

/** The status bar's word for a pull that stopped on conflicts. */
const conflictsText = (count: number | null | undefined): string =>
  count ? `Stopped on ${count} conflicted ${count === 1 ? "file" : "files"}.` : "Stopped on conflicts.";

const doing: Record<SyncKind, string> = {
  fetch: "Fetching",
  updateAll: "Updating all branches",
  pull: "Pulling",
  pullMerge: "Pulling and merging",
  pullRebase: "Pulling and rebasing",
  push: "Pushing",
  forcePush: "Force pushing",
  pushTag: "Pushing the tag",
  deleteRemoteBranch: "Deleting on the remote",
  prepareForcePush: "Checking the remote",
};

/** The words of a write that waits for this operation: "Waiting for push…". */
const waitsFor: Record<SyncKind, string> = {
  fetch: "fetch",
  updateAll: "the update of all branches",
  pull: "pull",
  pullMerge: "pull",
  pullRebase: "pull",
  push: "push",
  forcePush: "push",
  pushTag: "push",
  deleteRemoteBranch: "delete on the remote",
  prepareForcePush: "the check of the remote",
};

export const waitingText = (kind: SyncKind): string => `Waiting for ${waitsFor[kind]}…`;

/** What the status bar says about a running operation: git's phase with its percentage, or the doing word before git says anything. */
export function progressText(run: Pick<SyncRun, "kind" | "phase" | "percent">): string {
  if (!run.phase) return `${doing[run.kind]}…`;
  return run.percent === null ? `${doing[run.kind]}: ${run.phase}` : `${doing[run.kind]}: ${run.phase} ${run.percent}%`;
}

/** The kinds that can name a local branch. */
const NAMES_A_BRANCH: readonly SyncKind[] = ["pull", "push", "forcePush", "prepareForcePush"];

/** Words about an operation on a named branch name it, unless they already do (`The branch 'x' …`). */
const naming = (branch: string | null | undefined, text: string): string => (branch && !text.includes(`'${branch}'`) ? `${branch}: ${text}` : text);

/** Whether the operation is a push, whatever it pushes. */
export const isPush = (kind: SyncKind): boolean => kind === "push" || kind === "forcePush" || kind === "pushTag";

/**
 * Network work (design decisions 1 and 6): the operation of each tab with its progress, the notice that a failure or a refusal
 * leaves above the graph, and the short word of the last good outcome. The backend allows one operation per repository. Progress and
 * the end arrive over the live connection; the start's answer and the end can come in either order.
 */
export function withSync() {
  return signalStoreFeature(
    withState({
      syncRuns: {} as Record<string, SyncRun>,
      syncNotes: {} as Record<string, SyncOutcomeNote>,
      notices: {} as Record<string, RepoNotice>,
      /** The check before a force push ended well; the question for it is not shown yet. */
      preparedForcePush: {} as Record<string, PreparedForcePush>,
    }),
    withMethods((store, service = inject(SyncService)) => {
      const quietTimers = new Map<string, ReturnType<typeof setTimeout>>();
      const noteTimers = new Map<string, ReturnType<typeof setTimeout>>();
      /** What each tab's running operation was started with: a rejection and the check before a force push need more than the end says. */
      const requests = new Map<string, SyncStart>();
      /** Who waits for the end of a tab's operation. */
      const waiting = new Map<string, ((failure: string | null) => void)[]>();

      function ended(id: string): Promise<string | null> {
        return new Promise((done) => waiting.set(id, [...(waiting.get(id) ?? []), done]));
      }

      /** `failure` is null when the operation ended well. */
      function tell(id: string, failure: string | null): void {
        const listeners = waiting.get(id) ?? [];
        waiting.delete(id);
        for (const done of listeners) done(failure);
      }

      const UNSEEN = "The end of the operation was not seen.";

      function setRun(id: string, run: SyncRun | null): void {
        patchState(store, { syncRuns: run ? put(store.syncRuns(), id, run) : drop(store.syncRuns(), id) });
      }

      function changeRun(id: string, change: Partial<SyncRun>): void {
        const run = store.syncRuns()[id];
        if (run) setRun(id, { ...run, ...change });
      }

      function armQuiet(id: string): void {
        clearTimeout(quietTimers.get(id));
        quietTimers.set(
          id,
          setTimeout(() => changeRun(id, { quiet: true }), QUIET_AFTER_MS),
        );
      }

      function stopQuiet(id: string): void {
        clearTimeout(quietTimers.get(id));
        quietTimers.delete(id);
      }

      function setNotice(id: string, notice: RepoNotice | null): void {
        patchState(store, { notices: notice ? put(store.notices(), id, notice) : drop(store.notices(), id) });
      }

      function setNote(id: string, note: SyncOutcomeNote | null): void {
        clearTimeout(noteTimers.get(id));
        noteTimers.delete(id);
        patchState(store, { syncNotes: note ? put(store.syncNotes(), id, note) : drop(store.syncNotes(), id) });
        if (note) {
          noteTimers.set(
            id,
            setTimeout(() => patchState(store, { syncNotes: drop(store.syncNotes(), id) }), OUTCOME_SHOWN_MS),
          );
        }
      }

      /** The event belongs to the tab's operation: its ID, or any ID while the start has not been answered. */
      function mine(event: { id: string; operationId: string }): boolean {
        const run = store.syncRuns()[event.id];
        return !!run && (run.operationId === null || run.operationId === event.operationId);
      }

      /** The tabs whose run is the operation: the tab that started it, and every other tab of the repository that found it through the backend. */
      function tabsOf(event: { id: string; operationId: string }): string[] {
        const others = Object.keys(store.syncRuns()).filter((id) => id !== event.id && store.syncRuns()[id].operationId === event.operationId);
        return mine(event) ? [event.id, ...others] : others;
      }

      /** Sends the cancel of a run; an operation that is already over ends the run at once. */
      async function sendCancel(id: string, operationId: string): Promise<void> {
        try {
          if (!(await service.cancel(id, operationId))) {
            stopQuiet(id);
            setRun(id, null);
            tell(id, UNSEEN);
          }
        } catch (error) {
          console.error(error);
        }
      }

      function begin(id: string, kind: SyncKind, operationId: string | null): void {
        stopQuiet(id);
        setRun(id, { operationId, kind, phase: null, percent: null, startedAt: Date.now(), cancelling: false, quiet: false });
        armQuiet(id);
      }

      async function readSync(id: string): Promise<void> {
        try {
          const state = await service.state(id);
          const run = store.syncRuns()[id];
          if (state.running && state.kind && !run) begin(id, state.kind, state.operationId ?? null);
          else if (!state.running && run && run.operationId !== null) {
            stopQuiet(id);
            setRun(id, null);
            tell(id, UNSEEN);
          }
        } catch (error) {
          console.error(error);
        }
      }

      async function startSync(id: string, request: SyncStart): Promise<boolean> {
        if (store.syncRuns()[id]) return false;
        // The check before a force push leaves the rejected notice: the user may cancel the question and still has Pull.
        if (request.kind !== "prepareForcePush") setNotice(id, null);
        // The choices come from the request that starts the work, never from the notice, which the user can clear meanwhile.
        requests.set(id, request);
        setNote(id, null);
        begin(id, request.kind, null);
        try {
          const operationId = await service.start(id, request);
          const run = store.syncRuns()[id];
          // The end can arrive before the answer; then there is nothing to remember. A progress message can arrive first and has set the ID.
          if (run && run.operationId === null) {
            changeRun(id, { operationId });
            // Cancel was chosen before the answer came: it goes out now.
            if (run.cancelling) void sendCancel(id, operationId);
          }
          return true;
        } catch (error) {
          console.error(error);
          stopQuiet(id);
          setRun(id, null);
          setNotice(id, { kind: "message", text: naming(NAMES_A_BRANCH.includes(request.kind) ? request.branch : null, errorText(error)) });
          // Another tab of the same repository started it: this tab gets no messages, so it asks.
          if (/already running/i.test(errorText(error))) void readSync(id);
          tell(id, errorText(error));
          return false;
        }
      }

      /** Cancels the tab's operation. It ends with the cancelled outcome; one that is already over ends at once. */
      async function cancelSync(id: string): Promise<void> {
        const run = store.syncRuns()[id];
        if (!run || run.cancelling) return;
        changeRun(id, { cancelling: true });
        // Before the backend has said the operation's ID there is nothing to cancel yet; the first message with the ID sends it.
        if (run.operationId === null) return;
        await sendCancel(id, run.operationId);
      }

      return {
        setNotice,
        /** Shows a short word on the status bar for a few seconds (a checkout; network work sets its own). */
        showNote: (id: string, note: SyncOutcomeNote): void => setNote(id, note),
        dismissNotice: (id: string): void => setNotice(id, null),
        /** The question for a prepared force push is being shown: it is not shown again. */
        takePreparedForcePush(id: string): PreparedForcePush | null {
          const prepared = store.preparedForcePush()[id] ?? null;
          if (prepared) patchState(store, { preparedForcePush: drop(store.preparedForcePush(), id) });
          return prepared;
        },

        /**
         * Starts network work. Answers whether it started; a refusal (another operation runs, no upstream, ...) becomes a notice with
         * the backend's words. A second start while one runs is not sent.
         */
        startSync,

        /**
         * Fetches one remote and waits for the end, after an operation that already runs in the tab. Null when it went well, else
         * why it did not, in words. When `dropped` says so after that wait, nothing is fetched.
         */
        async fetchAndWait(id: string, remote: string, dropped: () => boolean = () => false): Promise<string | null> {
          if (store.syncRuns()[id]) await ended(id);
          if (dropped()) return null;
          const done = ended(id);
          await startSync(id, { kind: "fetch", remote });
          return done;
        },

        cancelSync,

        /**
         * Cancels a fetch of one remote, which New worktree alone starts, in this window or an earlier one. Such a fetch holds the
         * repository's write queue, so a creation would wait for it. Any other operation goes on.
         */
        async cancelStartFetch(id: string): Promise<void> {
          if (store.syncRuns()[id]?.kind === "fetch" && requests.get(id)?.remote) await cancelSync(id);
        },

        applySyncProgress(progress: SyncProgress): void {
          for (const id of tabsOf(progress)) {
            const run = store.syncRuns()[id];
            setRun(id, { ...run, operationId: progress.operationId, phase: progress.phase || run.phase, percent: progress.percent, quiet: false });
            armQuiet(id);
            // Cancel was chosen before the ID was known and progress is the first to bring it: the cancel goes out now, not after the start's answer.
            if (run.operationId === null && run.cancelling) void sendCancel(id, progress.operationId);
          }
        },

        /** The operation ended. The writing tab's lists were read before this arrived, so the interface only has to say how it went. */
        applySyncFinished(result: SyncFinished): void {
          // A tab that found the operation through the backend sees its end, too; it says how it went but has no question to ask.
          const failure = result.outcome === "failed" ? result.message?.trim() || "The operation failed." : result.outcome === "cancelled" ? "Cancelled." : null;
          for (const id of tabsOf(result)) {
            if (id === result.id) continue;
            tell(id, failure);
            stopQuiet(id);
            setRun(id, null);
            if (result.outcome === "done" || result.outcome === "upToDate" || result.outcome === "cancelled" || result.outcome === "conflicts") {
              const other = result.message?.trim() ?? "";
              setNote(id, { kind: result.kind, text: naming(result.branch, other || (result.outcome === "cancelled" ? "Cancelled." : result.outcome === "conflicts" ? conflictsText(result.conflicted) : result.outcome === "done" ? "Done." : "Already up to date.")) });
            }
          }
          const run = store.syncRuns()[result.id];
          if (run && run.operationId !== null && run.operationId !== result.operationId) return;
          stopQuiet(result.id);
          setRun(result.id, null);
          tell(result.id, failure);
          const text = result.message?.trim() ?? "";
          const request = requests.get(result.id);
          const named = result.branch ? { branch: result.branch } : {};
          const say = (fallback: string) => naming(result.branch, text || fallback);
          if (result.kind === "prepareForcePush" && result.outcome === "done") {
            // The rejected notice stays until the user acts on it or dismisses it (cancelling the question keeps it).
            patchState(store, {
              preparedForcePush: put(store.preparedForcePush(), result.id, {
                remoteBranch: result.remoteBranch,
                remoteHash: result.remoteHash,
                lostCount: result.lostCount ?? 0,
                lostSubjects: result.lostSubjects ?? [],
                newBranch: request?.newBranch === true,
                ...(request?.branch ? { named: { branch: request.branch, hash: request.hash, upstream: request.upstream } } : {}),
              }),
            });
            return;
          }
          switch (result.outcome) {
            case "done":
            case "upToDate":
              setNotice(result.id, result.leftOut?.length ? { kind: "leftOut", text: "Not updated:", leftOut: result.leftOut } : null);
              setNote(result.id, { kind: result.kind, text: say(result.outcome === "done" ? "Done." : "Already up to date.") });
              break;
            case "cancelled":
              setNote(result.id, { kind: result.kind, text: say("Cancelled.") });
              break;
            case "conflicts":
              // The merge or rebase is in progress: the bar above the graph carries it from here, so this is only a word on the status bar.
              setNotice(result.id, null);
              setNote(result.id, { kind: result.kind, text: text || conflictsText(result.conflicted) });
              break;
            case "diverged":
              setNotice(result.id, { kind: "diverged", text: say("The branch has diverged."), ...named });
              break;
            case "rejected":
              setNotice(result.id, {
                kind: "rejected",
                text: say("The remote rejected the push."),
                remoteBranch: result.remoteBranch,
                remoteHash: result.remoteHash,
                ...(request?.newBranch ? { newBranch: true } : {}),
                ...named,
              });
              break;
            default:
              setNotice(result.id, { kind: "message", text: say("The operation failed.") });
          }
        },

        /**
         * Asks the backend whether an operation runs, for a window that was reloaded and for a connection that came back: events sent
         * while it was down are lost. A run that the backend does not know ended unseen.
         */
        readSync,

        forgetSync(id: string): void {
          stopQuiet(id);
          clearTimeout(noteTimers.get(id));
          noteTimers.delete(id);
          requests.delete(id);
          tell(id, UNSEEN);
          patchState(store, { syncRuns: drop(store.syncRuns(), id), syncNotes: drop(store.syncNotes(), id), notices: drop(store.notices(), id), preparedForcePush: drop(store.preparedForcePush(), id) });
        },
      };
    }),
  );
}
