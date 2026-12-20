/** A drag starts once the pointer has moved this far with the main button held, so a click, a double-click and a right-click are unchanged. */
export const DRAG_THRESHOLD_PX = 4;
/** How near to the top or bottom edge of a list the pointer scrolls it. */
export const EDGE_PX = 32;
/** The most a list scrolls in one frame. */
export const MAX_SCROLL_PX = 18;

export function movedFarEnough(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX;
}

/**
 * How far a list scrolls in one frame for a pointer at `y` over a list from `top` to `bottom`: negative near the top edge, positive near the
 * bottom edge, faster the closer to it (and beyond it), and zero elsewhere.
 */
export function edgeScroll(y: number, top: number, bottom: number): number {
  const edge = Math.min(EDGE_PX, (bottom - top) / 3);
  if (y < top + edge) return -Math.min(MAX_SCROLL_PX, Math.ceil(((top + edge - y) / edge) * MAX_SCROLL_PX));
  if (y > bottom - edge) return Math.min(MAX_SCROLL_PX, Math.ceil(((y - (bottom - edge)) / edge) * MAX_SCROLL_PX));
  return 0;
}
