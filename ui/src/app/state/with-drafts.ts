import { inject } from "@angular/core";
import { patchState, signalStoreFeature, type, withMethods, withState } from "@ngrx/signals";
import { DraftService } from "../core/draft-service";
import type { DraftCancelled, DraftClients, DraftFailed, DraftReady } from "../core/repository-types";
import { drop, put } from "./keyed";
import { CommitDraft, emptyDraft } from "./with-writes";

/** A commit message draft that was started in a tab and has not ended. */
export interface DraftRun {
  /** Null until the backend has answered the start. */
  draftId: string | null;
  /** The message in the box when the draft started: a draft never replaces text that was typed after that. */
  baseline: string;
  /** Cancel was chosen. A result that arrives after it is not used. */
  cancelling: boolean;
}

/** The sentence that says why Draft is unavailable, or null when it is available. It holds no account details. */
export function draftReason(input: { staged: number; amend: boolean; clients: DraftClients | null }): string | null {
  if (input.staged === 0 && !input.amend) return "Stage changes to draft a message.";
  const { clients } = input;
  if (!clients) return "Looking for the AI clients.";
  const status = clients.clients.find((client) => client.id === clients.selected);
  if (!status) {
    const hints = clients.clients.map((client) => client.message).filter((message): message is string => !!message);
    return `No AI client was found. ${hints.join(" ")}`.trim();
  }
  if (!status.installed) return status.message ?? `${status.name} is not installed.`;
  if (!status.signedIn) return status.message ?? `Sign in to ${status.name} by running it once in a terminal.`;
  return null;
}

const messageKey = (draft: Pick<CommitDraft, "summary" | "description">) => `${draft.summary}\u0000${draft.description}`;

const errorText = (error: unknown): string => (error instanceof Error ? error.message : String(error));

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
    }),
    withMethods((store, service = inject(DraftService)) => {
      function setRun(id: string, run: DraftRun | null): void {
        patchState(store, { draftRuns: run ? put(store.draftRuns(), id, run) : drop(store.draftRuns(), id) });
      }

      function setMessage(id: string, text: string | null): void {
        patchState(store, { draftMessages: text === null ? drop(store.draftMessages(), id) : put(store.draftMessages(), id, text) });
      }

      async function loadDraftClients(refresh = false): Promise<void> {
        try {
          patchState(store, { draftClients: await service.clients(refresh) });
        } catch (error) {
          console.error(error);
        }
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

      return {
        loadDraftClients,
        cancelDraft,

        /** Chooses the client of drafts (null: the first one installed) and reads what that means for Draft. */
        async chooseDraftClient(client: string | null): Promise<void> {
          await service.chooseClient(client);
          await loadDraftClients();
        },

        /** Starts a draft for the staged changes. The result arrives as an event. A refusal is shown as the tab's message. */
        async startDraft(id: string, amend: boolean): Promise<void> {
          if (store.draftRuns()[id]) return;
          setMessage(id, null);
          setRun(id, { draftId: null, baseline: messageKey(store.drafts()[id] ?? emptyDraft), cancelling: false });
          try {
            const draftId = await service.start(id, amend);
            const run = store.draftRuns()[id];
            // The result can arrive before this answer does; then the run is gone and there is nothing to keep.
            if (!run || run.draftId !== null) return;
            setRun(id, { ...run, draftId });
            if (run.cancelling) await cancelDraft(id);
          } catch (error) {
            const run = store.draftRuns()[id];
            if (run?.draftId === null) setRun(id, null);
            setMessage(id, errorText(error));
            // The user may have installed the client or signed in since the last look.
            void loadDraftClients(true);
          }
        },

        /** Fills the message box with a ready draft. Answers whether it did. A draft that is not wanted any more is dropped. */
        applyDraftReady(event: DraftReady): boolean {
          const run = runOf(event);
          if (!run) return false;
          setRun(event.id, null);
          if (run.cancelling) return false;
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
          if (!run.cancelling) setMessage(event.id, event.message);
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
            setMessage(id, "The connection to the app was lost while the draft was made. Draft again.");
          }
        },

        /** Forgets the drafts of a closed tab. The backend cancels the process when the tab closes. */
        forgetDrafts(id: string): void {
          patchState(store, { draftRuns: drop(store.draftRuns(), id), draftMessages: drop(store.draftMessages(), id) });
        },
      };
    }),
  );
}
