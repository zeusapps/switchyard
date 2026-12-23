import { BLACK, Constraint, WHITE, blend, contrast, correctColor, distance, fromHsl, luminance, mix, parseColor, toHsl, toHex } from "./color";
import { LANE_CONTRAST, LANE_ON, LANE_TEXT_ON, TEXT_CONTRAST, TEXT_ON, TextProperty } from "./color-pairs";

/** The parts of a VS Code theme that the mapping reads. The themes of the highlighter have this shape. */
export interface ThemeSource {
  type?: string;
  colors?: Readonly<Record<string, string>>;
  tokenColors?: readonly { scope?: unknown; settings?: { foreground?: string; background?: string } }[];
}

export type ThemeKind = "light" | "dark";

/** The interface colors of a theme: one solid color (the shadow has transparency) for each custom property, without the `--`. */
export interface MappedColors {
  kind: ThemeKind;
  colors: Readonly<Record<string, string>>;
  /** The backgrounds that code is drawn on: context, added, removed, and the marks of changed words in added and removed lines. */
  code: { backgrounds: readonly string[] };
}

/** A theme that the service has loaded: its colors with the ID and the file they were made from, so a result always says which theme it is. */
export interface MappedTheme extends MappedColors {
  id: string;
  source: ThemeSource;
}

/** Switchyard's own lane colors. They are mid tones. A theme starts from them and moves each one only as far as its backgrounds need. */
export const BASE_LANES = ["#5aa9e6", "#e8875b", "#6fc47a", "#c08be0", "#e0be4a", "#e26d8a", "#47bfc0", "#9aa5ea"] as const;

const FALLBACK = {
  dark: { foreground: "#d4d4d4", success: "#3fb950", danger: "#f85149", warning: "#d29922", accent: "#4a9eff", shadow: "#00000066" },
  light: { foreground: "#333333", success: "#1a7f37", danger: "#cf222e", warning: "#9a6700", accent: "#0b66c3", shadow: "#00000033" },
} as const;

/** The smallest differences that keep a panel, a hovered row and a selected row apart from what is around them. */
const MIN_EDGE = 1.3;
const MIN_EDGE_NEARBY = 1.2;
/** How far (in `distance`) a line of added or removed code is from plain context. Switchyard has 23 in light and 39 in dark. */
const MIN_LINE_FILL = 16;
const MIN_SELECTED = 1.12;
/** How far (in `distance`) the mark of a changed word is from its line. Switchyard has 39 in light and 49 in dark. */
const MIN_MARK = 16;
/** A theme's own mark that is much stronger than this against its line is replaced: every syntax color has to stay readable on the marks, and a strong mark would push all of them toward white or black. */
const MAX_MARK_CONTRAST = 1.35;
/** How far apart (in channel distance, see `distance`) the lines of added and removed code must be. Switchyard has 38 in dark and 22 in light; a theme with pale green and red gets 18 at least. */
const MIN_ADDED_REMOVED = 18;

/**
 * Turns a theme into Switchyard's color properties. Every color is solid so that contrast can be calculated; colors with
 * transparency are blended onto the editor background. A theme's own color is used when it has one that suits its role and is
 * derived from the theme's other colors when it has none. Text colors are corrected last, against the table in `color-pairs.ts`.
 */
export function mapTheme(theme: ThemeSource, kind: ThemeKind): MappedColors {
  const dark = kind === "dark";
  const fallback = FALLBACK[kind];
  const colors = theme.colors ?? {};

  const editor = parseColor(colors["editor.background"]);
  if (!editor || editor.alpha !== 1) throw new Error("Missing solid editor background");
  const surface = toHex(editor.rgb);
  const foreground = blend(colors["editor.foreground"], surface) ?? fallback.foreground;
  const pick = (...keys: string[]): string | null => keys.map((key) => blend(colors[key], surface)).find((color) => color !== null) ?? null;

  // Panels. The side bar color is used when it differs from the editor, and a small step toward the text color is used when it does not.
  const sideBar = pick("sideBar.background");
  const subtle = sideBar && contrast(sideBar, surface) >= 1.03 && contrast(sideBar, surface) <= 1.5 ? sideBar : mix(surface, foreground, 0.045);
  const page = luminance(surface) < 0.01 ? surface : dark ? mix(surface, BLACK, 0.3) : mix(surface, foreground, 0.035);
  const muted = mix(surface, foreground, 0.075);
  const hoverOwn = pick("list.hoverBackground");
  const hover = hoverOwn && contrast(hoverOwn, surface) >= 1.07 && contrast(hoverOwn, subtle) >= 1.04 ? hoverOwn : mix(surface, foreground, 0.11);

  // Notice colors come from the theme when the hue fits the meaning, and from a fixed color otherwise.
  const success = hueColor(pick("gitDecoration.addedResourceForeground", "editorGutter.addedBackground", "terminal.ansiGreen", "charts.green"), 70, 180, fallback.success);
  const danger = hueColor(pick("errorForeground", "editorError.foreground", "gitDecoration.deletedResourceForeground", "editorGutter.deletedBackground", "terminal.ansiRed", "charts.red"), -25, 25, fallback.danger);
  const warning = hueColor(pick("editorWarning.foreground", "list.warningForeground", "gitDecoration.modifiedResourceForeground", "terminal.ansiYellow", "charts.yellow", "charts.orange"), 25, 70, fallback.warning);
  const accent = accentOf(["focusBorder", "button.background", "textLink.foreground", "activityBarBadge.background", "terminal.ansiBlue", "charts.blue", "progressBar.background"].map((key) => pick(key)), surface, fallback.accent);

  // A selected row is a tint of the accent, never the strong block that VS Code uses with white text on it. It must stand out from the editor and from a hovered row.
  const accentBg = selectedBackground(pick("list.activeSelectionBackground", "list.inactiveSelectionBackground"), surface, accent, hover);

  const border = edge(pick("contrastBorder", "panel.border", "sideBar.border", "editorGroup.border", "tab.border", "editorWidget.border"), surface, [subtle, page], foreground);

  // The diff. A theme's own colors are used when they can be seen and are not too strong. Otherwise a fill is derived from the theme's green and red:
  // a color with about the lightness of the editor and a hue that says added or removed, so that text colors stay readable on it.
  const ownLine = (key: string, notice: string) => {
    const own = pick(key);
    if (own && distance(own, surface) >= MIN_LINE_FILL) return own;
    return strongest(notice, surface, dark, false, 0.5, (color) => distance(color, surface) >= MIN_LINE_FILL);
  };
  let line1 = ownLine("diffEditor.insertedLineBackground", success);
  let line2 = ownLine("diffEditor.removedLineBackground", danger);
  let word1 = mark(colors["diffEditor.insertedTextBackground"], line1, success, surface, dark);
  let word2 = mark(colors["diffEditor.removedTextBackground"], line2, danger, surface, dark);
  if (distance(line1, line2) < MIN_ADDED_REMOVED || distance(word1, word2) < MIN_ADDED_REMOVED * 1.2) {
    // The theme's own colors for added and removed are too alike to tell apart: derive all four, as strong as it takes.
    const lines = (more: number, extra: number): [string, string] => [tint(success, surface, dark, false, more, extra), tint(danger, surface, dark, false, more, extra)];
    const words = (more: number, extra: number): [string, string] => [tint(success, surface, dark, true, more, extra), tint(danger, surface, dark, true, more, extra)];
    [line1, line2] = firstThat(0.5, ([a, b]) => distance(a, b) >= MIN_ADDED_REMOVED && distance(a, surface) >= MIN_LINE_FILL && distance(b, surface) >= MIN_LINE_FILL, lines);
    [word1, word2] = firstThat(0.6, ([a, b]) => distance(a, b) >= MIN_ADDED_REMOVED * 1.2 && distance(a, line1) >= MIN_MARK && distance(b, line2) >= MIN_MARK, words);
  }

  const background: Record<string, string> = {
    page,
    surface,
    "surface-subtle": subtle,
    "surface-muted": muted,
    hover,
    "accent-bg": accentBg,
    "warning-bg": mix(surface, warning, 0.14),
    "danger-bg": mix(surface, danger, 0.14),
    "diff-context": surface,
    "diff-added": line1,
    "diff-removed": line2,
    "diff-word-added": word1,
    "diff-word-removed": word2,
  };

  // Text last, so that every background is final.
  const extreme = dark ? WHITE : BLACK;
  const wanted: Record<TextProperty, string> = {
    text: foreground,
    ink: mix(foreground, extreme, 0.4),
    "text-secondary": mix(foreground, surface, 0.18),
    muted: dimmer(pick("descriptionForeground"), foreground, surface) ?? mix(foreground, surface, 0.4),
    accent,
    success,
    warning,
    danger,
  };
  const text = Object.fromEntries(
    (Object.keys(wanted) as TextProperty[]).map((name) => [name, correctColor(wanted[name], TEXT_ON[name].map((property): Constraint => ({ background: background[property], min: TEXT_CONTRAST })))]),
  );

  // Adjust each lane for its rows, then pick the more legible ink for its initials.
  const rows = LANE_ON.map((property): Constraint => ({ background: background[property], min: LANE_CONTRAST }));
  const lanes: Record<string, string> = {};
  BASE_LANES.forEach((base, index) => {
    const lane = correctColor(base, rows);
    lanes[`lane-${index}`] = lane;
    lanes[`lane-ink-${index}`] = contrast(BLACK, lane) > contrast(WHITE, lane) ? BLACK : WHITE;
    lanes[`lane-text-${index}`] = laneText(lane, text["ink"], LANE_TEXT_ON.map((property) => background[property]));
  });

  const result: Record<string, string> = {
    ...background,
    ...text,
    border,
    "warning-border": mix(surface, warning, 0.45),
    "danger-border": mix(surface, danger, 0.45),
    shadow: shadowOf(colors["widget.shadow"], fallback.shadow),
    ...lanes,
  };
  return { kind, colors: result, code: { backgrounds: ["diff-context", "diff-added", "diff-removed", "diff-word-added", "diff-word-removed"].map((name) => result[name]) } };
}

/** A lane color as text: mixed with the strongest text color only as far as contrast on the backgrounds needs. */
export function laneText(lane: string, ink: string, backgrounds: readonly string[]): string {
  for (let step = 0; step < 20; step++) {
    const color = mix(lane, ink, step / 20);
    if (backgrounds.every((background) => contrast(color, background) >= TEXT_CONTRAST)) return color;
  }
  return ink;
}

/** The color if its hue lies in the range (degrees, the range may start below 0), and is not grey; the fallback otherwise. */
function hueColor(color: string | null, from: number, to: number, fallback: string): string {
  if (!color) return fallback;
  const { hue, saturation } = toHsl(color);
  const shifted = hue > 180 && from < 0 ? hue - 360 : hue;
  return saturation >= 0.15 && shifted >= from && shifted <= to ? color : fallback;
}

/** The first color that is clearly a color, and at least a visible step from the background. Grey and nearly invisible ones come last. */
function accentOf(candidates: readonly (string | null)[], surface: string, fallback: string): string {
  const colors = candidates.filter((color): color is string => color !== null);
  return colors.find((color) => toHsl(color).saturation >= 0.3 && contrast(color, surface) >= 2) ?? colors.find((color) => toHsl(color).saturation >= 0.3) ?? fallback;
}

/** A color for secondary text from the theme, if it really is quieter than the text. */
function dimmer(own: string | null, foreground: string, surface: string): string | null {
  return own && contrast(own, surface) <= contrast(foreground, surface) * 0.85 ? own : null;
}

function selectedBackground(own: string | null, surface: string, accent: string, hover: string): string {
  if (own) {
    const ratio = contrast(own, surface);
    if (ratio >= MIN_SELECTED && ratio <= 1.9 && distance(own, hover) >= 14) return own;
  }
  let weight = 0.16;
  let result = mix(surface, accent, weight);
  while ((contrast(result, surface) < MIN_SELECTED || distance(result, hover) < 14) && weight < 0.6) {
    weight += 0.03;
    result = mix(surface, accent, weight);
  }
  return result;
}

/** A border that can be seen against the editor and the two panels around it: the theme's own when it is strong enough, else a step from the text color. */
function edge(own: string | null, surface: string, nearby: readonly string[], foreground: string): string {
  const visible = (color: string) => contrast(color, surface) >= MIN_EDGE && nearby.every((other) => contrast(color, other) >= MIN_EDGE_NEARBY);
  if (own && visible(own) && contrast(own, surface) <= 4) return own;
  let weight = 0.18;
  let result = mix(surface, foreground, weight);
  while (!visible(result) && weight < 0.7) {
    weight += 0.03;
    result = mix(surface, foreground, weight);
  }
  return result;
}

/**
 * A fill for added or removed code: the notice color's hue with the lightness of the editor (a little darker on a light theme, a little
 * lighter on a dark one for marked words), mixed into the editor background. It changes the luminance of the background as little as
 * possible, which is what keeps the theme's own syntax colors readable on it.
 */
function tint(notice: string, surface: string, dark: boolean, word: boolean, weight: number, extra = 0): string {
  const { hue, saturation } = toHsl(notice);
  const base = toHsl(surface).lightness;
  const shift = (word ? 0.12 : 0.03) + extra;
  const lightness = Math.min(0.95, Math.max(0.05, base + (dark ? 1 : -1) * shift));
  return mix(surface, fromHsl({ hue, saturation: Math.min(0.7, Math.max(saturation, 0.5)), lightness }), weight);
}

/** Tries stronger forms until one is accepted: first a heavier mix, then, when the editor is already of that hue, also a larger step in lightness. The last form is used if none is. */
function firstThat<T>(from: number, accept: (value: T) => boolean, make: (weight: number, extra: number) => T): T {
  let value = make(from, 0);
  for (let extra = 0; extra <= 0.2; extra += 0.04) {
    for (let weight = from; weight <= 1.0001; weight += 0.1) {
      value = make(weight, extra);
      if (accept(value)) return value;
    }
  }
  return value;
}

function strongest(notice: string, surface: string, dark: boolean, word: boolean, from: number, accept: (color: string) => boolean): string {
  return firstThat(from, accept, (weight, extra) => tint(notice, surface, dark, word, weight, extra));
}

/** The mark on changed words: the theme's own, blended onto its line, when it differs from the line and is not much stronger than it; else derived. */
function mark(own: string | undefined, line: string, notice: string, surface: string, dark: boolean): string {
  const over = blend(own, line);
  if (over && distance(over, line) >= MIN_MARK && contrast(over, line) <= MAX_MARK_CONTRAST) return over;
  return strongest(notice, surface, dark, true, 0.6, (color) => distance(color, line) >= MIN_MARK);
}

/** The shadow keeps its transparency. It is always dark: a light shadow cannot be seen. */
function shadowOf(own: string | undefined, fallback: string): string {
  const parsed = parseColor(own);
  if (!parsed) return fallback;
  const [red, green, blue] = parsed.rgb;
  if (Math.max(red, green, blue) > 90) return fallback;
  const alpha = Math.max(parsed.alpha, parseColor(fallback)!.alpha);
  return toHex(parsed.rgb) + Math.round(alpha * 255).toString(16).padStart(2, "0");
}
