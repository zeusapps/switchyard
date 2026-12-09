import { LANE_COLORS, ROW_HEIGHT, graphWidth, initials, laneColor, laneX, linePath } from "./graph-geometry";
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
    expect(linePath({ from: 1, to: 1, color: 0, dashed: false }, 0)).toBe(`M${laneX(1)} ${ROW_HEIGHT / 2}V${ROW_HEIGHT * 1.5}`);
    expect(linePath({ from: 0, to: 2, color: 0, dashed: false }, -1)).toBe(
      `M${laneX(0)} ${-ROW_HEIGHT / 2}C${laneX(0)} 0 ${laneX(2)} 0 ${laneX(2)} ${ROW_HEIGHT / 2}`,
    );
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
