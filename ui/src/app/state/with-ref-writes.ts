import { inject } from "@angular/core";
import { patchState, signalStoreFeature, type, withMethods, withState } from "@ngrx/signals";
import { RepositoryService } from "../core/repository-service";
import type { LostCommits, RefNameCheck } from "../core/repository-types";
import { drop, put } from "./keyed";
import type { RepoNotice, SyncOutcomeNote } from "./with-sync";

/** The writes of branches, tags and stashes that run in a tab. Keys: `branch`, `tag`, `stash`, `pop`, `apply` and `drop`. */
/** How long the label of a branch that was just checked out stays highlighted. */
export const FLASH_SHOWN_MS = 1600;

export type RefWriteKey = "branch" | "tag" | "stash" | "pop" | "apply" | "drop";

const errorText = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/**
 * The quick writes of step 8 (design decisions 1, 3 and 6): branches, tags and stashes. Each is one request through the backend's
 * write queue that carries the hash the interface showed; a refusal or a failure keeps git's own message as the tab's notice. Like
 * the writes of step 6 these read no lists: the backend's notice of the app's own write makes the store read them again.
 */
export function withRefWrites() {
  return signalStoreFeature(
    {
      methods: type<{ setNotice(id: string, notice: RepoNotice | null): void; showNote(id: string, note: SyncOutcomeNote): void }>(),
    },
    withState({
      /** What runs in each tab, so that a button shows that it works and the status bar says what a waiting write waits for. */
      refWrites: {} as Record<string, RefWriteKey[]>,
      /** The branch whose label is highlighted for a moment after it was checked out, by tab. */
      flashedBranch: {} as Record<string, string>,
    }),
    withMethods((store, service = inject(RepositoryService)) => {
      const flashTimers = new Map<string, ReturnType<typeof setTimeout>>();

      function begin(id: string, key: RefWriteKey): void {
        patchState(store, { refWrites: put(store.refWrites(), id, [...(store.refWrites()[id] ?? []), key]) });
      }

      function end(id: string, key: RefWriteKey): void {
        const keys = [...(store.refWrites()[id] ?? [])];
        const at = keys.indexOf(key);
        if (at >= 0) keys.splice(at, 1);
        patchState(store, { refWrites: keys.length > 0 ? put(store.refWrites(), id, keys) : drop(store.refWrites(), id) });
      }

      /** Runs a write. Answers whether it went through; a failure keeps the message as the tab's notice. */
      async function write(id: string, key: RefWriteKey, run: () => Promise<void>): Promise<boolean> {
        store.setNotice(id, null);
        begin(id, key);
        try {
          await run();
          return true;
        } catch (error) {
          console.error(error);
          store.setNotice(id, { kind: "message", text: errorText(error) });
          return false;
        } finally {
          end(id, key);
        }
      }

      /** A checkout went through: the status bar says so for a few seconds and the branch's label is highlighted briefly. */
      function announceCheckout(id: string, name: string): void {
        store.showNote(id, { kind: "checkout", text: `Checked out ${name}` });
        clearTimeout(flashTimers.get(id));
        patchState(store, { flashedBranch: put(store.flashedBranch(), id, name) });
        flashTimers.set(
          id,
          setTimeout(() => patchState(store, { flashedBranch: drop(store.flashedBranch(), id) }), FLASH_SHOWN_MS),
        );
      }

      return {
        // Every checkout that went through says so here, once.
        createBranch: async (id: string, name: string, hash: string, checkout: boolean) => {
          const done = await write(id, "branch", () => service.createBranch(id, name, hash, checkout));
          if (done && checkout) announceCheckout(id, name);
          return done;
        },
        checkoutBranch: async (id: string, name: string, hash: string) => {
          const done = await write(id, "branch", () => service.checkoutBranch(id, name, hash));
          if (done) announceCheckout(id, name);
          return done;
        },
        /** `name` is the remote branch as `origin/feature`; `localName` is the branch that it is checked out as (`feature`). */
        checkoutRemoteBranch: async (id: string, name: string, hash: string, localName: string) => {
          const done = await write(id, "branch", () => service.checkoutRemoteBranch(id, name, hash));
          if (done) announceCheckout(id, localName);
          return done;
        },
        renameBranch: (id: string, name: string, hash: string, newName: string) => write(id, "branch", () => service.renameBranch(id, name, hash, newName)),
        deleteBranch: (id: string, name: string, hash: string, force: boolean) => write(id, "branch", () => service.deleteBranch(id, name, hash, force)),
        createTag: (id: string, name: string, hash: string, message?: string) => write(id, "tag", () => service.createTag(id, name, hash, message)),
        deleteTag: (id: string, name: string, hash: string) => write(id, "tag", () => service.deleteTag(id, name, hash)),
        writeStash: (id: string, message?: string) => write(id, "stash", () => service.stash(id, message)),
        writeStashAction: (id: string, action: "pop" | "apply" | "drop", index: number, hash: string) => write(id, action, () => service.stashAction(id, action, index, hash)),

        /** Git's verdict on a name, or null when it could not be read (the prompt then says so). */
        async checkRefName(id: string, kind: "branch" | "tag", name: string, signal?: AbortSignal): Promise<RefNameCheck | null> {
          try {
            return await service.refName(id, kind, name, signal);
          } catch (error) {
            if (!signal?.aborted) console.error(error);
            return null;
          }
        },

        /** The commits that deleting a branch would lose, or null when git could not say (its message becomes the notice). */
        async readLostCommits(id: string, name: string, hash: string): Promise<LostCommits | null> {
          store.setNotice(id, null);
          try {
            return await service.lostCommits(id, name, hash);
          } catch (error) {
            console.error(error);
            store.setNotice(id, { kind: "message", text: errorText(error) });
            return null;
          }
        },

        /** The paths of the files a stash holds, for the question before it is dropped; null when that could not be read. */
        async readStashFiles(id: string, hash: string): Promise<string[] | null> {
          try {
            return (await service.changes(id, { kind: "stash", hash })).files.map((file) => file.path);
          } catch (error) {
            console.error(error);
            return null;
          }
        },

        forgetRefWrites(id: string): void {
          clearTimeout(flashTimers.get(id));
          flashTimers.delete(id);
          patchState(store, { refWrites: drop(store.refWrites(), id), flashedBranch: drop(store.flashedBranch(), id) });
        },
      };
    }),
  );
}
