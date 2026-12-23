import { bundledThemesInfo } from "shiki/themes";
import { codeColor, contrast, perceptual, distance, parseColor, toHsl } from "./color";
import { ALL_PROPERTIES, LANE_CONTRAST, LANE_COUNT, LANE_ON, LANE_TEXT_ON, TEXT_CONTRAST, TEXT_ON } from "./color-pairs";
import { MappedColors, ThemeSource, mapTheme } from "./theme-mapping";

const bare = (type: "light" | "dark"): ThemeSource => ({ type, colors: { "editor.background": type === "dark" ? "#101010" : "#fafafa", "editor.foreground": type === "dark" ? "#c0c0c0" : "#303030" } });

describe("mapTheme", () => {
  it("blends colors with transparency onto the editor background before it uses them", () => {
    const mapped = mapTheme({ ...bare("dark"), colors: { ...bare("dark").colors, "list.hoverBackground": "#ffffff20", "diffEditor.insertedLineBackground": "#00ff0030" } }, "dark");
    // 0x20 / 255 of white over #101010.
    expect(mapped.colors["hover"]).toBe("#2e2e2e");
    expect(parseColor(mapped.colors["diff-added"])!.alpha).toBe(1);
    expect(parseColor(mapped.colors["hover"])!.alpha).toBe(1);
  });

  it("derives what a theme leaves out: added differs from removed, marked words are stronger than their line, and edges can be seen", () => {
    for (const kind of ["dark", "light"] as const) {
      const { colors } = mapTheme(bare(kind), kind);
      expect(distance(colors["diff-added"], colors["diff-removed"])).toBeGreaterThanOrEqual(18);
      expect(distance(colors["diff-word-added"], colors["diff-added"])).toBeGreaterThanOrEqual(16);
      expect(distance(colors["diff-word-removed"], colors["diff-removed"])).toBeGreaterThanOrEqual(16);
      expect(contrast(colors["border"], colors["surface"])).toBeGreaterThanOrEqual(1.3);
      expect(contrast(colors["hover"], colors["surface"])).toBeGreaterThanOrEqual(1.05);
      expect(contrast(colors["accent-bg"], colors["surface"])).toBeGreaterThanOrEqual(1.12);
      expect(colors["diff-added"]).not.toBe(colors["diff-removed"]);
    }
  });

  it("uses a theme's own colors when they suit the role", () => {
    const own = mapTheme({ ...bare("dark"), colors: { ...bare("dark").colors, "sideBar.background": "#181818", "panel.border": "#4a4a4a", "gitDecoration.addedResourceForeground": "#73c991" } }, "dark");
    expect(own.colors["surface-subtle"]).toBe("#181818");
    expect(own.colors["border"]).toBe("#4a4a4a");
    expect(toHsl(own.colors["success"]).hue).toBeCloseTo(toHsl("#73c991").hue, -1);
  });

  it("ignores a color that is not usable: a side bar of another kind, a grey accent, a green that is red", () => {
    const odd = mapTheme(
      { ...bare("light"), colors: { ...bare("light").colors, "sideBar.background": "#202a30", focusBorder: "#999999", "gitDecoration.addedResourceForeground": "#ff0000", "list.activeSelectionBackground": "#0060c0" } },
      "light",
    );
    expect(contrast(odd.colors["surface-subtle"], odd.colors["surface"])).toBeLessThan(1.5);
    expect(toHsl(odd.colors["accent"]).saturation).toBeGreaterThan(0.3);
    expect(toHsl(odd.colors["success"]).hue).toBeGreaterThan(70);
    expect(contrast(odd.colors["accent-bg"], odd.colors["surface"])).toBeLessThan(1.9);
  });

  it("corrects a faint text color by lightness only and keeps its hue", () => {
    const faint = mapTheme({ ...bare("dark"), colors: { ...bare("dark").colors, descriptionForeground: "#3a4a4a", "gitDecoration.addedResourceForeground": "#1d6b3a" } }, "dark");
    expect(toHsl(faint.colors["success"]).hue).toBeCloseTo(toHsl("#1d6b3a").hue, -1);
    for (const background of TEXT_ON.success) expect(contrast(faint.colors["success"], faint.colors[background])).toBeGreaterThanOrEqual(TEXT_CONTRAST);
  });

  it("makes the shadow dark with transparency in both kinds", () => {
    for (const kind of ["dark", "light"] as const) {
      const parsed = parseColor(mapTheme(bare(kind), kind).colors["shadow"])!;
      expect(Math.max(...parsed.rgb)).toBeLessThan(40);
      expect(parsed.alpha).toBeLessThan(1);
    }
    const own = mapTheme({ ...bare("light"), colors: { ...bare("light").colors, "widget.shadow": "#ffffff55" } }, "light");
    expect(Math.max(...parseColor(own.colors["shadow"])!.rgb)).toBeLessThan(40);
  });

  it("gives the view the five backgrounds of code", () => {
    const mapped = mapTheme(bare("dark"), "dark");
    expect(mapped.code.backgrounds).toEqual(["diff-context", "diff-added", "diff-removed", "diff-word-added", "diff-word-removed"].map((name) => mapped.colors[name]));
  });
});

describe("every theme of the installed package", () => {
  const mapped = new Map<string, { source: ThemeSource; theme: MappedColors }>();
  beforeAll(async () => {
    for (const info of bundledThemesInfo) {
      const source = (await info.import()).default as ThemeSource;
      mapped.set(info.id, { source, theme: mapTheme(source, info.type) });
    }
  });

  const each = (check: (id: string, colors: Readonly<Record<string, string>>, source: ThemeSource) => void) => () => {
    expect(mapped.size).toBe(65);
    for (const [id, { source, theme }] of mapped) check(id, theme.colors, source);
  };
  const failures = (collect: (id: string, colors: Readonly<Record<string, string>>, source: ThemeSource) => string[]) => each((id, colors, source) => {
    const found = collect(id, colors, source);
    expect(found, `${id}`).toEqual([]);
  });

  it("has a solid color for every property", each((id, colors) => {
    for (const property of ALL_PROPERTIES) {
      const parsed = parseColor(colors[property]);
      expect(parsed, `${id} ${property}`).not.toBeNull();
      if (property !== "shadow") expect(parsed!.alpha, `${id} ${property}`).toBe(1);
    }
  }));

  it("keeps text at 4.5:1 on every background in the table", failures((_id, colors) =>
    Object.entries(TEXT_ON).flatMap(([text, backgrounds]) =>
      backgrounds.filter((background) => contrast(colors[text], colors[background]) < TEXT_CONTRAST).map((background) => `${text} on ${background} ${contrast(colors[text], colors[background]).toFixed(2)}`)),
  ));

  it("has a readable text form of each lane color for the project name, on the frame of a group", failures((_id, colors) => {
    const found: string[] = [];
    for (let lane = 0; lane < LANE_COUNT; lane++) {
      for (const background of LANE_TEXT_ON) if (contrast(colors[`lane-text-${lane}`], colors[background]) < TEXT_CONTRAST) found.push(`lane-text-${lane} on ${background}`);
    }
    return found;
  }));

  it("keeps the eight lane colors at 3:1 on the rows of the graph, and different from each other", failures((_id, colors) => {
    const found: string[] = [];
    for (let lane = 0; lane < LANE_COUNT; lane++) {
      if (contrast(colors[`lane-${lane}`], colors[`lane-ink-${lane}`]) < TEXT_CONTRAST) found.push(`initials on lane-${lane}`);
      for (const row of LANE_ON) if (contrast(colors[`lane-${lane}`], colors[row]) < LANE_CONTRAST) found.push(`lane-${lane} on ${row}`);
      for (let other = lane + 1; other < LANE_COUNT; other++) if (distance(colors[`lane-${lane}`], colors[`lane-${other}`]) < 40) found.push(`lane-${lane} and lane-${other} look alike`);
    }
    return found;
  }));

  it("tells added from removed lines, with stronger marks on changed words", failures((_id, colors) => {
    const found: string[] = [];
    if (distance(colors["diff-added"], colors["diff-removed"]) < 18) found.push("added and removed lines look alike");
    if (distance(colors["diff-word-added"], colors["diff-word-removed"]) < 21) found.push("added and removed words look alike");
    for (const side of ["added", "removed"]) {
      if (distance(colors[`diff-${side}`], colors["diff-context"]) < 16) found.push(`${side} lines do not stand out from context`);
      if (distance(colors[`diff-word-${side}`], colors[`diff-${side}`]) < 16) found.push(`${side} words do not stand out from their line`);
    }
    return found;
  }));

  it("leaves no panel without an edge, and no hovered or selected row that disappears", failures((_id, colors) => {
    const found: string[] = [];
    for (const panel of ["surface", "surface-subtle", "page"]) if (contrast(colors["border"], colors[panel]) < 1.2) found.push(`border on ${panel}`);
    if (contrast(colors["border"], colors["surface"]) < 1.3) found.push("border on the editor");
    if (contrast(colors["hover"], colors["surface"]) < 1.05) found.push("hover");
    if (contrast(colors["accent-bg"], colors["surface"]) < 1.12) found.push("selected");
    if (distance(colors["accent-bg"], colors["hover"]) < 14) found.push("selected looks like hover");
    return found;
  }));

  it("keeps syntax readable on each line and word background", failures((_id, colors, source) => {
    const found: string[] = [];
    const tokens = new Set(source.tokenColors?.map((rule) => rule.settings?.foreground));
    for (const name of ["diff-context", "diff-added", "diff-removed", "diff-word-added", "diff-word-removed"]) {
      const background = colors[name];
      for (const token of tokens) {
        if (token && token !== "inherit" && contrast(codeColor(token, background), background) < TEXT_CONTRAST) found.push(`${token} on ${name}`);
      }
    }
    return found;
  }));

  it.each(["nord", "solarized-light", "dracula"])("keeps %s comments, keywords and strings visually distinct on context lines", (id) => {
    const { source, theme } = mapped.get(id)!;
    const colors = ["comment", "keyword", "string"].map((scope) => {
      const rule = source.tokenColors!.find((item) => [item.scope].flat().includes(scope));
      return codeColor(rule!.settings!.foreground!, theme.colors["diff-context"]);
    });
    // Nord's comment and keyword are both blue. Preserve at least one visible step between even the closest
    // pair and a clear separation overall. Correcting for the green mark everywhere flattens the whole palette.
    const distances = colors.flatMap((color, i) => colors.slice(i + 1).map((other) => perceptual(color, other)));
    expect(Math.min(...distances)).toBeGreaterThan(2);
    expect(distances.reduce((sum, distance) => sum + distance, 0) / distances.length).toBeGreaterThan(8);
  });
});
