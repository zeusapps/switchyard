import { inject } from "@angular/core";
import { patchState, signalStoreFeature, type, withMethods, withState } from "@ngrx/signals";
import { RepositoryService } from "../core/repository-service";
import type { LostCommits, RefNameCheck } from "../core/repository-types";
import { drop, put } from "./keyed";
import type { RepoNotice } from "./with-sync";

/** The writes of branches, tags and stashes that run in a tab. Keys: `branch`, `tag`, `stash`, `pop`, `apply` and `drop`. */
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
      methods: type<{ setNotice(id: string, notice: RepoNotice | null): void }>(),
    },
    withState({
      /** What runs in each tab, so that a button shows that it works and the status bar says what a waiting write waits for. */
      refWrites: {} as Record<string, RefWriteKey[]>,
    }),
    withMethods((store, service = inject(RepositoryService)) => {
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

      return {
        createBranch: (id: string, name: string, hash: string, checkout: boolean) => write(id, "branch", () => service.createBranch(id, name, hash, checkout)),
        checkoutBranch: (id: string, name: string, hash: string) => write(id, "branch", () => service.checkoutBranch(id, name, hash)),
        /** `name` is the remote branch as `origin/feature`. */
        checkoutRemoteBranch: (id: string, name: string, hash: string) => write(id, "branch", () => service.checkoutRemoteBranch(id, name, hash)),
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

        /** How many files a stash holds, for the question before it is dropped; null when that could not be read. */
        async readStashFiles(id: string, hash: string): Promise<number | null> {
          try {
            return (await service.changes(id, { kind: "stash", hash })).files.length;
          } catch (error) {
            console.error(error);
            return null;
          }
        },

        forgetRefWrites(id: string): void {
          patchState(store, { refWrites: drop(store.refWrites(), id) });
        },
      };
    }),
  );
}
