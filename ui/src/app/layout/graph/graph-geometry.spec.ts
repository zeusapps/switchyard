import { LANE_COLORS, MAX_COLUMN, ROW_HEIGHT, graphWidth, initials, laneColor, laneX, lineColor, lineDashed, lineFrom, lineTo, linePath, packLine } from "./graph-geometry";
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

  it("draws a straight line for the same lane and a symmetric curve between two lanes", () => {
    expect(linePath(packLine(1, 1, 0, false), 0)).toBe(`M${laneX(1)} ${ROW_HEIGHT / 2}V${ROW_HEIGHT * 1.5}`);
    expect(linePath(packLine(0, 2, 0, false), -1)).toBe(
      `M${laneX(0)} ${-ROW_HEIGHT / 2}C${laneX(0)} 0 ${laneX(2)} 0 ${laneX(2)} ${ROW_HEIGHT / 2}`,
    );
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
