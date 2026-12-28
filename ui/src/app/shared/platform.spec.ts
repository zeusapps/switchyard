import { keyName, mainModifier } from "./platform";

it("takes Ctrl for the main modifier on Windows and Cmd on a Mac, and never the other one", () => {
  const ctrl = { ctrlKey: true, metaKey: false };
  const meta = { ctrlKey: false, metaKey: true };
  expect([mainModifier(ctrl, false), mainModifier(meta, false)]).toEqual([true, false]);
  expect([mainModifier(ctrl, true), mainModifier(meta, true)]).toEqual([false, true]);
});

it("names a letter by its physical key, so that every layout has the same keys", () => {
  expect(keyName({ key: "p", code: "KeyP" })).toBe("P");
  // A Cyrillic layout.
  expect(keyName({ key: "з", code: "KeyP" })).toBe("P");
  // A layout that moves the Latin letters: the key that is P on a Latin keyboard stays P.
  expect(keyName({ key: "r", code: "KeyP" })).toBe("P");
  expect(keyName({ key: "&", code: "Digit1" })).toBe("1");
  expect(keyName({ key: "Dead", code: "Backquote" })).toBe("`");
});

it("names a punctuation key by its place, also with Shift", () => {
  const struck = [["<", "Comma"], [">", "Period"], ["_", "Minus"], ["{", "BracketLeft"], [":", "Semicolon"], ["|", "Backslash"], ["б", "Comma"]];
  expect(struck.map(([key, code]) => keyName({ key, code }))).toEqual([",", ".", "-", "[", ";", "\\", ","]);
});

it("names the other keys as the key map writes them, and takes the character when there is no physical key", () => {
  expect([" ", "ArrowDown", "ContextMenu", "Enter", "F6"].map((key) => keyName({ key, code: "" }))).toEqual(["Space", "Down", "Menu", "Enter", "F6"]);
  expect(keyName({ key: "p", code: "" })).toBe("P");
});
