import { DRAG_THRESHOLD_PX, MAX_SCROLL_PX, edgeScroll, movedFarEnough } from "./drag-geometry";

describe("drag geometry", () => {
  it("starts a drag only after the pointer has moved 4 px in any direction", () => {
    expect(DRAG_THRESHOLD_PX).toBe(4);
    expect(movedFarEnough(3, 0)).toBe(false);
    expect(movedFarEnough(0, -3.9)).toBe(false);
    expect(movedFarEnough(0, 4)).toBe(true);
    expect(movedFarEnough(3, 3)).toBe(true);
  });

  it("scrolls up near the top edge and down near the bottom edge, faster nearer to it, and not in the middle", () => {
    expect(edgeScroll(300, 100, 500)).toBe(0);
    expect(edgeScroll(100 + 32, 100, 500)).toBe(0);
    const slow = edgeScroll(100 + 24, 100, 500);
    const fast = edgeScroll(100 + 4, 100, 500);
    expect(slow).toBeLessThan(0);
    expect(fast).toBeLessThan(slow);
    expect(edgeScroll(500 - 4, 100, 500)).toBeGreaterThan(edgeScroll(500 - 24, 100, 500));
    expect(edgeScroll(500 - 24, 100, 500)).toBeGreaterThan(0);
  });

  it("is capped, also for a pointer beyond the edge, and uses a third of a short list as its edge", () => {
    expect(edgeScroll(-500, 100, 500)).toBe(-MAX_SCROLL_PX);
    expect(edgeScroll(900, 100, 500)).toBe(MAX_SCROLL_PX);
    expect(edgeScroll(130, 100, 160)).toBe(0);
  });
});
