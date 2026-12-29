import { ChangeStatus, ChangeTarget, FileDiff, FileDiffKind } from "../../core/repository-types";
import { hunksOf, numberLines, sideBySideRows, unifiedRows, withHunkRows } from "./diff-rows";
import { LineChoiceState, lineChoiceOf } from "./line-choice";

function diff(overrides: Partial<FileDiff> = {}): FileDiff {
  return {
    kind: "text" as FileDiffKind, status: "modified" as ChangeStatus, path: "f.txt", oldPath: null, oldMode: "100644", newMode: "100644", kinds: " -+", lines: ["a", "b", "B"],
    oldNoFinalNewline: false, newNoFinalNewline: false, oldSize: 1, newSize: 1, oldImage: null, newImage: null, hash: "h", oldTarget: null, newTarget: null,
    oldEndings: null, newEndings: null, conflicted: false, untracked: false, ...overrides,
  };
}

const unstaged: ChangeTarget = { kind: "unstaged" };
const staged: ChangeTarget = { kind: "staged" };
const input = (target: ChangeTarget, value: FileDiff | null, more: Partial<Parameters<typeof lineChoiceOf>[0]> = {}) =>
  lineChoiceOf({ target, diff: value, unchanged: false, ignoreWhitespace: false, renderedMarkdown: false, ...more });

describe("lineChoiceOf", () => {
  it("offers stage and discard for an unstaged text diff, and unstage for a staged one", () => {
    expect(input(unstaged, diff())).toEqual({ actions: ["stage", "discard"], reason: null });
    expect(input(staged, diff())).toEqual({ actions: ["unstage"], reason: null });
  });

  it("is not about a diff that is not of the working tree, not read yet, or of an unchanged file", () => {
    expect(input({ kind: "commit", hash: "a".repeat(40) }, diff())).toBeNull();
    expect(input(unstaged, null)).toBeNull();
    expect(input(unstaged, diff(), { unchanged: true })).toBeNull();
  });

  it.each<[string, FileDiff, Partial<Parameters<typeof lineChoiceOf>[0]>, string]>([
    ["whitespace ignored", diff(), { ignoreWhitespace: true }, "whitespace"],
    ["rendered Markdown", diff(), { renderedMarkdown: true }, "Source"],
    ["conflicted", diff({ conflicted: true }), {}, "conflict"],
    ["untracked", diff({ untracked: true, status: "added" }), {}, "untracked"],
    ["renamed", diff({ status: "renamed" }), {}, "renamed"],
    ["copied", diff({ status: "copied" }), {}, "copied"],
    ["type changed", diff({ status: "typeChanged" }), {}, "type"],
    ["binary", diff({ kind: "binary" }), {}, "binary"],
    ["mode only", diff({ kind: "modeOnly" }), {}, "mode"],
    ["symbolic link", diff({ kind: "symbolicLink" }), {}, "symbolic link"],
    ["submodule", diff({ kind: "submodule" }), {}, "submodule"],
    ["deleted", diff({ status: "deleted" }), {}, "deleted"],
    ["no hash", diff({ hash: null }), {}, "cannot be chosen"],
  ])("says why for %s", (_name, value, more, word) => {
    const choice = input(unstaged, value, more);
    expect(choice?.actions).toEqual([]);
    expect(choice?.reason).toContain(word);
  });

  it("allows only unstaging part of a new file", () => {
    expect(input(staged, diff({ status: "added" }))).toEqual({ actions: ["unstage"], reason: null });
    expect(input(unstaged, diff({ status: "added" }))?.actions).toEqual([]);
  });
});

describe("hunksOf", () => {
  const picture = (kinds: string) => numberLines(kinds.replaceAll(".", " "), [...kinds].map((kind, index) => `${kind}${index}`));

  it("joins changes that are at most two contexts apart, as git does, and writes git's header", () => {
    const lines = picture("..........-+..............-.....");

    const hunks = hunksOf(lines);

    expect(hunks.map((hunk) => hunk.changed)).toEqual([[10, 11], [26]]);
    expect(hunks[0]).toMatchObject({ start: 7, header: "@@ -8,7 +8,7 @@" });
    expect(hunks[1].header).toBe("@@ -23,7 +23,6 @@");
    expect(hunksOf(picture("...-......+..."))).toHaveLength(1);
    expect(hunksOf(picture("...-.......+..."))).toHaveLength(2);
  });

  it("starts a hunk at the top of the file and leaves a file without changes alone", () => {
    expect(hunksOf(picture("-+...")).map((hunk) => hunk.start)).toEqual([0]);
    expect(hunksOf(picture("....."))).toEqual([]);
  });

  it("writes the headers of many hunks as counting from the top would", () => {
    const kinds = "....-+....".repeat(3000);
    const lines = numberLines(kinds.replaceAll(".", " "), [...kinds].map((kind, index) => `${kind}${index}`));

    const hunks = hunksOf(lines);

    expect(hunks).toHaveLength(3000);
    expect(hunks[0].header).toBe("@@ -2,7 +2,7 @@");
    expect(hunks[2999].header).toBe(`@@ -${2999 * 9 + 2},7 +${2999 * 9 + 2},7 @@`);
  });

  it("puts the row of a hunk before the first line it shows, in both layouts", () => {
    const lines = picture(".........-+.........-+..........");
    const options = { wholeFile: false, folds: {} };
    const hunks = hunksOf(lines);

    const unified = withHunkRows(unifiedRows(lines, options), hunks, (row) => (row.type === "line" ? [row.index] : []));
    const pairs = withHunkRows(sideBySideRows(lines, options), hunks, (row) => (row.type === "pair" ? [row.left?.index, row.right?.index].filter((index): index is number => index !== undefined) : []));

    for (const rows of [unified, pairs]) {
      const at = rows.map((row, index) => (row.type === "hunk" ? index : -1)).filter((index) => index >= 0);
      expect(at).toHaveLength(2);
      expect(rows[at[0] + 1]).toMatchObject(rows[at[0] + 1].type === "line" ? { index: 6 } : { left: { index: 6 } });
    }
  });
});

describe("LineChoiceState", () => {
  const changed = [3, 4, 9, 12];
  const plain = { shift: false, toggle: false };
  const state = () => new LineChoiceState(() => changed);

  it("chooses a line by a click and releases it by a second click", () => {
    const choice = state();
    choice.click(4, plain);
    expect([...choice.chosen()]).toEqual([4]);
    expect(choice.cursor()).toBe(4);
    choice.click(9, plain);
    expect([...choice.chosen()]).toEqual([9]);
    choice.click(9, plain);
    expect(choice.chosen().size).toBe(0);
  });

  it("extends from the anchor over the changed lines only with Shift", () => {
    const choice = state();
    choice.click(3, plain);
    choice.click(12, { shift: true, toggle: false });
    expect([...choice.chosen()]).toEqual([3, 4, 9, 12]);
    choice.click(4, { shift: true, toggle: false });
    expect([...choice.chosen()]).toEqual([3, 4]);
  });

  it("toggles single lines with Ctrl and moves the anchor to them", () => {
    const choice = state();
    choice.click(3, plain);
    choice.click(9, { shift: false, toggle: true });
    expect([...choice.chosen()].sort()).toEqual([3, 9]);
    choice.click(12, { shift: true, toggle: false });
    expect([...choice.chosen()]).toEqual([9, 12]);
    choice.click(9, { shift: false, toggle: true });
    expect([...choice.chosen()]).toEqual([12]);
  });

  it("moves between changed lines with the arrows and stops at the ends", () => {
    const choice = state();
    expect(choice.arrow("down", false)).toBe(3);
    expect(choice.arrow("down", false)).toBe(4);
    expect(choice.arrow("up", false)).toBe(3);
    expect(choice.arrow("up", false)).toBeNull();
    expect(choice.cursor()).toBe(3);
    choice.arrow("down", false);
    choice.arrow("down", false);
    choice.arrow("down", false);
    expect(choice.arrow("down", false)).toBeNull();
    expect(choice.cursor()).toBe(12);
  });

  it("extends a range with Shift and the arrows from where the cursor started", () => {
    const choice = state();
    choice.arrow("down", false);
    choice.arrow("down", true);
    choice.arrow("down", true);
    expect([...choice.chosen()]).toEqual([3, 4, 9]);
    choice.arrow("up", true);
    expect([...choice.chosen()]).toEqual([3, 4]);
  });

  it("chooses and releases the cursor line with Space, and does nothing without a cursor", () => {
    const choice = state();
    expect(choice.space()).toBe(false);
    choice.arrow("down", false);
    expect(choice.space()).toBe(true);
    expect([...choice.chosen()]).toEqual([3]);
    expect(choice.space()).toBe(true);
    expect(choice.chosen().size).toBe(0);
  });

  it("lets go of a range of the arrows when an arrow moves on without Shift, and keeps lines chosen one by one", () => {
    const choice = state();
    choice.arrow("down", false);
    choice.arrow("down", true);
    choice.arrow("down", false);
    expect(choice.chosen().size).toBe(0);
    choice.space();
    choice.arrow("down", false);
    expect(choice.chosen().size).toBe(1);
  });

  it("lets go of a range with a plain arrow also at the first and the last change", () => {
    for (const [from, direction] of [[3, "up"], [12, "down"]] as const) {
      const choice = state();
      choice.click(from, { shift: false, toggle: false });
      choice.clearChosen();
      choice.arrow(direction, true);
      expect(choice.chosen().size).toBe(1);
      expect(choice.arrow(direction, false)).toBeNull();
      expect([choice.chosen().size, choice.cursor()]).toEqual([0, from]);
    }
  });

  it("chooses the line at the cursor with Shift and an arrow where no line follows that way", () => {
    const choice = state();
    choice.click(12, { shift: false, toggle: false });
    choice.clearChosen();
    expect(choice.arrow("down", true)).toBe(12);
    expect([...choice.chosen()]).toEqual([12]);
  });

  it("puts the cursor on a line with nothing chosen, and clears", () => {
    const choice = state();
    choice.click(3, { shift: false, toggle: false });
    choice.place(9);
    expect([choice.cursor(), choice.chosen().size]).toEqual([9, 0]);
    choice.space();
    choice.clear();
    expect(choice.chosen().size).toBe(0);
    expect(choice.cursor()).toBeNull();
  });
});
