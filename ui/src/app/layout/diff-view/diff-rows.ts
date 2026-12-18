/**
 * Pure functions that turn the lines of a file's diff into the rows that the diff view draws (design decision 6): numbered lines,
 * unified and side-by-side rows, and folds. The lines hold the whole file, so every line of both versions is there once.
 */

export type LineKind = "context" | "removed" | "added";

export interface DiffLine {
  kind: LineKind;
  text: string;
  /** The line's number in the old version, or null for an added line. */
  oldNumber: number | null;
  /** The line's number in the new version, or null for a removed line. */
  newNumber: number | null;
}

/** Lines of unchanged text kept around each change. */
export const CONTEXT_LINES = 3;
/** The lines that one click on "show more" opens. */
export const FOLD_STEP = 20;

/** Numbers the lines. `kinds` has one character per line: a space, `-` or `+`. */
export function numberLines(kinds: string, texts: readonly string[]): DiffLine[] {
  const lines: DiffLine[] = new Array(texts.length);
  let oldNumber = 1;
  let newNumber = 1;
  for (let index = 0; index < texts.length; index++) {
    const mark = kinds.charAt(index);
    if (mark === "-") lines[index] = { kind: "removed", text: texts[index], oldNumber: oldNumber++, newNumber: null };
    else if (mark === "+") lines[index] = { kind: "added", text: texts[index], oldNumber: null, newNumber: newNumber++ };
    else lines[index] = { kind: "context", text: texts[index], oldNumber: oldNumber++, newNumber: newNumber++ };
  }
  return lines;
}

/** The text of both versions, for the highlighter. A side with no lines is an empty text. */
export function sidesOf(lines: readonly DiffLine[]): { oldText: string; newText: string } {
  const oldLines: string[] = [];
  const newLines: string[] = [];
  for (const line of lines) {
    if (line.kind !== "added") oldLines.push(line.text);
    if (line.kind !== "removed") newLines.push(line.text);
  }
  return { oldText: oldLines.join("\n"), newText: newLines.join("\n") };
}

/** How much of a fold the user opened: lines at its start (above the fold row), lines at its end (below it), or all. */
export interface FoldOpen {
  above: number;
  below: number;
  all: boolean;
}

export type FoldDirection = "above" | "below" | "all";

/** The state after one click on show more above, below, or all. */
export function openFold(current: FoldOpen | undefined, direction: FoldDirection, step = FOLD_STEP, length = Number.MAX_SAFE_INTEGER): FoldOpen {
  const open = current ?? { above: 0, below: 0, all: false };
  if (direction === "all") return { ...open, all: true };
  if (direction === "above") return { ...open, above: open.above + Math.min(step, Math.max(0, length - open.above - open.below)) };
  return { ...open, below: open.below + Math.min(step, Math.max(0, length - open.above - open.below)) };
}

/** A run of unchanged lines that is hidden, as indexes into the lines: `start` included, `end` excluded. */
export interface Fold {
  start: number;
  end: number;
}

/** The runs of unchanged lines farther than `context` lines from a change. A file with no change at all is one fold. */
export function planFolds(lines: readonly DiffLine[], context = CONTEXT_LINES): Fold[] {
  const folds: Fold[] = [];
  let index = 0;
  while (index < lines.length) {
    if (lines[index].kind !== "context") {
      index++;
      continue;
    }
    const runStart = index;
    while (index < lines.length && lines[index].kind === "context") index++;
    const start = runStart > 0 ? runStart + context : runStart;
    const end = index < lines.length ? index - context : index;
    if (end > start) folds.push({ start, end });
  }
  return folds;
}

/** What is left of a fold row after the user opened some of it. */
export interface FoldRow {
  type: "fold";
  /** The fold's first line, which stays the same while the user opens more. */
  id: number;
  /** The lines that stay hidden, as indexes into the lines. */
  start: number;
  end: number;
  hidden: number;
  /** Whether a change follows the hidden lines, so that more of them can be shown above it. False for the run at the start of the file. */
  canAbove: boolean;
  /** Whether a change precedes the hidden lines, so that more of them can be shown below it. False for the run at the end of the file. */
  canBelow: boolean;
}

export interface LineRow {
  type: "line";
  /** The index into the lines. */
  index: number;
  line: DiffLine;
}

export type UnifiedRow = LineRow | FoldRow;

export interface RowOptions {
  /** Every line is shown, and no fold row. */
  wholeFile: boolean;
  /** The opened part of each fold, by its first line. */
  folds: Readonly<Record<number, FoldOpen | undefined>>;
  context?: number;
}

/** The rows of the unified layout: one row for each shown line, and one for each fold that still hides lines. */
export function unifiedRows(lines: readonly DiffLine[], options: RowOptions): UnifiedRow[] {
  const rows: UnifiedRow[] = [];
  const folds = options.wholeFile ? [] : planFolds(lines, options.context);
  let next = 0;
  const showLines = (from: number, to: number) => {
    for (let index = from; index < to; index++) rows.push({ type: "line", index, line: lines[index] });
  };
  for (const fold of folds) {
    showLines(next, fold.start);
    const open = options.folds[fold.start];
    const length = fold.end - fold.start;
    if (open?.all || (open && open.above + open.below >= length)) {
      showLines(fold.start, fold.end);
    } else {
      // "Below" opens from the upper edge of the hidden range; "above" opens from its lower edge.
      const below = Math.min(open?.below ?? 0, length);
      const above = Math.min(open?.above ?? 0, length - below);
      showLines(fold.start, fold.start + below);
      rows.push({ type: "fold", id: fold.start, start: fold.start + below, end: fold.end - above, hidden: length - above - below, canAbove: fold.end < lines.length, canBelow: fold.start > 0 });
      showLines(fold.end - above, fold.end);
    }
    next = fold.end;
  }
  showLines(next, lines.length);
  return rows;
}

/** One side of a side-by-side row. */
export interface Cell {
  kind: LineKind;
  index: number;
  text: string;
  number: number;
}

export interface PairRow {
  type: "pair";
  /** Null where this side has no line opposite the other. */
  left: Cell | null;
  right: Cell | null;
}

export type SideBySideRow = PairRow | FoldRow;

/**
 * The rows of the side-by-side layout. An unchanged line faces itself. Inside a run of changed lines the n-th removed line faces
 * the n-th added line, and the longer side faces empty cells.
 */
export function sideBySideRows(lines: readonly DiffLine[], options: RowOptions): SideBySideRow[] {
  const rows: SideBySideRow[] = [];
  let removed: LineRow[] = [];
  let added: LineRow[] = [];
  const flush = () => {
    const count = Math.max(removed.length, added.length);
    for (let at = 0; at < count; at++) {
      rows.push({ type: "pair", left: removed[at] ? cellOf(removed[at], true) : null, right: added[at] ? cellOf(added[at], false) : null });
    }
    removed = [];
    added = [];
  };
  for (const row of unifiedRows(lines, options)) {
    if (row.type === "line" && row.line.kind === "removed") {
      removed.push(row);
    } else if (row.type === "line" && row.line.kind === "added") {
      added.push(row);
    } else {
      flush();
      rows.push(row.type === "fold" ? row : { type: "pair", left: cellOf(row, true), right: cellOf(row, false) });
    }
  }
  flush();
  return rows;
}

function cellOf(row: LineRow, left: boolean): Cell {
  return { kind: row.line.kind, index: row.index, text: row.line.text, number: (left ? row.line.oldNumber : row.line.newNumber) ?? 0 };
}

/** A hunk of the working tree diff: the changed lines that git's context of three lines would put in one hunk. */
export interface Hunk {
  /** The index of the first line the hunk shows: its first changed line and the context before it. */
  start: number;
  /** The indexes of its changed lines. */
  changed: number[];
  /** The line numbers of the hunk as git writes them. */
  header: string;
}

/** The row that offers a hunk's actions, before its first line. */
export interface HunkRow {
  type: "hunk";
  id: number;
  hunk: Hunk;
}

/** Changed lines that are at most two contexts apart share a hunk, as in `git diff -U3` and in the patch that the server builds. */
export function hunksOf(lines: readonly DiffLine[], context = CONTEXT_LINES): Hunk[] {
  const changed: number[] = [];
  lines.forEach((line, index) => {
    if (line.kind !== "context") changed.push(index);
  });
  const hunks: Hunk[] = [];
  let at = 0;
  // The numbers of lines before a hunk are counted on from where the last hunk's count stopped, so the work stays linear.
  let counted = 0;
  let oldBefore = 0;
  let newBefore = 0;
  while (at < changed.length) {
    let last = at;
    while (last + 1 < changed.length && changed[last + 1] - changed[last] - 1 <= 2 * context) last++;
    const first = changed[at];
    const start = Math.max(0, first - context);
    const end = Math.min(lines.length - 1, changed[last] + context);
    for (; counted < start; counted++) {
      if (lines[counted].kind !== "added") oldBefore++;
      if (lines[counted].kind !== "removed") newBefore++;
    }
    let oldCount = 0;
    let newCount = 0;
    for (let index = start; index <= end; index++) {
      if (lines[index].kind !== "added") oldCount++;
      if (lines[index].kind !== "removed") newCount++;
    }
    const oldStart = oldCount === 0 ? oldBefore : oldBefore + 1;
    const newStart = newCount === 0 ? newBefore : newBefore + 1;
    hunks.push({ start, changed: changed.slice(at, last + 1), header: `@@ -${oldStart},${oldCount} +${newStart},${newCount} @@` });
    at = last + 1;
  }
  return hunks;
}

/** Puts each hunk's row before the first row that shows its first line. `indexesOf` names the lines that a row shows. */
export function withHunkRows<T extends { type: string }>(rows: readonly T[], hunks: readonly Hunk[], indexesOf: (row: T) => number[]): (T | HunkRow)[] {
  const starts = new Map(hunks.map((hunk) => [hunk.start, hunk]));
  const result: (T | HunkRow)[] = [];
  for (const row of rows) {
    for (const index of indexesOf(row)) {
      const hunk = starts.get(index);
      if (hunk) {
        starts.delete(index);
        result.push({ type: "hunk", id: hunk.changed[0], hunk });
      }
    }
    result.push(row);
  }
  return result;
}
