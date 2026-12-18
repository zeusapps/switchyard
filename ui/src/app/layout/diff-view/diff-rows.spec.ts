import { DiffLine, numberLines, openFold, planFolds, sideBySideRows, sidesOf, unifiedRows } from "./diff-rows";

/** Lines from a picture: `.` is an unchanged line, `-` a removed one and `+` an added one. Texts are `<kind><position>`. */
function lines(kinds: string): DiffLine[] {
  return numberLines(kinds.replaceAll(".", " "), [...kinds].map((kind, index) => `${kind}${index}`));
}

const closed = { wholeFile: false, folds: {} };

describe("numberLines", () => {
  it("numbers the old and the new version separately", () => {
    const result = lines("..-+.");

    expect(result.map((line) => [line.oldNumber, line.newNumber])).toEqual([
      [1, 1],
      [2, 2],
      [3, null],
      [null, 3],
      [4, 4],
    ]);
    expect(result.map((line) => line.kind)).toEqual(["context", "context", "removed", "added", "context"]);
  });
});

describe("sidesOf", () => {
  it("rebuilds both versions of the file", () => {
    expect(sidesOf(numberLines(" -+ ", ["a", "b", "c", "d"]))).toEqual({ oldText: "a\nb\nd", newText: "a\nc\nd" });
  });
});

describe("planFolds", () => {
  it("hides the unchanged lines farther than three from a change", () => {
    const all = lines(".".repeat(10) + "+" + ".".repeat(10));

    // Lines 0 to 6 and 14 to 20 are 4 or more away from the change at 10.
    expect(planFolds(all)).toEqual([
      { start: 0, end: 7 },
      { start: 14, end: 21 },
    ]);
  });

  it("folds the gap between two changes but keeps three lines on each side", () => {
    const all = lines("-" + ".".repeat(40) + "+");

    expect(planFolds(all)).toEqual([{ start: 4, end: 38 }]);
  });

  it("makes no fold between changes that are close, and none around adjacent changes", () => {
    expect(planFolds(lines("-.....+"))).toEqual([]);
    expect(planFolds(lines("-+-+"))).toEqual([]);
  });

  it("folds from the start and to the end of the file", () => {
    expect(planFolds(lines("....+"))).toEqual([{ start: 0, end: 1 }]);
    expect(planFolds(lines("+...."))).toEqual([{ start: 4, end: 5 }]);
  });

  it("folds the whole file when nothing changed", () => {
    expect(planFolds(lines("....."))).toEqual([{ start: 0, end: 5 }]);
  });
});

describe("unifiedRows", () => {
  const gap = lines("-" + ".".repeat(40) + "+");

  it("shows a fold row with the number of hidden lines between two changes", () => {
    const rows = unifiedRows(gap, closed);
    const fold = rows.find((row) => row.type === "fold");

    expect(fold).toMatchObject({ id: 4, hidden: 34, start: 4, end: 38 });
    // The two changes and six lines around them, and the fold row.
    expect(rows).toHaveLength(2 + 6 + 1);
  });

  it("opens the last 20 preceding lines above and first 20 following lines below", () => {
    const above = unifiedRows(gap, { ...closed, folds: { 4: openFold(undefined, "above") } });
    const both = unifiedRows(gap, { ...closed, folds: { 4: openFold(openFold(undefined, "above"), "below") } });
    const all = unifiedRows(gap, { ...closed, folds: { 4: openFold(undefined, "all") } });

    expect(above.find((row) => row.type === "fold")).toMatchObject({ start: 4, end: 18, hidden: 14 });
    expect(above.filter((row) => row.type === "line").some((row) => row.type === "line" && row.index === 37)).toBe(true);
    expect(above.filter((row) => row.type === "line").some((row) => row.type === "line" && row.index === 17)).toBe(false);
    expect(openFold(undefined, "below", 20, 7)).toEqual({ above: 0, below: 7, all: false });
    expect(above.filter((row) => row.type === "line")).toHaveLength(2 + 6 + 20);
    // 20 above and 20 below leave nothing of the 34 hidden lines, so no fold row.
    expect(both.some((row) => row.type === "fold")).toBe(false);
    expect(both).toHaveLength(gap.length);
    expect(all).toHaveLength(gap.length);
  });

  it("clamps repeated and mixed fold clicks to the remaining hidden gap", () => {
    const first = openFold(undefined, "above", 20, 34);
    expect(first).toEqual({ above: 20, below: 0, all: false });
    expect(openFold(first, "above", 20, 34)).toEqual({ above: 34, below: 0, all: false });
    expect(openFold(first, "below", 20, 34)).toEqual({ above: 20, below: 14, all: false });
    expect(openFold(undefined, "below", 20, 7)).toEqual({ above: 0, below: 7, all: false });
  });

  it("shows every line and no fold for the whole file", () => {
    const rows = unifiedRows(gap, { wholeFile: true, folds: {} });

    expect(rows).toHaveLength(gap.length);
    expect(rows.every((row) => row.type === "line")).toBe(true);
  });

  it("puts no fold between adjacent changes", () => {
    expect(unifiedRows(lines("...-+-+..."), { wholeFile: false, folds: {} }).some((row) => row.type === "fold")).toBe(false);
  });

  it("starts with a fold when the first change is far from the start, and ends with one in the same way", () => {
    const rows = unifiedRows(lines(".".repeat(8) + "+" + ".".repeat(8)), closed);

    expect(rows[0]).toMatchObject({ type: "fold", hidden: 5 });
    expect(rows[rows.length - 1]).toMatchObject({ type: "fold", hidden: 5 });
  });
});

describe("which directions a fold offers", () => {
  const folds = (rows: ReturnType<typeof unifiedRows>) => rows.filter((row) => row.type === "fold");

  it("offers only above before the first change and only below after the last one", () => {
    const [first, last] = folds(unifiedRows(lines(".".repeat(8) + "+" + ".".repeat(8)), closed));

    expect(first).toMatchObject({ canAbove: true, canBelow: false });
    expect(last).toMatchObject({ canAbove: false, canBelow: true });
  });

  it("offers both directions between two changes, also after some of the run was shown", () => {
    const gap = lines("-" + ".".repeat(40) + "+");
    const opened = unifiedRows(gap, { ...closed, folds: { 4: openFold(openFold(undefined, "above", 5), "below", 5) } });

    expect(folds(unifiedRows(gap, closed))[0]).toMatchObject({ canAbove: true, canBelow: true });
    expect(folds(opened)[0]).toMatchObject({ canAbove: true, canBelow: true });
  });

  it("keeps the direction after the run at the end of the file was partly shown", () => {
    const rows = unifiedRows(lines("+" + ".".repeat(30)), { ...closed, folds: { 4: openFold(undefined, "below", 5) } });

    expect(folds(rows)[0]).toMatchObject({ canAbove: false, canBelow: true, hidden: 22 });
  });
});

describe("sideBySideRows", () => {
  it("faces the n-th removed line with the n-th added line, and the longer side with empty cells", () => {
    const rows = sideBySideRows(lines(".--+++."), { wholeFile: true, folds: {} });

    expect(rows.map((row) => (row.type === "pair" ? [row.left?.text ?? null, row.right?.text ?? null] : null))).toEqual([
      [".0", ".0"],
      ["-1", "+3"],
      ["-2", "+4"],
      [null, "+5"],
      [".6", ".6"],
    ]);
  });

  it("leaves the opposite side empty for lines that exist on one side only", () => {
    const rows = sideBySideRows(lines("..-"), { wholeFile: true, folds: {} });
    const added = sideBySideRows(lines("..+"), { wholeFile: true, folds: {} });

    expect(rows[2]).toMatchObject({ left: { number: 3 }, right: null });
    expect(added[2]).toMatchObject({ left: null, right: { number: 3 } });
  });

  it("gives each side its own line number, and takes runs apart at unchanged lines", () => {
    const rows = sideBySideRows(lines("-+.-+"), { wholeFile: true, folds: {} });

    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ left: { number: 1 }, right: { number: 1 } });
    expect(rows[1]).toMatchObject({ left: { number: 2 }, right: { number: 2 } });
    expect(rows[2]).toMatchObject({ left: { number: 3 }, right: { number: 3 } });
  });

  it("keeps fold rows and flushes a run before them", () => {
    const rows = sideBySideRows(lines("-+" + ".".repeat(20) + "+"), closed);

    expect(rows.map((row) => row.type)).toEqual(["pair", "pair", "pair", "pair", "fold", "pair", "pair", "pair", "pair"]);
  });
});
