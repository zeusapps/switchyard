import { inject } from "@angular/core";
import { patchState, signalStoreFeature, type, withMethods, withState } from "@ngrx/signals";
import { DraftService } from "../core/draft-service";
import type { DraftCancelled, DraftClients, DraftFailed, DraftReady } from "../core/repository-types";
import { drop, put } from "./keyed";
import { errorText } from "./notice";
import { CommitDraft, emptyDraft } from "./with-writes";

/** A commit message draft that was started in a tab and has not ended. */
export interface DraftRun {
  /** Null until the backend has answered the start. */
  draftId: string | null;
  /** The message in the box when the draft started: a draft never replaces text that was typed after that. */
  baseline: string;
  /** Cancel was chosen. A result that arrives after it is not used. */
  cancelling: boolean;
  /** What the draft is for: the commit box's message, or the message field of the stash prompt. */
  kind: "commit" | "stash";
}

/** Where the message of a failed draft is kept: the commit box reads the tab's id, the stash prompt reads this one. */
const stashSlot = (id: string) => `stash:${id}`;

/** Why the clients cannot draft (none found, or the selected one missing or signed out), in the app's words; null when the selected client is usable. */
function clientReason(clients: DraftClients): string | null {
  const status = clients.clients.find((client) => client.id === clients.selected);
  if (!status) {
    const hints = clients.clients.map((client) => client.message).filter((message): message is string => !!message);
    return `No AI client was found. ${hints.join(" ")}`.trim();
  }
  if (!status.installed) return status.message ?? `${status.name} is not installed.`;
  if (!status.signedIn) return status.message ?? `Sign in to ${status.name} by running it once in a terminal.`;
  return null;
}

/** The sentence that says why Draft is unavailable, or null when it is available. It holds no account details. */
export function draftReason(input: { staged: number; amend: boolean; clients: DraftClients | null; stashRunning?: boolean }): string | null {
  if (input.stashRunning) return "A stash message draft is running in this tab.";
  if (input.staged === 0 && !input.amend) return "Stage changes to draft a message.";
  return input.clients ? clientReason(input.clients) : "Looking for the AI clients.";
}

/** The sentence that says why a stash message cannot be drafted, or null when it can: nothing to stash, or the same client rule as a commit draft. */
export function stashDraftReason(input: { hasChanges: boolean; clients: DraftClients | null; commitRunning?: boolean }): string | null {
  if (input.commitRunning) return "A commit message draft is running in this tab.";
  if (!input.hasChanges) return "There are no changes to draft a message from.";
  return input.clients ? clientReason(input.clients) : "Looking for the AI clients.";
}

/** True while Draft is unavailable for a reason that the user can remove outside the app: the same client rule as `draftReason`. */
export function clientsNeedUser(clients: DraftClients | null): boolean {
  return clients !== null && clientReason(clients) !== null;
}

/** The shortest time between two looks that the window's return starts. */
export const RECHECK_INTERVAL_MS = 10_000;

const messageKey = (draft: Pick<CommitDraft, "summary" | "description">) => `${draft.summary}\u0000${draft.description}`;

/**
 * Commit message drafts (step 7): which AI clients the backend found, the draft that runs in each tab, and what a result does to the
 * message box. A draft starts with a request that answers at once; its result arrives over the live connection, and exactly one of
 * ready, failed or cancelled arrives for each draft. It is joined with the writes in `changesAndWrites`, because `signalStore` takes
 * at most 15 features and the store is at that limit.
 */
export function withDrafts() {
  return signalStoreFeature(
    {
      state: type<{ drafts: Record<string, CommitDraft> }>(),
      methods: type<{ setDraft(id: string, change: Partial<CommitDraft>): void }>(),
    },
    withState({
      /** What the backend found, or null before the first answer. */
      draftClients: null as DraftClients | null,
      /** The draft that runs in each tab. */
      draftRuns: {} as Record<string, DraftRun>,
      /** The short message of the last draft that failed, for the commit box of the tab. */
      draftMessages: {} as Record<string, string>,
      /** The message that a stash draft made for the prompt of each tab, until the prompt takes it. */
      stashDrafts: {} as Record<string, string>,
    }),
    withMethods((store, service = inject(DraftService)) => {
      function setRun(id: string, run: DraftRun | null): void {
        patchState(store, { draftRuns: run ? put(store.draftRuns(), id, run) : drop(store.draftRuns(), id) });
      }

      function setMessage(id: string, text: string | null): void {
        patchState(store, { draftMessages: text === null ? drop(store.draftMessages(), id) : put(store.draftMessages(), id, text) });
      }

      // Not state: no view reads them.
      let looking = false;
      let lastLookAt = Number.NEGATIVE_INFINITY;
      // A return that came during a look, or inside the interval, is looked at once when the look ends or the interval is over.
      let returnedDuringLook = false;
      let trailingLook: ReturnType<typeof setTimeout> | null = null;

      async function loadDraftClients(refresh = false): Promise<void> {
        looking = true;
        lastLookAt = Date.now();
        try {
          patchState(store, { draftClients: await service.clients(refresh) });
        } catch (error) {
          console.error(error);
        } finally {
          looking = false;
          if (returnedDuringLook) {
            returnedDuringLook = false;
            void recheckDraftClients();
          }
        }
      }

      /**
       * The window came back to the front: look at the clients again, so that Draft turns on after the user installed or signed in to a
       * client in a terminal. It looks only while Draft waits for the user, one look at a time and at most once every 10 seconds; a
       * return that cannot look at once is looked at when the running look ends or the 10 seconds are over. Shared by both clients: the
       * server runs each client's own check.
       */
      async function recheckDraftClients(): Promise<void> {
        if (!clientsNeedUser(store.draftClients())) {
          if (trailingLook) clearTimeout(trailingLook);
          trailingLook = null;
          return;
        }
        if (looking) {
          returnedDuringLook = true;
          return;
        }
        const wait = lastLookAt + RECHECK_INTERVAL_MS - Date.now();
        if (wait > 0) {
          trailingLook ??= setTimeout(() => {
            trailingLook = null;
            void recheckDraftClients();
          }, wait);
          return;
        }
        await loadDraftClients(true);
      }

      /** The run that an event belongs to: the tab's, unless the event is of an older draft. */
      function runOf(event: { id: string; draftId: string }): DraftRun | null {
        const run = store.draftRuns()[event.id];
        return run && (run.draftId === null || run.draftId === event.draftId) ? run : null;
      }

      /** Cancels the draft of the tab. It ends with the cancelled event; one that is already over ends at once. */
      async function cancelDraft(id: string): Promise<void> {
        const run = store.draftRuns()[id];
        if (!run) return;
        if (!run.cancelling) setRun(id, { ...run, cancelling: true });
        // Before the backend has answered the start there is nothing to cancel yet: the start does it when the answer comes.
        if (run.draftId === null) return;
        try {
          if (!(await service.cancel(id, run.draftId))) setRun(id, null);
        } catch (error) {
          console.error(error);
        }
      }

      /** The slot of the message that the draft of that kind shows. */
      const slot = (id: string, kind: DraftRun["kind"]) => (kind === "stash" ? stashSlot(id) : id);

      async function start(id: string, amend: boolean, kind: DraftRun["kind"]): Promise<void> {
        if (store.draftRuns()[id]) return;
        setMessage(slot(id, kind), null);
        setRun(id, { draftId: null, baseline: messageKey(store.drafts()[id] ?? emptyDraft), cancelling: false, kind });
        try {
          const draftId = await service.start(id, amend, kind);
          const run = store.draftRuns()[id];
          // The result can arrive before this answer does; then the run is gone and there is nothing to keep.
          if (!run || run.draftId !== null) return;
          setRun(id, { ...run, draftId });
          if (run.cancelling) await cancelDraft(id);
        } catch (error) {
          const run = store.draftRuns()[id];
          if (run?.draftId === null) setRun(id, null);
          setMessage(slot(id, kind), errorText(error));
          // The user may have installed the client or signed in since the last look.
          void loadDraftClients(true);
        }
      }

      return {
        loadDraftClients,
        cancelDraft,

        recheckDraftClients,

        /** Chooses the client of drafts (null: the first one installed) and reads what that means for Draft. */
        async chooseDraftClient(client: string | null): Promise<void> {
          await service.chooseClient(client);
          await loadDraftClients();
        },

        /** Starts a draft for the staged changes. The result arrives as an event. A refusal is shown as the tab's message. */
        startDraft: (id: string, amend: boolean): Promise<void> => start(id, amend, "commit"),

        /** Starts a draft of a stash message from the working tree. The result is kept for the prompt (`takeStashDraft`); a refusal or failure is its message. */
        startStashDraft: (id: string): Promise<void> => start(id, false, "stash"),

        /** The message that a stash draft made for the tab, once; the prompt puts it in its field. */
        takeStashDraft(id: string): string | null {
          const text = store.stashDrafts()[id] ?? null;
          if (text !== null) patchState(store, { stashDrafts: drop(store.stashDrafts(), id) });
          return text;
        },

        /** The prompt of a stash opened or closed: a draft that is not wanted ends, and a result nobody took is forgotten. */
        endStashDraft(id: string): void {
          patchState(store, { stashDrafts: drop(store.stashDrafts(), id), draftMessages: drop(store.draftMessages(), stashSlot(id)) });
          if (store.draftRuns()[id]?.kind === "stash") void cancelDraft(id);
        },

        /** The sentence of the last stash draft that failed, for the prompt of the tab. */
        stashDraftMessage: (id: string): string | null => store.draftMessages()[stashSlot(id)] ?? null,

        /** Fills the message box with a ready draft. Answers whether it did. A draft that is not wanted any more is dropped. */
        applyDraftReady(event: DraftReady): boolean {
          const run = runOf(event);
          if (!run) return false;
          setRun(event.id, null);
          if (run.cancelling) return false;
          if (run.kind === "stash") {
            // The prompt of the stash takes the line; the commit box and the ticket are not part of it.
            patchState(store, { stashDrafts: put(store.stashDrafts(), event.id, event.summary) });
            return false;
          }
          const current = store.drafts()[event.id] ?? emptyDraft;
          if (messageKey(current) !== run.baseline) {
            setMessage(event.id, "The message changed while the draft was made, so the draft was not used. Draft again to replace it.");
            return false;
          }
          store.setDraft(event.id, { summary: event.summary, description: event.description });
          return true;
        },

        applyDraftFailed(event: DraftFailed): void {
          const run = runOf(event);
          if (!run) return;
          setRun(event.id, null);
          // The user asked for the end of this draft; what ended it is no news.
          if (!run.cancelling) setMessage(slot(event.id, run.kind), event.message);
          void loadDraftClients(true);
        },

        applyDraftCancelled(event: DraftCancelled): void {
          if (runOf(event)) setRun(event.id, null);
        },

        dismissDraftMessage(id: string): void {
          setMessage(id, null);
        },

        /** After a lost connection the result of a running draft may have been missed, so the drafts end with a message. */
        endDraftsAfterLostConnection(): void {
          for (const [id, run] of Object.entries(store.draftRuns())) {
            // The server may still hold the draft, which would refuse a new one: cancel it as well.
            if (run?.draftId) void service.cancel(id, run.draftId).catch(() => undefined);
            setRun(id, null);
            setMessage(slot(id, run.kind), "The connection to the app was lost while the draft was made. Draft again.");
          }
        },

        /** Forgets the drafts of a closed tab. The backend cancels the process when the tab closes. */
        forgetDrafts(id: string): void {
          patchState(store, {
            draftRuns: drop(store.draftRuns(), id),
            draftMessages: drop(drop(store.draftMessages(), id), stashSlot(id)),
            stashDrafts: drop(store.stashDrafts(), id),
          });
        },
      };
    }),
  );
}
