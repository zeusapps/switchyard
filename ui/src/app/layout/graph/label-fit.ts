import { Label } from "../../core/repository-types";

/** A label as the row shows it. `head` is the HEAD label of a detached head. */
export interface DisplayLabel {
  kind: Label["kind"] | "head";
  name: string;
  isHead: boolean;
  /** The upstream branch that shares this label. */
  upstream: string | null;
  /** A local label: the upstream's name when it is a branch of another name (a warning mark follows the name). */
  otherUpstream?: string | null;
}

const FONT = '600 11px system-ui, "Segoe UI", sans-serif';
const CHIP_PADDING = 14;
const ICON = 14;
const GAP = 4;
/** The width kept for the "+N" chip. */
export const MORE_WIDTH = 34;

let context: CanvasRenderingContext2D | null | undefined;
const widths = new Map<string, number>();

/** The width of a text in the labels' font (11px, semibold), measured; `estimate` stands in where nothing can measure. */
export function textWidth(text: string, estimate: (text: string) => number = (value) => value.length * 6.6): number {
  const cached = widths.get(text);
  if (cached !== undefined) return cached;
  // jsdom has no canvas and complains when asked for one, so tests use the estimate.
  context ??= typeof document === "undefined" || navigator.userAgent.includes("jsdom") ? null : (document.createElement("canvas").getContext("2d") ?? null);
  if (!context) return estimate(text);
  context.font = FONT;
  const measured = context.measureText(text).width;
  // A test environment without a canvas measures 0.
  if (!(measured > 0)) return estimate(text);
  if (widths.size > 5000) widths.clear();
  widths.set(text, measured);
  return measured;
}

export function chipWidth(label: DisplayLabel): number {
  return CHIP_PADDING + ICON * ((label.upstream ? 2 : 1) + (label.otherUpstream ? 1 : 0)) + textWidth(label.name) + GAP;
}

/** How many labels are shown in `available` pixels: all of them when they fit, otherwise as many as fit beside the "+N" chip, and at least one. */
export function visibleCount(labels: readonly DisplayLabel[], available: number): number {
  let total = 0;
  for (const label of labels) total += chipWidth(label);
  if (total <= available) return labels.length;
  let used = MORE_WIDTH;
  let count = 0;
  for (const label of labels) {
    used += chipWidth(label);
    if (used > available) break;
    count++;
  }
  return Math.max(1, count);
}
