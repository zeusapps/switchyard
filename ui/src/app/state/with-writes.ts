import { inject } from "@angular/core";
import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import { RepositoryService } from "../core/repository-service";
import { CommitState, FileWriteAction, IgnoreEntry, LineWrite } from "../core/repository-types";
import { drop, put } from "./keyed";
import { errorText } from "./notice";
import type { FileGroupId } from "./with-changes";

/** A file that a write acts on: the list it was chosen in tells which side (the unstaged or the staged changes) is meant. */
export interface WriteFile {
  path: string;
  oldPath: string | null;
  group: FileGroupId;
}

/** The key of an entry in `WriteState.pending`. */
export const entryKey = (file: { group: FileGroupId; path: string }): string => `${file.group}:${file.path}`;

/** The writes of a tab: what is running (entry keys, `lines` for chosen lines, `commit`) and git's message of the last one that failed. */
export interface WriteState {
  pending: string[];
  message: { group: FileGroupId | "commit"; text: string; /** What was tried, when it was a file write. */ action?: FileWriteAction | "ignore" } | null;
}

/** The commit message that is being typed, kept for the tab while the app runs. */
export interface CommitDraft {
  summary: string;
  description: string;
  amend: boolean;
  /** The prepared message that the box started with, so the same one does not fill it again. */
  prepared: string | null;
}

export const emptyDraft: CommitDraft = { summary: "", description: "", amend: false, prepared: null };

/** A message as the commit box holds it: the first line, and the rest after the blank line. */
export function splitMessage(message: string): { summary: string; description: string } {
  const text = message.replace(/\r\n/g, "\n").trimEnd();
  const end = text.indexOf("\n");
  return end < 0 ? { summary: text, description: "" } : { summary: text.slice(0, end), description: text.slice(end + 1).replace(/^\n+/, "") };
}

/** The message that a draft commits: the summary, a blank line and the description. */
export function messageOf(draft: Pick<CommitDraft, "summary" | "description">): string {
  const description = draft.description.trim();
  return description ? `${draft.summary.trim()}\n\n${description}` : draft.summary.trim();
}

/** The paths that a write sends for entries: a renamed file names both, and a path is sent once. */
export function pathsOf(files: readonly { path: string; oldPath: string | null }[]): string[] {
  const paths = new Set<string>();
  for (const file of files) {
    paths.add(file.path);
    if (file.oldPath) paths.add(file.oldPath);
  }
  return [...paths];
}

/**
 * The writes of each open repository (design decision 6): whole files, chosen lines and the commit, with the commit message that is
 * being typed and what the commit box needs to know. It stands beside `withChanges` and is joined with it in `changesAndWrites`,
 * because `signalStore` takes at most 15 features and the store is at that limit.
 *
 * It reads no lists: whatever the outcome of a write that reached the queue (done, failed or refused), the backend's notice of the
 * app's own write makes the store read the lists and the open diff again.
 */
export function withWrites() {
  return signalStoreFeature(
    withState({
      /** The writes of each tab. */
      writes: {} as Record<string, WriteState>,
      /** The commit message of each tab, kept while the app runs and not saved. */
      drafts: {} as Record<string, CommitDraft>,
      commitStates: {} as Record<string, CommitState>,
    }),
    withMethods((store, service = inject(RepositoryService)) => {
      const noWrite: WriteState = { pending: [], message: null };
      /** The newest read of the commit state of each tab: an older answer is thrown away. */
      const newestCommitState = new Map<string, number>();
      let commitStateReads = 0;

      function patchWrites(id: string, change: (current: WriteState) => WriteState): void {
        patchState(store, { writes: put(store.writes(), id, change(store.writes()[id] ?? noWrite)) });
      }

      function begin(id: string, keys: string[]): void {
        patchWrites(id, (current) => ({ ...current, pending: [...current.pending, ...keys] }));
      }

      function end(id: string, keys: string[], message: WriteState["message"], keepMessage = false): void {
        patchWrites(id, (current) => {
          const pending = [...current.pending];
          for (const key of keys) {
            const at = pending.indexOf(key);
            if (at >= 0) pending.splice(at, 1);
          }
          return { pending, message: message ?? (keepMessage ? current.message : null) };
        });
      }


      /** Reads what the commit box needs. A message that git prepared fills an empty box once. */
      async function loadCommitState(id: string): Promise<void> {
        const mine = ++commitStateReads;
        newestCommitState.set(id, mine);
        try {
          const state = await service.commitState(id);
          if (newestCommitState.get(id) !== mine) return;
          patchState(store, { commitStates: put(store.commitStates(), id, state) });
          const draft = store.drafts()[id] ?? emptyDraft;
          const prepared = state.preparedMessage;
          if (prepared && prepared !== draft.prepared && !draft.summary && !draft.description) {
            patchState(store, { drafts: put(store.drafts(), id, { ...draft, ...splitMessage(prepared), prepared }) });
          }
        } catch (error) {
          console.error(error);
        }
      }

      return {
        /**
         * Stages, unstages or discards whole files of the working tree lists. The entries show that they work; when git refuses, its
         * message is kept for the group. The notice of the app's own write brings the lists up to date, whatever the outcome.
         * Answers whether the write succeeded.
         */
        async writeFiles(id: string, action: FileWriteAction, files: readonly WriteFile[], group: FileGroupId): Promise<boolean> {
          if (files.length === 0) return true;
          const keys = files.map(entryKey);
          begin(id, keys);
          let failure: string | null = null;
          try {
            await service.writeFiles(id, action, pathsOf(files));
          } catch (error) {
            console.error(error);
            failure = errorText(error);
          }
          end(id, keys, failure === null ? null : { group, text: failure, action });
          return failure === null;
        },

        /** Adds lines to `.gitignore` for these untracked files, which show that they work, as for any write of a file. */
        async ignoreFiles(id: string, entries: IgnoreEntry[], files: readonly WriteFile[]): Promise<boolean> {
          const keys = files.map(entryKey);
          begin(id, keys);
          let failure: string | null = null;
          try {
            await service.ignore(id, entries);
          } catch (error) {
            console.error(error);
            failure = errorText(error);
          }
          end(id, keys, failure === null ? null : { group: "unstaged", text: failure, action: "ignore" });
          return failure === null;
        },

        /** Stages, unstages or discards chosen lines. Answers git's or the app's message when it was refused, else null. */
        async writeLines(id: string, action: FileWriteAction, lines: LineWrite): Promise<string | null> {
          begin(id, ["lines"]);
          try {
            await service.writeLines(id, action, lines);
            end(id, ["lines"], null, true);
            return null;
          } catch (error) {
            console.error(error);
            end(id, ["lines"], null, true);
            return errorText(error);
          }
        },

        dismissWriteMessage(id: string): void {
          if (store.writes()[id]?.message) patchWrites(id, (current) => ({ ...current, message: null }));
        },

        setDraft(id: string, change: Partial<CommitDraft>): void {
          patchState(store, { drafts: put(store.drafts(), id, { ...(store.drafts()[id] ?? emptyDraft), ...change }) });
        },

        loadCommitState,

        /** The remote-tracking branches that contain HEAD, or null when git could not say (its message is kept in the commit box). */
        async readPushed(id: string): Promise<string[] | null> {
          try {
            return await service.pushedBranches(id);
          } catch (error) {
            console.error(error);
            patchWrites(id, (current) => ({ ...current, message: { group: "commit", text: errorText(error) } }));
            return null;
          }
        },

        /**
         * Commits, or amends. Answers the new commit's hash; on failure git's message is kept and so is the draft. The commit state is
         * read again by the refresh that follows a commit.
         */
        async commitNow(id: string, message: string, amend: boolean): Promise<string | null> {
          begin(id, ["commit"]);
          try {
            const hash = await service.commit(id, message, amend);
            end(id, ["commit"], null);
            patchState(store, { drafts: drop(store.drafts(), id) });
            return hash;
          } catch (error) {
            console.error(error);
            end(id, ["commit"], { group: "commit", text: errorText(error) });
            return null;
          }
        },

        /** Forgets what a closed tab had written. */
        forgetWrites(id: string): void {
          newestCommitState.delete(id);
          patchState(store, { writes: drop(store.writes(), id), drafts: drop(store.drafts(), id), commitStates: drop(store.commitStates(), id) });
        },
      };
    }),
  );
}
