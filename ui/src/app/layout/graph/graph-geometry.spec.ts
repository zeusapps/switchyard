import { CORNER_RADIUS, LANE_COLORS, drawingOrder, MAX_COLUMN, ROW_HEIGHT, graphWidth, initials, laneColor, laneX, lineColor, lineDashed, lineFrom, lineTo, linePath, packLine } from "./graph-geometry";
import { DisplayLabel, visibleCount } from "./label-fit";

describe("graph geometry", () => {
  it("takes the first letters of the first and last word as initials", () => {
    expect(initials("Ada Example")).toBe("AE");
    expect(initials("ada")).toBe("A");
    expect(initials("Mary Jane van Dyke")).toBe("MD");
    expect(initials("  ")).toBe("?");
    expect(initials("Łukasz Żółć")).toBe("ŁŻ");
  });

  it("gives every color index a lane color, also a large or negative one", () => {
    expect(laneColor(0)).toBe(LANE_COLORS[0]);
    expect(laneColor(LANE_COLORS.length + 2)).toBe(LANE_COLORS[2]);
    expect(laneColor(-1)).toBe(LANE_COLORS[LANE_COLORS.length - 1]);
  });

  it("draws a straight line for a line that stays in its lane", () => {
    expect(linePath(packLine(1, 1, 0, false), 0)).toBe(`M${laneX(1)} ${ROW_HEIGHT / 2}V${ROW_HEIGHT * 1.5}`);
    expect(linePath(packLine(1, 1, 0, false), 0, true)).toBe(`M${laneX(1)} ${ROW_HEIGHT / 2}V${ROW_HEIGHT * 1.5}`);
  });

  it("draws a line that leaves a node along the node's row, then round a corner and down the target lane", () => {
    const r = CORNER_RADIUS;
    const y = ROW_HEIGHT / 2;
    expect(linePath(packLine(0, 2, 0, false), 0)).toBe(`M${laneX(0)} ${y}H${laneX(2) - r}A${r} ${r} 0 0 1 ${laneX(2)} ${y + r}V${y + ROW_HEIGHT}`);
    expect(linePath(packLine(2, 0, 0, false), 0)).toBe(`M${laneX(2)} ${y}H${laneX(0) + r}A${r} ${r} 0 0 0 ${laneX(0)} ${y + r}V${y + ROW_HEIGHT}`);
    // A line that goes right and ends in a node is still a leaving line, so that a merge looks the same wherever its second parent is.
    expect(linePath(packLine(0, 1, 0, false), 0, true)).toBe(linePath(packLine(0, 1, 0, false), 0, false));
  });

  it("draws a line that reaches a node down its lane, round a corner and along the node's row", () => {
    const r = CORNER_RADIUS;
    const y = ROW_HEIGHT / 2;
    expect(linePath(packLine(2, 0, 0, false), 0, true)).toBe(`M${laneX(2)} ${y}V${y + ROW_HEIGHT - r}A${r} ${r} 0 0 1 ${laneX(2) - r} ${y + ROW_HEIGHT}H${laneX(0)}`);
  });

  it("draws a line of the row above one row higher, so that both rows draw the same shape", () => {
    const above = linePath(packLine(1, 0, 0, false), -1, true);
    expect(above).toBe(`M${laneX(1)} ${-ROW_HEIGHT / 2}V${ROW_HEIGHT / 2 - CORNER_RADIUS}A${CORNER_RADIUS} ${CORNER_RADIUS} 0 0 1 ${laneX(1) - CORNER_RADIUS} ${ROW_HEIGHT / 2}H${laneX(0)}`);
  });

  it("never uses a corner larger than half a row or than the distance between the lanes", () => {
    expect(linePath(packLine(0, 1, 0, false), 0, false, 100)).toContain(`A${ROW_HEIGHT / 2} ${ROW_HEIGHT / 2} 0 0 1`);
    expect(linePath(packLine(0, 1, 0, false), 0, false, 5)).toContain("A5 5 0 0 1");
  });

  it("draws the lines that travel farthest first", () => {
    const near = packLine(0, 1, 1, false);
    const far = packLine(0, 3, 2, false);
    const straight = packLine(0, 0, 3, false);
    expect(drawingOrder([straight, near, far])).toEqual([far, near, straight]);
  });

  it("reads a packed line the way the backend packs it: columns, color and the dashed flag", () => {
    const line = packLine(5, 190, 7, true);
    expect([lineFrom(line), lineTo(line), lineColor(line), lineDashed(line)]).toEqual([5, 190, 7, true]);
    const last = packLine(MAX_COLUMN, MAX_COLUMN, 0, false);
    expect([lineFrom(last), lineTo(last), lineColor(last), lineDashed(last)]).toEqual([MAX_COLUMN, MAX_COLUMN, 0, false]);
    expect(line).toBeGreaterThan(0);
  });

  it("grows with the number of lanes", () => {
    expect(graphWidth(3)).toBeGreaterThan(graphWidth(0));
  });
});

describe("label fit", () => {
  const labels: DisplayLabel[] = ["main", "develop", "feature/a-long-branch-name", "v1.0"].map((name) => ({ kind: "local", name, isHead: false, upstream: null }));

  it("shows every label when they fit", () => {
    expect(visibleCount(labels, 2000)).toBe(4);
  });

  it("shows as many as fit beside the +N chip, and at least one", () => {
    const count = visibleCount(labels, 150);
    expect(count).toBeGreaterThanOrEqual(1);
    expect(count).toBeLessThan(4);
    expect(visibleCount(labels, 10)).toBe(1);
  });
});
