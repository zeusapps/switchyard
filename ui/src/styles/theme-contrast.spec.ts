// Reads the real token file, so a color change that makes text hard to read fails here.
// @ts-expect-error The unit test builder loads this as text; the project has no module declaration for it.
import tokenSource from "./_tokens.scss" with { loader: "text" };
import { contrast, correctColor } from "../app/core/themes/color";
import lightTheme from "@shikijs/themes/github-light";
import darkTheme from "@shikijs/themes/github-dark";
import { contrastSafeColor, shikiThemeColorReplacements } from "../app/core/highlight-contrast";
import { LANE_COUNT, LANE_TEXT_ON, TEXT_CONTRAST, TEXT_ON } from "../app/core/themes/color-pairs";
import { BASE_LANES } from "../app/core/themes/theme-mapping";
// @ts-expect-error The unit test builder loads this as text; the project has no module declaration for it.
import diffViewSource from "../app/layout/diff-view/diff-view.scss" with { loader: "text" };

function theme(name: string): Record<string, string> {
  const block = new RegExp(`@mixin ${name}-tokens \{([^}]*)\}`).exec(tokenSource as string)![1];
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6,8})/g)].map((match) => [match[1], match[2]]));
}

const diffSurfaces = ["diff-context", "diff-added", "diff-removed", "diff-word-added", "diff-word-removed"];

describe.each(["dark", "light"])("%s theme", (name) => {
  const colors = theme(name);

  it.each(Object.entries(TEXT_ON).flatMap(([text, backgrounds]) => backgrounds.map((background) => [text, background])))("%s text is readable on %s (the table of color pairs)", (text, background) => {
    expect(contrast(colors[text], colors[background])).toBeGreaterThanOrEqual(TEXT_CONTRAST);
  });

  it("has the eight lane colors that the graph reads, the same as before and the same in both modes", () => {
    expect(Array.from({ length: LANE_COUNT }, (_, lane) => colors[`lane-${lane}`])).toEqual([...BASE_LANES]);
  });

  it("has a readable text form of each lane color, for the project name of a group", () => {
    const backgrounds = LANE_TEXT_ON.map((property) => colors[property]);
    for (let lane = 0; lane < LANE_COUNT; lane++) {
      expect(colors[`lane-text-${lane}`]).toBe(correctColor(colors[`lane-${lane}`], backgrounds.map((background) => ({ background, min: TEXT_CONTRAST }))));
      for (const background of backgrounds) expect(contrast(colors[`lane-text-${lane}`], background)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    }
  });

  it("has a dark shadow with transparency, so that it can be seen on the light theme too", () => {
    expect(colors["shadow"]).toMatch(/^#0{6}[0-9a-f]{2}$/);
    expect(parseInt(colors["shadow"].slice(7), 16)).toBeGreaterThanOrEqual(0x33);
    expect(colors["scrim"]).toBeUndefined();
  });

  it("keeps every Shiki syntax color readable on context, added and removed rows", () => {
    const theme = name === "light" ? lightTheme : darkTheme;
    const foreground = name === "light" ? "#24292e" : "#e1e4e8";
    const backgrounds = diffSurfaces.map((surface) => colors[surface]);
    const sourceColors = (theme.tokenColors ?? []).flatMap((rule) => (rule.settings.foreground ? [rule.settings.foreground] : []));

    for (const source of sourceColors) {
      const replacement = shikiThemeColorReplacements[source.toLowerCase() as keyof typeof shikiThemeColorReplacements]?.[name as "light" | "dark"];
      const safe = contrastSafeColor(replacement ?? source, foreground, backgrounds);
      for (const background of backgrounds) expect(contrast(safe, background)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("diff line numbers", () => {
  it("have no opacity of their own, which would undo the correction of their color", () => {
    const rule = /\n\.number \{([^}]*)\}/.exec(diffViewSource as string)![1];
    expect(rule).not.toMatch(/opacity/);
  });
});
