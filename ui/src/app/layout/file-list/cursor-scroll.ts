import { CdkVirtualScrollViewport } from "@angular/cdk/scrolling";

/**
 * The scroll rules of a virtual list with rows of one height and a cursor. `cover` is the height of what lies over the top of the list,
 * such as a pinned header: a row below it does not count as seen.
 */

/** Scrolls as little as it takes to show the whole row. */
export function revealRow(viewport: CdkVirtualScrollViewport | undefined, at: number, rowHeight: number, cover = 0): void {
  if (!viewport) return;
  const top = at * rowHeight;
  const offset = viewport.measureScrollOffset();
  const size = viewport.getViewportSize();
  if (top < offset + cover) viewport.scrollToOffset(Math.max(0, top - cover));
  else if (top + rowHeight > offset + size) viewport.scrollToOffset(top + rowHeight - size);
}

/** Whether a row is whole in a view of this height, below what covers the top. A scaled screen can leave a part of a pixel over. */
function rowInView(viewport: CdkVirtualScrollViewport, at: number, rowHeight: number, height: number, cover: number): boolean {
  if (at < 0) return false;
  const top = at * rowHeight - viewport.measureScrollOffset();
  return top > cover - 1 && top + rowHeight < height + 1;
}

/**
 * Measures the list again when its size changes and keeps the cursor's row in view. The library measures the height of a list at start
 * and when the window resizes; the commit message box and the details of a commit change it without one. Answers with the way to stop.
 */
export function followListSize(
  viewport: CdkVirtualScrollViewport,
  list: { rowHeight: number; cursor: () => number; cover?: () => number; hasKeys: () => boolean; measured?: () => void },
): () => void {
  const element = viewport.elementRef.nativeElement;
  // The height of before is kept here and not asked of the library, which may have measured a window resize already.
  let height = 0;
  const observer = new ResizeObserver(() => {
    const at = list.cursor();
    const cover = list.cover?.() ?? 0;
    // Only a row that was in view comes back: the user can have scrolled away from it.
    const inView = rowInView(viewport, at, list.rowHeight, height, cover);
    height = element.clientHeight;
    viewport.checkViewportSize();
    if (list.hasKeys() && inView) revealRow(viewport, at, list.rowHeight, cover);
    list.measured?.();
  });
  observer.observe(element);
  return () => observer.disconnect();
}
