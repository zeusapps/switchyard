import { GraphLine } from "../../core/repository-types";

/** Fixed row height, in pixels. The virtual list needs it, and the lines of neighbouring rows meet at the row border. */
export const ROW_HEIGHT = 26;
export const LANE_WIDTH = 20;
export const NODE_RADIUS = 9;
/** Room left of lane 0's center and right of the last lane. */
export const GRAPH_PADDING = 14;
/** How much of the main view the graph column may take. Wider graphs are clipped with a fade. */
export const GRAPH_MAX_SHARE = 0.4;

/** Lane colors. They are mid tones that work on the light and the dark surface, and the initials in them use dark text. */
export const LANE_COLORS = ["#5aa9e6", "#e8875b", "#6fc47a", "#c08be0", "#e0be4a", "#e26d8a", "#47bfc0", "#9aa5ea", "#d99a5e", "#93cf63"] as const;

/** The columns of a packed line are 13 bits wide; the backend clamps a wider graph. */
export const MAX_COLUMN = 8191;

/** Packs a line the way the backend sends it. The interface only reads packed lines; this is for tests. */
export function packLine(from: number, to: number, color: number, dashed: boolean): GraphLine {
  return from | (to << 13) | ((color & 7) << 26) | (dashed ? 1 << 29 : 0);
}

export const lineFrom = (line: GraphLine): number => line & MAX_COLUMN;
export const lineTo = (line: GraphLine): number => (line >> 13) & MAX_COLUMN;
export const lineColor = (line: GraphLine): number => (line >> 26) & 7;
export const lineDashed = (line: GraphLine): boolean => (line & (1 << 29)) !== 0;

export function laneColor(color: number): string {
  return LANE_COLORS[((color % LANE_COLORS.length) + LANE_COLORS.length) % LANE_COLORS.length];
}

export function laneX(column: number): number {
  return GRAPH_PADDING + column * LANE_WIDTH;
}

export const ROW_CENTER = ROW_HEIGHT / 2;

/**
 * The path of a line that leaves a row's node level and ends at the next row's node level, which is one row height lower.
 * `shift` moves it up by one row (-1) for the lines that come from the row above, so that they end at this row's node level.
 * The curve is symmetric about the row border, so the two halves drawn by two rows meet there.
 */
export function linePath(line: GraphLine, shift: 0 | -1): string {
  const y1 = ROW_CENTER + shift * ROW_HEIGHT;
  const y2 = y1 + ROW_HEIGHT;
  const x1 = laneX(lineFrom(line));
  const x2 = laneX(lineTo(line));
  if (x1 === x2) return `M${x1} ${y1}V${y2}`;
  const middle = (y1 + y2) / 2;
  return `M${x1} ${y1}C${x1} ${middle} ${x2} ${middle} ${x2} ${y2}`;
}

/** The author's initials for a node: the first letters of the first and the last word, at most two. */
export function initials(name: string): string {
  const words = name
    .trim()
    .split(/[\s._-]+/u)
    .filter((word) => word.length > 0);
  if (words.length === 0) return "?";
  const first = Array.from(words[0])[0];
  const last = words.length > 1 ? Array.from(words[words.length - 1])[0] : "";
  return (first + last).toLocaleUpperCase();
}

/** The width in pixels that a graph with lanes up to `highestColumn` needs. */
export function graphWidth(highestColumn: number): number {
  return GRAPH_PADDING * 2 + Math.max(0, highestColumn) * LANE_WIDTH;
}
