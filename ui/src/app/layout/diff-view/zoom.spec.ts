import { FITTED, centerAt, fitScale, moved, nextScale, otherFile, overflows, placed, sizeAt, smallestScale, widthScale, zoomAt } from "./zoom";

const screenshot = { width: 2000, height: 1000 };
const icon = { width: 32, height: 32 };
const frame = { width: 400, height: 300 };

describe("the zoom of a picture", () => {
  it("fits a picture into its room, never above its actual size", () => {
    expect(fitScale(screenshot, frame, 1)).toBeCloseTo(0.2);
    expect(fitScale(icon, frame, 1)).toBe(1);
    // Two pixels of the screen for one of CSS: the same room holds twice as many of the picture's pixels.
    expect(fitScale(screenshot, frame, 2)).toBeCloseTo(0.4);
    expect(sizeAt(screenshot, 1, 2)).toEqual({ width: 1000, height: 500 });
  });

  it("steps over the steps and the fit between them, and stops at both ends", () => {
    expect(nextScale(0.2, 0.2, 1)).toBe(0.25);
    expect(nextScale(0.25, 0.2, -1)).toBe(0.2);
    expect(nextScale(0.2, 0.2, -1)).toBeUndefined();
    expect(nextScale(0.33, 0.4, 1)).toBe(0.4);
    expect(nextScale(0.5, 0.4, -1)).toBe(0.4);
    expect(nextScale(6, 0.2, 1)).toBe(8);
    expect(nextScale(8, 0.2, 1)).toBeUndefined();
    // The smallest is the fit or 25%, whichever is smaller.
    expect(smallestScale(1)).toBe(0.25);
    expect(nextScale(1, 1, -1)).toBe(0.67);
    expect(nextScale(0.25, 1, -1)).toBeUndefined();
    // A fit that reads as a step is that step.
    expect(nextScale(0.2501, 0.2501, 1)).toBe(0.33);
    expect(FITTED.way).toBe("fit");
  });

  it("fits a picture to the width, never above its actual size", () => {
    expect(widthScale(screenshot, 400, 1)).toBeCloseTo(0.2);
    expect(widthScale(screenshot, 400, 2)).toBeCloseTo(0.4);
    expect(widthScale({ width: 100, height: 4000 }, 400, 1)).toBe(1);
  });

  it("gives another file the way and the share across, from its top", () => {
    const next = otherFile({ way: 1.5, center: { x: 0.2, y: 0.9 } });
    expect(next).toEqual({ way: 1.5, center: { x: 0.2, y: null } });
    expect(placed(frame, screenshot, centerAt(frame, screenshot, next.center))).toMatchObject({ left: -200, top: 0 });
    // A picture that fits down is in the middle.
    expect(placed(frame, icon, centerAt(frame, icon, { x: 0.5, y: null }))).toMatchObject({ left: 184, top: 134 });
  });

  it("keeps a picture inside its frame where it fits, and never short of its edges where it does not", () => {
    expect(placed(frame, icon, { x: 0.5, y: 0.5 })).toEqual({ left: 184, top: 134, width: 32, height: 32 });
    expect(placed(frame, icon, { x: 20, y: -20 })).toEqual({ left: 0, top: 268, width: 32, height: 32 });
    expect(placed(frame, screenshot, { x: 0.5, y: 0.5 })).toMatchObject({ left: -800, top: -350 });
    expect(placed(frame, screenshot, { x: 0, y: 1 })).toMatchObject({ left: 0, top: -700 });
    expect(overflows(frame, screenshot)).toBe(true);
    expect(overflows(frame, icon)).toBe(false);
    expect(overflows(frame, { width: 401, height: 10 })).toBe(true);
  });

  it("keeps the point of the picture that is under the pointer", () => {
    const from = { left: 0, top: 50, width: 400, height: 200 };
    const center = zoomAt(frame, from, { x: 100, y: 100 }, screenshot);
    const now = placed(frame, screenshot, center);
    // The point was a quarter across and a quarter down.
    expect([now.left + 0.25 * now.width, now.top + 0.25 * now.height]).toEqual([100, 100]);
    // At an edge the picture stays inside its own edges.
    expect(placed(frame, screenshot, zoomAt(frame, from, { x: 0, y: 50 }, screenshot))).toMatchObject({ left: 0, top: 0 });
  });

  it("keeps that point also while the picture fits, off the middle of the frame", () => {
    const from = { left: 150, top: 100, width: 100, height: 100 };
    const larger = { width: 200, height: 200 };
    const now = placed(frame, larger, zoomAt(frame, from, { x: 175, y: 180 }, larger));
    expect([now.left + 0.25 * now.width, now.top + 0.8 * now.height]).toEqual([175, 180]);
  });

  it("moves a picture up to its edges, and leaves a direction in which it fits", () => {
    const start = { x: 0.5, y: 0.5 };
    expect(placed(frame, screenshot, moved(frame, screenshot, start, -100, 40))).toMatchObject({ left: -900, top: -310 });
    expect(placed(frame, screenshot, moved(frame, screenshot, start, -5000, -5000))).toMatchObject({ left: -1600, top: -700 });
    expect(moved(frame, { width: 2000, height: 100 }, start, 0, 40)).toEqual(start);
    // Pictures of two sizes show the same share.
    const center = moved(frame, screenshot, start, -5000, 0);
    const other = placed(frame, { width: 1000, height: 500 }, center);
    expect((frame.width / 2 - other.left) / other.width).toBeCloseTo(0.8, 1);
  });
});
