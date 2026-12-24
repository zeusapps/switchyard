import { inject } from "@angular/core";
import { patchState, signalStoreFeature, type, withMethods, withState } from "@ngrx/signals";
import { ConflictMarkersError, RepositoryService } from "../core/repository-service";
import type { IntegrateRequest, IntegrationOptions, IntegrationResult, OperationInfo } from "../core/repository-types";
import { drop, put } from "./keyed";
import { errorText, keepGitsWords } from "./notice";
import type { RepoNotice } from "./with-sync";

/**
 * What the menus of a branch may offer against the checked-out branch, as the backend answered for `name`: merge and fast-forward
 * come from reading with the branch as the source, rebase from reading with the checked-out branch as the source.
 */
export interface BranchMenuOptions {
  id: string;
  name: string;
  head: string;
  /** The checked-out branch and `name`, with the branch as the source. Null until read, or when the read failed. */
  intoHead: IntegrationOptions | null;
  /** The checked-out branch as the source and `name` as the target. */
  headOnto: IntegrationOptions | null;
}

/**
 * Step 10's writes and reads (design decisions 2, 3, 4 and 5): what the drop menu may offer, fast-forward, merge and rebase, the merge or
 * rebase in progress with continue and abort, and the conflicted files. Every write is one request through the backend's write queue, and
 * a refusal keeps its words as the tab's notice. The state of the operation follows the backend's `operation` part and is read again after
 * each write here, so the bar changes without waiting for the notice.
 */
export function withIntegration() {
  return signalStoreFeature(
    {
      methods: type<{ setNotice(id: string, notice: RepoNotice | null): void }>(),
    },
    withState({
      /** The merge or rebase of each tab, with the count of its conflicted files; null when none is in progress. */
      operations: {} as Record<string, OperationInfo | null>,
      /** The tabs where an integration, a continue or an abort runs. */
      integrating: {} as Record<string, boolean>,
      /** The options of the branch menu that is open, once they have been read. */
      branchMenu: null as BranchMenuOptions | null,
    }),
    withMethods((store, service = inject(RepositoryService)) => {
      const operationReads = new Map<string, number>();
      let menuReads = 0;

      function setBusy(id: string, busy: boolean): void {
        patchState(store, { integrating: busy ? put(store.integrating(), id, true) : drop(store.integrating(), id) });
      }

      async function loadOperation(id: string): Promise<void> {
        const read = (operationReads.get(id) ?? 0) + 1;
        operationReads.set(id, read);
        try {
          const operation = await service.operation(id);
          if (operationReads.get(id) === read) patchState(store, { operations: put(store.operations(), id, operation.kind ? operation : null) });
        } catch (error) {
          console.error(error);
        }
      }

      /** A write of this feature: the busy flag, git's words as the notice on a refusal, and a fresh look at the operation after it. */
      async function run<T>(id: string, work: () => Promise<T>): Promise<T | null> {
        setBusy(id, true);
        try {
          return await keepGitsWords(store, id, work);
        } finally {
          setBusy(id, false);
          void loadOperation(id);
        }
      }

      return {
        loadOperation,

        /** The operation of a tab that was dropped from view is read again when the tab shows. */
        dropOperation(id: string): void {
          operationReads.set(id, (operationReads.get(id) ?? 0) + 1);
          patchState(store, { operations: drop(store.operations(), id) });
        },

        /** What the drop menu may offer, or null when a branch is gone (its message becomes the tab's notice). */
        readIntegration: (id: string, source: string, target: string): Promise<IntegrationOptions | null> => keepGitsWords(store, id, () => service.integration(id, source, target)),

        /** The same read for something that must not change the tab: the notice stays, and only a failure replaces it. */
        async peekIntegration(id: string, source: string, target: string): Promise<IntegrationOptions | null> {
          try {
            return await service.integration(id, source, target);
          } catch (error) {
            console.error(error);
            store.setNotice(id, { kind: "message", text: errorText(error) });
            return null;
          }
        },

        /** Fast-forward, merge or rebase. Answers the result (done, or stopped on conflicts), or null when it was refused or failed. */
        integrate: (id: string, request: IntegrateRequest): Promise<IntegrationResult | null> => run(id, () => service.integrate(id, request)),

        /** Continues the merge or rebase in progress; a rebase can stop again on the next commit. */
        continueOperation: (id: string): Promise<IntegrationResult | null> => run(id, () => service.continueOperation(id)),

        /** Answers whether the abort went through. */
        async abortOperation(id: string): Promise<boolean> {
          return (await run(id, async () => (await service.abortOperation(id), true))) === true;
        },

        /**
         * Stages a conflicted file. `ask` means that the file still has conflict markers, or could not be read: the caller asks with the backend's words and
         * sends it again with `force`. `failed` has left git's words as the notice.
         */
        async markResolved(id: string, path: string, force: boolean): Promise<"done" | { ask: string; markers: boolean } | "failed"> {
          try {
            const answer = await keepGitsWords(store, id, async () => {
              try {
                await service.markResolved(id, path, force);
                return "done" as const;
              } catch (error) {
                if (error instanceof ConflictMarkersError) return { ask: error.message, markers: error.markers };
                throw error;
              }
            });
            return answer ?? "failed";
          } finally {
            void loadOperation(id);
          }
        },

        /** Opens a conflicted file in the system's editor for its type. A refusal (a type that would run, say) becomes the notice. */
        async openInEditor(id: string, path: string): Promise<void> {
          await keepGitsWords(store, id, () => service.openInEditor(id, path));
        },

        /** Reads what the menu of branch `name` may offer against the checked-out branch `head`. Entries appear when the answers do. */
        async loadBranchMenu(id: string, name: string, head: string): Promise<void> {
          const read = ++menuReads;
          patchState(store, { branchMenu: { id, name, head, intoHead: null, headOnto: null } });
          const [intoHead, headOnto] = await Promise.all([
            service.integration(id, name, head).catch((error: unknown) => (console.error(error), null)),
            service.integration(id, head, name).catch((error: unknown) => (console.error(error), null)),
          ]);
          if (read === menuReads) patchState(store, { branchMenu: { id, name, head, intoHead, headOnto } });
        },

        clearBranchMenu(): void {
          menuReads++;
          if (store.branchMenu()) patchState(store, { branchMenu: null });
        },

        forgetIntegration(id: string): void {
          operationReads.delete(id);
          patchState(store, { operations: drop(store.operations(), id), integrating: drop(store.integrating(), id) });
        },
      };
    }),
  );
}
