import { numberLines } from "./diff-rows";
import { changedWords, wordMarksByLine } from "./changed-words";

describe("changedWords", () => {
  it("marks only the word that changed", () => {
    const marks = changedWords("let total = count + 1;", "let total = amount + 1;");

    expect(marks).toEqual({ removed: [{ start: 12, end: 17 }], added: [{ start: 12, end: 18 }] });
  });

  it("splits words, spaces and punctuation, so a dot or a space can be the change", () => {
    expect(changedWords("a.b c", "a.b  c")).toEqual({ removed: [{ start: 3, end: 4 }], added: [{ start: 3, end: 5 }] });
    expect(changedWords("one(two)", "one[two)")).toEqual({ removed: [{ start: 3, end: 4 }], added: [{ start: 3, end: 4 }] });
  });

  it("marks inserted and deleted words on one side only", () => {
    expect(changedWords("call(a, b)", "call(a, b, c)")).toEqual({ removed: [], added: [{ start: 9, end: 12 }] });
    expect(changedWords("call(a, b, c)", "call(a, b)")).toEqual({ removed: [{ start: 9, end: 12 }], added: [] });
  });

  it("joins neighboring changed tokens into one span", () => {
    const marks = changedWords("start middle end", "start other words end");

    expect(marks?.removed).toEqual([{ start: 6, end: 12 }]);
    expect(marks?.added).toEqual([{ start: 6, end: 17 }]);
  });

  it("gives no marks for a pair with less than a third in common", () => {
    // Nothing in common; half in common (kept); a single shared letter of 14 (below a third).
    expect(changedWords("alpha beta gamma", "x")).toBeNull();
    expect(changedWords("aaaa bbbb", "cccc bbbb")).not.toBeNull();
    expect(changedWords("a bcdefgh ijkl", "a mnopqrs tuvw")).toBeNull();
  });

  it("gives no marks when a line is longer than 1,000 characters", () => {
    const long = "word ".repeat(250);

    expect(long).toHaveLength(1250);
    expect(changedWords(long + "x", long + "y")).toBeNull();
    expect(changedWords("word ".repeat(150) + "a", "word ".repeat(150) + "b")).not.toBeNull();
  });

  it("handles empty lines", () => {
    expect(changedWords("", "")).toBeNull();
    expect(changedWords("", "text")).toBeNull();
  });
});

describe("wordMarksByLine", () => {
  it("pairs the n-th removed line with the n-th added line of a run", () => {
    const run = numberLines("-+-+", ["name = a", "name = b", "size = 1", "size = 2"]);

    const marks = wordMarksByLine(run);

    expect([...marks.keys()]).toEqual([0, 1, 2, 3]);
    expect(marks.get(0)).toEqual([{ start: 7, end: 8 }]);
    expect(marks.get(1)).toEqual([{ start: 7, end: 8 }]);
  });

  it("leaves lines without a partner and pairs below the share threshold unmarked", () => {
    const lines = numberLines("--+", ["keep this part here", "nothing alike at all", "keep this part there"]);

    const marks = wordMarksByLine(lines);

    expect([...marks.keys()]).toEqual([0, 2]);
  });

  it("does not pair across an unchanged line", () => {
    const lines = numberLines("-.+", ["a b", "middle", "a c"]);

    expect(wordMarksByLine(lines).size).toBe(0);
  });
});
