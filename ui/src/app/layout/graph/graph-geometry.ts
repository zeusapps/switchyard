import { GraphLine } from "../../core/repository-types";

/** Fixed row height, in pixels. The virtual list needs it, and the lines of neighbouring rows meet at the row border. */
export const ROW_HEIGHT = 26;
export const LANE_WIDTH = 20;
/** A commit node is 20 px across. */
export const NODE_RADIUS = 10;
/** The ring of a node with a picture, in the lane's color. */
export const NODE_RING_WIDTH = 1.5;
/** The built-in picture of an agent sits this far inside the node, on a neutral background. */
export const AGENT_PICTURE_INSET = 3;
/** The node of a stash keeps the size it had before commit nodes grew. */
export const STASH_NODE_RADIUS = 9;
/** The node of a merge commit is smaller and has no initials. */
export const MERGE_NODE_RADIUS = 5;
/** Room left of lane 0's center and right of the last lane. */
export const GRAPH_PADDING = 14;
/** How much of the main view the graph column may take. Wider graphs are clipped with a fade. */
export const GRAPH_MAX_SHARE = 0.4;

/** The backend gives each lane one of eight colors (three bits). They are the custom properties `--lane-0` to `--lane-7`, so a color theme can replace them. */
export const LANE_COUNT = 8;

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
  return `var(--lane-${((color % LANE_COUNT) + LANE_COUNT) % LANE_COUNT})`;
}

export function laneX(column: number): number {
  return GRAPH_PADDING + column * LANE_WIDTH;
}

export const ROW_CENTER = ROW_HEIGHT / 2;

/** The radius of the corner of a line that changes column. It is cut down where the row or the distance between the lanes is smaller. */
export const CORNER_RADIUS = 12;

/**
 * The path of a line that leaves a row's node level and ends at the next row's node level, which is one row height lower.
 * `shift` moves it up by one row (-1) for the lines that come from the row above, so that they end at this row's node level.
 * Both rows draw the whole path and the row's box clips it, so the two halves meet at the row border as long as the two rows
 * choose the same shape. They do, because `intoNode` is a fact of the data that both rows know.
 *
 * A line that stays in its column is straight. A line that changes column has one rounded corner and two straight runs, one
 * along the row and one along a lane, like GitKraken draws it. The layout only ever starts such a line at the node of its
 * row (lanes are never shifted sideways), so the rule is about the lower end:
 * - It leaves the node (the default): along the node's row to the target lane, the corner, then down that lane. A merge
 *   commit and the lines of an octopus merge are drawn this way.
 * - It reaches a node (`intoNode`, and the target lane is left of the start): down the starting lane, the corner, then along
 *   the next row into that node. This is where a branch starts, at the commit its first commit was made on.
 * - A line that goes right into a node is also drawn as leaving, so that a merge keeps its look when its second parent
 *   is the next row. A lane shift without any node does not occur; it would be drawn as a leaving line.
 *
 * The radius never exceeds half a row or the horizontal distance between the lanes.
 */
export function linePath(line: GraphLine, shift: 0 | -1, intoNode = false, radius = CORNER_RADIUS): string {
  const y1 = ROW_CENTER + shift * ROW_HEIGHT;
  const y2 = y1 + ROW_HEIGHT;
  const x1 = laneX(lineFrom(line));
  const x2 = laneX(lineTo(line));
  if (x1 === x2) return `M${x1} ${y1}V${y2}`;
  const direction = x2 > x1 ? 1 : -1;
  const r = Math.min(radius, ROW_HEIGHT / 2, Math.abs(x2 - x1));
  if (intoNode && direction < 0) {
    return `M${x1} ${y1}V${y2 - r}A${r} ${r} 0 0 1 ${x1 - r} ${y2}H${x2}`;
  }
  return `M${x1} ${y1}H${x2 - direction * r}A${r} ${r} 0 0 ${direction > 0 ? 1 : 0} ${x2} ${y1 + r}V${y2}`;
}

/**
 * The lines in drawing order: the ones that travel farthest first. Lines that share a run along a row (an octopus merge, or
 * several branches that end in one commit) then show the nearest one's color on the shared part and branch off like a tree.
 */
export function drawingOrder(lines: readonly GraphLine[]): GraphLine[] {
  return [...lines].sort((a, b) => Math.abs(lineTo(b) - lineFrom(b)) - Math.abs(lineTo(a) - lineFrom(a)));
}

/**
 * Where a node with a picture draws it: the picture's box (a square that the circle clips) and the ring on top of it. The ring lies inside
 * the node's circle, so the node stays 20 px across. A built-in agent picture is smaller, with a neutral background around it.
 */
export function pictureBox(cx: number, cy: number, agent: boolean): { x: number; y: number; size: number; ringRadius: number } {
  const inset = agent ? AGENT_PICTURE_INSET : 0;
  return { x: cx - NODE_RADIUS + inset, y: cy - NODE_RADIUS + inset, size: 2 * (NODE_RADIUS - inset), ringRadius: NODE_RADIUS - NODE_RING_WIDTH / 2 };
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

/** Gives the address of a person's picture, or null when they show initials. */
export type PictureFor = (email: string) => string | null;
