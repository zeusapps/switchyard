import { inject } from "@angular/core";
import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import { Highlighter } from "../core/highlighter";
import { MarkdownPreviewService } from "../core/markdown-preview-service";
import { HighlightResult } from "../core/highlighting";
import { ChangeReadError, RepositoryService } from "../core/repository-service";
import { ChangeTarget, DiffFile, FileDiff } from "../core/repository-types";
import { FoldDirection, FoldOpen, numberLines, openFold, sidesOf } from "../layout/diff-view/diff-rows";
import type { MarkdownBlock, MarkdownPreview } from "../layout/diff-view/markdown-preview";
import { MAX_MARKDOWN_BYTES, MAX_MARKDOWN_LINES } from "../layout/diff-view/markdown-preview-limits";
import { MarkdownView } from "../core/api-client";
import { drop, put } from "./keyed";

/** The diff that a tab has open, as far as it was read. */
export interface OpenDiff {
  target: ChangeTarget;
  file: DiffFile;
  /** A file over the size limit is read only after the user asked for it. */
  force: boolean;
  status: "loading" | "ready" | "failed";
  diff: FileDiff | null;
  /** Filter used for this cached Git response. */
  diffIgnoreWhitespace: boolean | null;
  /** Git's message when the read failed. */
  error: string | null;
  wholeFile: boolean;
  /** The opened part of each fold, by the fold's first line. */
  folds: Record<number, FoldOpen>;
  /** The colors of the lines, once the highlighter has them. Null while it works, or when the file is plain text. */
  tokens: HighlightResult | null;
  /** The presentation selected for this tab's current file. */
  markdownView: MarkdownView;
  markdownPreview: MarkdownPreview | null;
  markdownChangeIndex: number;
  /** A file read as unchanged that has a change after a refresh. */
  nowChanged: boolean;
}

/**
 * The open file diff of each tab: what is read, the folds and whole-file switches, and the colors from the highlighter. The layout and
 * whitespace settings are preferences; the caller passes the whitespace setting with each read.
 */
export function withDiff() {
  return signalStoreFeature(
    // Whole file stays for the next files until it is switched back, as long as the app runs.
    withState({ diffs: {} as Record<string, OpenDiff>, showWholeFile: false }),
    withMethods((store, service = inject(RepositoryService), highlighter = inject(Highlighter), markdown = inject(MarkdownPreviewService)) => {
      const running = new Map<string, AbortController>();
      /** The newest read of each tab, so that a follow of the disk can wait for it. */
      const reads = new Map<string, Promise<void>>();
      /** The tabs whose open file follows the disk now, and whether one more read is wanted after it. */
      const following = new Map<string, boolean>();

      function stop(id: string): void {
        running.get(id)?.abort();
        running.delete(id);
        highlighter.cancel(id);
        const open = store.diffs()[id];
        if (open) markdown.cancel(`${id}|${open.file.path}`);
      }

      function patchDiff(id: string, change: Partial<OpenDiff>): void {
        const current = store.diffs()[id];
        if (current) patchState(store, { diffs: put(store.diffs(), id, { ...current, ...change }) });
      }

      /** Reads the open diff. `fetched` is an answer that is there already: what is shown stays until it replaces it. */
      function read(id: string, ignoreWhitespace: boolean, allowReuse = false, fetched?: FileDiff): Promise<void> {
        const done: Promise<void> = readNow(id, ignoreWhitespace, allowReuse, fetched).finally(() => {
          if (reads.get(id) === done) reads.delete(id);
        });
        reads.set(id, done);
        return done;
      }

      async function readNow(id: string, ignoreWhitespace: boolean, allowReuse: boolean, fetched: FileDiff | undefined): Promise<void> {
        const open = store.diffs()[id];
        if (!open) return;
        stop(id);
        const controller = new AbortController();
        running.set(id, controller);
        const { signal } = controller;
        if (!fetched) patchDiff(id, { status: "loading", error: null, tokens: null, nowChanged: false });
        try {
          const rendered = open.markdownView === "rendered" && isMarkdownPath(open.file.path) && !open.file.conflicted;
          const requestedFilter = rendered ? false : ignoreWhitespace;
          const cached = allowReuse && open.diff?.kind === "text" && open.diffIgnoreWhitespace === requestedFilter ? open.diff : null;
          const link = open.file.link;
          const openSpec = open.file.openSpec;
          const diff = fetched ?? cached ?? (openSpec !== undefined
            ? await service.openSpecContent(id, openSpec, { force: open.force }, signal)
            : link !== undefined
            ? await service.linkContent(id, link, open.file.path.slice(link.length + 1), { force: open.force }, signal)
            : open.file.unchanged
            ? await service.fileContent(id, open.target, open.file, { force: open.force }, signal)
            : await service.fileDiff(id, open.target, open.file, { ignoreWhitespace: requestedFilter, force: open.force }, signal));
          if (signal.aborted) return;
          // The colors of the lines before belong to them.
          patchDiff(id, { status: "ready", diff, error: null, diffIgnoreWhitespace: requestedFilter, ...(fetched ? { tokens: null } : {}) });
          if (!rendered && diff.kind === "text" && diff.lines.length > 0) void colorize(id, diff);
          if (rendered && diff.kind === "text" && !diff.conflicted && diff.lines.length > 0) {
            const previewKey = `${id}|${open.file.path}`;
            const sides = sidesOf(numberLines(diff.kinds, diff.lines));
            const oldHasLines = [...diff.kinds].some((kind) => kind !== "+" && kind !== "\\");
            const newHasLines = [...diff.kinds].some((kind) => kind !== "-" && kind !== "\\");
            const oldText = diff.status === "added" ? null : withFinalNewline(sides.oldText, diff.oldNoFinalNewline, oldHasLines);
            const newText = diff.status === "deleted" ? null : withFinalNewline(sides.newText, diff.newNoFinalNewline, newHasLines);
            const previous = open.markdownPreview?.changes[open.markdownChangeIndex] ?? null;
            const previousContents = open.markdownPreview ? contentForChanges(open.markdownPreview) : [];
            const previousContent = previous ? previousContents[open.markdownChangeIndex] ?? "" : "";
            let preview: MarkdownPreview;
            try {
              const reason = markdownBudgetReason(oldText, newText);
              preview = reason
                ? { root: [], changes: [], reason }
                : await markdown.render(previewKey, { oldText, newText, kinds: [...diff.kinds], lines: diff.lines });
            } catch (error) {
              preview = { root: [], changes: [], reason: error instanceof Error ? `Markdown preview could not start: ${error.message}` : "Markdown preview could not start." };
            }
            if (!signal.aborted && store.diffs()[id]?.file.path === open.file.path) {
              const index = previous ? nearestChange(preview, previous.newStart ?? previous.oldStart, previousContent, contentForChanges(preview)) : 0;
              patchDiff(id, { markdownPreview: preview, markdownChangeIndex: index, markdownView: preview.reason ? "source" : "rendered" });
              if (preview.reason) await read(id, ignoreWhitespace, true);
            }
          }
        } catch (error) {
          if (signal.aborted) return;
          console.error(error);
          patchDiff(id, { status: "failed", diff: null, error: error instanceof Error ? error.message : String(error) });
        } finally {
          if (running.get(id) === controller) running.delete(id);
        }
      }

      /**
       * Reads an open file of the OpenSpec folder once more. The same text leaves the view as it is, with its place and what is
       * selected in it; another text replaces it without the note of a read; a file that is gone shows why it cannot be read.
       */
      async function readDiskOnce(id: string, ignoreWhitespace: boolean): Promise<void> {
        // A read that runs may have been answered before the change.
        await reads.get(id);
        const open = store.diffs()[id];
        if (open?.file.openSpec === undefined || open.status === "loading") return;
        let answer: FileDiff | ChangeReadError;
        try {
          answer = await service.openSpecContent(id, open.file.openSpec, { force: open.force });
        } catch (error) {
          // Without an answer of the backend what is shown stays.
          if (!(error instanceof ChangeReadError)) {
            console.error(error);
            return;
          }
          answer = error;
        }
        const current = store.diffs()[id];
        // Another file was opened meanwhile, which is read for itself.
        if (current?.file !== open.file) return;
        // Another read of this file began meanwhile, which may show what it had: the disk is read again after it.
        if (running.has(id) || current.force !== open.force) {
          following.set(id, true);
          return;
        }
        if (answer instanceof ChangeReadError) {
          if (current.status === "failed" && current.error === answer.message) return;
          // A file that is gone is no fault of the app.
          if (answer.status !== 404) console.error(answer);
          stop(id);
          patchDiff(id, { status: "failed", diff: null, error: answer.message, tokens: null, markdownPreview: null });
          return;
        }
        if (current.status === "ready" && JSON.stringify(current.diff) === JSON.stringify(answer)) return;
        await read(id, ignoreWhitespace, false, answer);
      }

      const isRendered = (open: OpenDiff): boolean => open.markdownView === "rendered" && isMarkdownPath(open.file.path) && !open.file.conflicted;

      async function colorize(id: string, diff: FileDiff): Promise<void> {
        const sides = sidesOf(numberLines(diff.kinds, diff.lines));
        // An unchanged file has one version, which the view reads from the new side.
        const unchanged = diff.status === "unchanged";
        const tokens = await highlighter.highlight(id, { path: diff.path, oldText: unchanged ? "" : sides.oldText, newText: sides.newText });
        // A newer read of the same tab replaced the diff in the meantime: its own colors are on their way.
        if (tokens && store.diffs()[id]?.diff === diff) patchDiff(id, { tokens });
      }

      return {
        /** Opens a file's diff for a tab, replacing the one that was open. */
        async openDiff(id: string, target: ChangeTarget, file: DiffFile, ignoreWhitespace: boolean, markdownView: MarkdownView = "rendered"): Promise<void> {
          stop(id);
          patchState(store, {
            diffs: put(store.diffs(), id, { target, file, force: false, status: "loading", diff: null, diffIgnoreWhitespace: null, error: null, wholeFile: store.showWholeFile(), folds: {}, tokens: null, markdownView, markdownPreview: null, markdownChangeIndex: 0, nowChanged: false }),
          });
          await read(id, ignoreWhitespace);
        },

        /** Reads the open diff again, for example after the whitespace setting changed. */
        rereadDiff: read,

        /** The end of the read of a tab's diff that runs now, or undefined while none runs. */
        diffReading(id: string): Promise<void> | undefined {
          return reads.get(id);
        },

        /** For an open file that is read from the disk: reads it again, one read at a time. Nothing for another file. */
        async followDisk(id: string, ignoreWhitespace: boolean): Promise<void> {
          if (following.has(id)) {
            following.set(id, true);
            return;
          }
          try {
            do {
              following.set(id, false);
              await readDiskOnce(id, ignoreWhitespace);
            } while (following.get(id));
          } finally {
            following.delete(id);
          }
        },

        /** Reads a file that is over the size limit. */
        async showAnyway(id: string, ignoreWhitespace: boolean): Promise<void> {
          patchDiff(id, { force: true });
          await read(id, ignoreWhitespace);
        },

        /**
         * Colors the open diffs again, for example after the color theme changed. The rows and the scroll position stay: the new colors
         * replace the old ones when they arrive, and a request that is still running is replaced by this one.
         */
        recolorDiffs(): void {
          for (const [id, open] of Object.entries(store.diffs())) {
            const diff = open.diff;
            if (open.status !== "ready" || diff?.kind !== "text" || diff.lines.length === 0 || isRendered(open)) continue;
            void colorize(id, diff);
          }
        },

        /** A file that is open as unchanged has a change now. */
        markNowChanged(id: string): void {
          patchDiff(id, { nowChanged: true });
        },

        closeDiff(id: string): void {
          stop(id);
          patchState(store, { diffs: drop(store.diffs(), id) });
        },

        setWholeFile(id: string, wholeFile: boolean): void {
          patchState(store, { showWholeFile: wholeFile });
          patchDiff(id, { wholeFile });
        },

        async setOpenMarkdownView(id: string, markdownView: MarkdownView, ignoreWhitespace: boolean): Promise<void> {
          patchDiff(id, { markdownView });
          if (markdownView === "rendered") await read(id, ignoreWhitespace, true);
          else {
            const open = store.diffs()[id];
            if (open) markdown.cancel(`${id}|${open.file.path}`);
            await read(id, ignoreWhitespace, true);
          }
        },

        setMarkdownChangeIndex(id: string, markdownChangeIndex: number): void {
          const open = store.diffs()[id];
          const count = open?.markdownPreview?.changes.length ?? 0;
          if (open && count > 0) patchDiff(id, { markdownChangeIndex: Math.max(0, Math.min(markdownChangeIndex, count - 1)) });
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

function isMarkdownPath(path: string): boolean {
  return /\.(md|markdown)$/i.test(path);
}

function nearestChange(preview: MarkdownPreview, line: number | null, content: string, contents: readonly string[]): number {
  const changes = preview.changes;
  if (changes.length === 0) return 0;
  if (content) {
    const matches = contents.flatMap((candidate, index) => candidate === content ? [index] : []);
    if (matches.length > 0) {
      if (line === null || matches.length === 1) return matches[0];
      return matches.reduce((best, index) => {
        const distance = (candidate: number) => {
          const start = changes[candidate].newStart ?? changes[candidate].oldStart;
          return start === null ? Number.POSITIVE_INFINITY : Math.abs(start - line);
        };
        return distance(index) < distance(best) ? index : best;
      });
    }
  }
  if (line === null) return 0;
  let best = 0, distance = Number.POSITIVE_INFINITY;
  changes.forEach((change, index) => {
    const candidate = change.newStart ?? change.oldStart;
    const next = candidate === null ? Number.POSITIVE_INFINITY : Math.abs(candidate - line);
    if (next < distance) { best = index; distance = next; }
  });
  return best;
}

function withFinalNewline(text: string, noFinalNewline: boolean, hasLines: boolean): string {
  if (!hasLines || noFinalNewline) return text;
  return `${text}\n`;
}

function contentForChanges(preview: MarkdownPreview): string[] {
  const contents = preview.changes.map(() => [] as string[]);
  const indexById = new Map(preview.changes.map((change, index) => [change.id, index]));
  const walk = (blocks: readonly MarkdownBlock[]) => {
    for (const block of blocks) {
      const changeIndex = block.changeId === null ? undefined : indexById.get(block.changeId);
      if (changeIndex !== undefined && block.change) {
        const content = block.text ?? block.inlines.map((inline) => inline.text).join("");
        if (content) contents[changeIndex].push(content.trim());
      }
      walk(block.children);
    }
  };
  walk(preview.root);
  return contents.map((parts) => [...new Set(parts)].join("\n"));
}

function markdownBudgetReason(oldText: string | null, newText: string | null): string | null {
  const sides = [oldText, newText].filter((side): side is string => side !== null);
  const encoder = new TextEncoder();
  if (sides.some((side) => encoder.encode(side).byteLength > MAX_MARKDOWN_BYTES)) return "Markdown preview exceeds the 1 MiB per side limit.";
  if (sides.some((side) => side && side.split("\n").length - (side.endsWith("\n") ? 1 : 0) > MAX_MARKDOWN_LINES)) return "Markdown preview exceeds the 10,000 line per side limit.";
  return null;
}
