import { CdkVirtualScrollViewport } from "@angular/cdk/scrolling";

/** The keys that move the cursor of a virtual list with rows of one height, and when such a list has the keyboard. */

/** How long an arrow waits for the next one before the file it reached is shown, so that a held arrow does not read every file. */
export const SHOW_PAUSE = 100;

/** The rows that a cursor moves over. `holds` says whether it can stand on the row: not on a header or a note. */
export interface CursorRows {
  count: number;
  holds: (at: number) => boolean;
}

/** The nearest row from `from` in a direction that can hold the cursor, or -1. */
export function rowFrom(rows: CursorRows, from: number, step: 1 | -1): number {
  for (let at = from; at >= 0 && at < rows.count; at += step) if (rows.holds(at)) return at;
  return -1;
}

const CURSOR_KEYS: ReadonlySet<string> = new Set(["ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"]);

export function isCursorKey(key: string): boolean {
  return CURSOR_KEYS.has(key);
}

/**
 * The row that a key takes the cursor to from the row `at`: null for another key, -1 when no row further that way can hold it.
 */
export function rowForKey(key: string, rows: CursorRows, at: number, viewport: CdkVirtualScrollViewport | undefined, rowHeight: number): number | null {
  if (!isCursorKey(key)) return null;
  if (key === "Home") return rowFrom(rows, 0, 1);
  if (key === "End") return rowFrom(rows, rows.count - 1, -1);
  const step = key === "ArrowDown" || key === "PageDown" ? 1 : -1;
  if (key === "ArrowDown" || key === "ArrowUp") return rowFrom(rows, at + step, step);
  // One row of the page before stays in view.
  const page = Math.max(1, Math.floor((viewport?.getViewportSize() ?? 0) / rowHeight) - 1);
  const to = Math.max(0, Math.min(rows.count - 1, at + step * page));
  const next = rowFrom(rows, to, step);
  // Past the last row that can hold it, the cursor goes to that one.
  return next >= 0 ? next : rowFrom(rows, to, step === 1 ? -1 : 1);
}

/**
 * Whether a list that takes the focus has the keyboard: only with the focus ring, not after a click. At a key on the list it has
 * the keyboard in any case.
 */
export function focusShowsRing(viewport: CdkVirtualScrollViewport | undefined): boolean {
  return viewport?.elementRef.nativeElement.matches(":focus-visible") ?? false;
}
