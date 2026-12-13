import { inject } from "@angular/core";
import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import { Highlighter } from "../core/highlighter";
import { HighlightResult } from "../core/highlighting";
import { RepositoryService } from "../core/repository-service";
import { ChangeTarget, DiffFile, FileDiff } from "../core/repository-types";
import { FoldDirection, FoldOpen, numberLines, openFold, sidesOf } from "../layout/diff-view/diff-rows";
import { drop, put } from "./keyed";

/** The diff that a tab has open, as far as it was read. */
export interface OpenDiff {
  target: ChangeTarget;
  file: DiffFile;
  /** A file over the size limit is read only after the user asked for it. */
  force: boolean;
  status: "loading" | "ready" | "failed";
  diff: FileDiff | null;
  /** Git's message when the read failed. */
  error: string | null;
  wholeFile: boolean;
  /** The opened part of each fold, by the fold's first line. */
  folds: Record<number, FoldOpen>;
  /** The colors of the lines, once the highlighter has them. Null while it works, or when the file is plain text. */
  tokens: HighlightResult | null;
}

/**
 * The open file diff of each tab: what is read, the folds and whole-file switches, and the colors from the highlighter. The layout and
 * whitespace settings are preferences; the caller passes the whitespace setting with each read.
 */
export function withDiff() {
  return signalStoreFeature(
    withState({ diffs: {} as Record<string, OpenDiff> }),
    withMethods((store, service = inject(RepositoryService), highlighter = inject(Highlighter)) => {
      const running = new Map<string, AbortController>();

      function stop(id: string): void {
        running.get(id)?.abort();
        running.delete(id);
        highlighter.cancel(id);
      }

      function patchDiff(id: string, change: Partial<OpenDiff>): void {
        const current = store.diffs()[id];
        if (current) patchState(store, { diffs: put(store.diffs(), id, { ...current, ...change }) });
      }

      async function read(id: string, ignoreWhitespace: boolean): Promise<void> {
        const open = store.diffs()[id];
        if (!open) return;
        stop(id);
        const controller = new AbortController();
        running.set(id, controller);
        const { signal } = controller;
        patchDiff(id, { status: "loading", error: null, tokens: null });
        try {
          const diff = await service.fileDiff(id, open.target, open.file, { ignoreWhitespace, force: open.force }, signal);
          if (signal.aborted) return;
          patchDiff(id, { status: "ready", diff, error: null });
          if (diff.kind === "text" && diff.lines.length > 0) void colorize(id, diff, signal);
        } catch (error) {
          if (signal.aborted) return;
          console.error(error);
          patchDiff(id, { status: "failed", diff: null, error: error instanceof Error ? error.message : String(error) });
        } finally {
          if (running.get(id) === controller) running.delete(id);
        }
      }

      async function colorize(id: string, diff: FileDiff, signal: AbortSignal): Promise<void> {
        const { oldText, newText } = sidesOf(numberLines(diff.kinds, diff.lines));
        const tokens = await highlighter.highlight(id, { path: diff.path, oldText, newText });
        if (tokens && !signal.aborted) patchDiff(id, { tokens });
      }

      return {
        /** Opens a file's diff for a tab, replacing the one that was open. */
        async openDiff(id: string, target: ChangeTarget, file: DiffFile, ignoreWhitespace: boolean): Promise<void> {
          patchState(store, {
            diffs: put(store.diffs(), id, { target, file, force: false, status: "loading", diff: null, error: null, wholeFile: false, folds: {}, tokens: null }),
          });
          await read(id, ignoreWhitespace);
        },

        /** Reads the open diff again, for example after the whitespace setting changed. */
        rereadDiff: read,

        /** Reads a file that is over the size limit. */
        async showAnyway(id: string, ignoreWhitespace: boolean): Promise<void> {
          patchDiff(id, { force: true });
          await read(id, ignoreWhitespace);
        },

        closeDiff(id: string): void {
          stop(id);
          patchState(store, { diffs: drop(store.diffs(), id) });
        },

        setWholeFile(id: string, wholeFile: boolean): void {
          patchDiff(id, { wholeFile });
        },

        /** Opens more of a fold: 20 lines above or below its row, or all of it. */
        expandFold(id: string, foldId: number, direction: FoldDirection, length?: number): void {
          const open = store.diffs()[id];
          if (open) patchDiff(id, { folds: { ...open.folds, [foldId]: openFold(open.folds[foldId], direction, undefined, length) } });
        },
      };
    }),
  );
}
