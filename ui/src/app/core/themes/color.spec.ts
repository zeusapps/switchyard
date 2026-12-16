import { BLACK, WHITE, blend, contrast, correctColor, distance, fromHsl, mix, parseColor, toHex, toHsl } from "./color";

describe("color arithmetic", () => {
  it("reads the hex forms and nothing else", () => {
    expect(parseColor("#abc")).toEqual({ rgb: [170, 187, 204], alpha: 1 });
    expect(parseColor("#11223380")?.alpha).toBeCloseTo(0.5, 2);
    expect(parseColor("#1122")?.rgb).toEqual([17, 17, 34]);
    for (const bad of ["red", "rgb(1,2,3)", "#12", "#12345", "", undefined, null]) expect(parseColor(bad)).toBeNull();
    expect(toHex([255, 0.4, 300])).toBe("#ff00ff");
  });

  it("blends a transparent color onto its background and leaves a solid one alone", () => {
    expect(blend("#ff000080", "#000000")).toBe("#800000");
    expect(blend("#ff0000", "#00ff00")).toBe("#ff0000");
    expect(blend("#ff000000", "#123456")).toBe("#123456");
    expect(blend("nonsense", "#ffffff")).toBeNull();
    expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
  });

  it("calculates the contrast ratio of the standard", () => {
    expect(contrast(BLACK, WHITE)).toBeCloseTo(21, 5);
    expect(contrast("#777777", WHITE)).toBeCloseTo(4.48, 2);
    expect(contrast("#123456", "#123456")).toBe(1);
    expect(distance(BLACK, WHITE)).toBeCloseTo(441.67, 1);
  });

  it("converts to hue, saturation and lightness and back", () => {
    for (const color of ["#5aa9e6", "#e8875b", "#808080", "#123456", "#fedcba"]) expect(fromHsl(toHsl(color))).toBe(color);
    expect(toHsl("#ff0000")).toEqual({ hue: 0, saturation: 1, lightness: 0.5 });
  });
});

describe("correctColor", () => {
  const dark = [{ background: "#1e1e1e", min: 4.5 }];

  it("returns a color that already passes, unchanged", () => {
    expect(correctColor("#d4d4d4", dark)).toBe("#d4d4d4");
  });

  it("changes only the lightness, by the smallest step that passes, and keeps the hue", () => {
    const comment = "#6a737d";
    const fixed = correctColor(comment, dark);
    expect(contrast(fixed, "#1e1e1e")).toBeGreaterThanOrEqual(4.5);
    expect(fixed).not.toBe(comment);
    expect(toHsl(fixed).hue).toBeCloseTo(toHsl(comment).hue, -1);
    expect(toHsl(fixed).lightness).toBeGreaterThan(toHsl(comment).lightness);
    // One step less would not have passed.
    const lighter = fromHsl({ ...toHsl(fixed), lightness: toHsl(fixed).lightness - 0.005 });
    expect(contrast(lighter, "#1e1e1e")).toBeLessThan(4.5);
  });

  it("goes darker on a light background and meets every background at once", () => {
    const light = [{ background: "#ffffff", min: 4.5 }, { background: "#d3ead5", min: 4.5 }, { background: "#f3d9d4", min: 4.5 }];
    const fixed = correctColor("#999999", light);
    for (const { background } of light) expect(contrast(fixed, background)).toBeGreaterThanOrEqual(4.5);
    expect(toHsl(fixed).lightness).toBeLessThan(toHsl("#999999").lightness);
  });

  it("uses black or white when backgrounds on both sides leave no lightness that passes", () => {
    const both = [{ background: "#000000", min: 7 }, { background: "#ffffff", min: 7 }];
    expect([BLACK, WHITE]).toContain(correctColor("#808080", both));
  });
});
