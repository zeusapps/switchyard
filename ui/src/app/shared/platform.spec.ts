import { shortcutLetter } from "./platform";

describe("shortcutLetter", () => {
  it("takes the typed letter over the physical key, so AZERTY Z is not W", () => {
    expect(shortcutLetter({ key: "z", code: "KeyW" })).not.toBe("w");
    expect(shortcutLetter({ key: "z", code: "KeyW" })).toBe("z");
    expect(shortcutLetter({ key: "O", code: "KeyO" })).toBe("o");
    expect(shortcutLetter({ key: "o", code: "KeyO" })).toBe("o");
  });

  it("falls back to the physical key on a layout without Latin letters", () => {
    expect(shortcutLetter({ key: "\u0449", code: "KeyO" })).toBe("o");
    expect(shortcutLetter({ key: "\u0430", code: "KeyF" })).toBe("f");
  });

  it("uses the key when there is no letter key code", () => {
    expect(shortcutLetter({ key: "Tab", code: "Tab" })).toBe("tab");
  });
});
