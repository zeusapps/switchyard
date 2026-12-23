/**
 * The one table of text colors and the backgrounds they are drawn on. The mapping of a theme corrects each text color against every
 * background in its row, and the contrast tests (Switchyard's own colors and every theme) check the same rows. A text color that is
 * used on a new background belongs in this table first; a color with its own opacity could not be corrected here, so none has one.
 */

/** The properties that make up a theme. */
export const BACKGROUND_PROPERTIES = [
  "page",
  "surface",
  "surface-subtle",
  "surface-muted",
  "hover",
  "accent-bg",
  "warning-bg",
  "danger-bg",
  "diff-context",
  "diff-added",
  "diff-removed",
  "diff-word-added",
  "diff-word-removed",
] as const;

export type BackgroundProperty = typeof BACKGROUND_PROPERTIES[number];

const NEUTRAL: readonly BackgroundProperty[] = ["page", "surface", "surface-subtle", "surface-muted", "hover"];
/** A selected row, and the three kinds of code line. */
const SELECTED_AND_LINES: readonly BackgroundProperty[] = ["accent-bg", "diff-context", "diff-added", "diff-removed"];
/** Only the code itself and rendered Markdown draw text on the marks of changed words. */
const WORDS: readonly BackgroundProperty[] = ["diff-word-added", "diff-word-removed"];

export const TEXT_ON = {
  text: [...NEUTRAL, ...SELECTED_AND_LINES, ...WORDS, "warning-bg", "danger-bg"],
  ink: [...NEUTRAL, ...SELECTED_AND_LINES, ...WORDS, "warning-bg", "danger-bg"],
  "text-secondary": [...NEUTRAL, ...SELECTED_AND_LINES, "warning-bg", "danger-bg"],
  muted: [...NEUTRAL, ...SELECTED_AND_LINES, "warning-bg", "danger-bg"],
  accent: [...NEUTRAL, "accent-bg"],
  success: [...NEUTRAL, ...SELECTED_AND_LINES],
  warning: [...NEUTRAL, "accent-bg", "warning-bg"],
  danger: [...NEUTRAL, ...SELECTED_AND_LINES, "danger-bg"],
} as const satisfies Record<string, readonly BackgroundProperty[]>;

export type TextProperty = keyof typeof TEXT_ON;

/** The minimum contrast of text (WCAG AA for ordinary text). */
export const TEXT_CONTRAST = 4.5;

/** The minimum contrast of a line or a node of the graph against the rows it is drawn on (WCAG for graphics). */
export const LANE_CONTRAST = 3;

/** The rows of the graph that lane colors are drawn on: normal, hovered and selected. */
export const LANE_ON: readonly BackgroundProperty[] = ["page", "hover", "accent-bg", "warning-bg"];

export const LANE_COUNT = 8;

/** The backgrounds that the project name of a group stands on in its lane color (`lane-text-0` to `lane-text-7`): the group's frame, and the frame while it is dragged. */
export const LANE_TEXT_ON: readonly BackgroundProperty[] = ["surface-subtle", "surface-muted"];
export const TEXT_PROPERTIES = Object.keys(TEXT_ON) as TextProperty[];

/** The properties that are neither a text color nor a background to put text on. */
export const OTHER_PROPERTIES = ["border", "warning-border", "danger-border", "shadow"] as const;

export const LANE_PROPERTIES = Array.from({ length: LANE_COUNT }, (_, index) => [`lane-${index}`, `lane-ink-${index}`, `lane-text-${index}`]).flat();

export const ALL_PROPERTIES: readonly string[] = [...BACKGROUND_PROPERTIES, ...TEXT_PROPERTIES, ...OTHER_PROPERTIES, ...LANE_PROPERTIES];
