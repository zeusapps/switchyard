import { ChangeDetectionStrategy, Component, computed, input } from "@angular/core";
import { copiesOf, effectOf, type Picture, type PictureSide } from "./integration-words";

const WIDTH = 240;
const BASE_X = 16;
const STEP = 32;
/** The two rows of dots and the two lines of names: each branch has a line of its own, so that names never cover each other. */
const ROW = [24, 48];
const LABEL = [11, 66];
/** More commits than this are drawn as this many dots; the name then says how many. */
const DOTS = 3;
const NAME_SHOWN = 20;
const CHARACTER = 6.6;
const LABEL_GAP = 6;

interface Dot {
  kind: "commit" | "merge" | "copy" | "replaced";
  side: number;
  x: number;
  y: number;
}

interface Line {
  side: number;
  d: string;
  kind: "solid" | "more" | "replaced" | "moved" | "stem";
}

interface Label {
  side: number;
  /** The line of names it stands on: 0 above the dots, 1 below. */
  line: number;
  x: number;
  width: number;
  y: number;
  text: string;
  full: string;
}

const at = (column: number) => BASE_X + STEP * column;

function labelOf(side: number, branch: PictureSide, tip: number): Label {
  const name = branch.name.length > NAME_SHOWN ? `${branch.name.slice(0, NAME_SHOWN - 1)}…` : branch.name;
  const text = branch.count > DOTS ? `${name} · ${branch.count} commits` : name;
  const width = text.length * CHARACTER;
  return { side, line: side, width, x: Math.max(2, Math.min(tip - width / 2, WIDTH - 2 - width)), y: LABEL[side], text, full: branch.name };
}

/** The shapes of a picture. The upper branch (side 0) has the first lane color, the lower one (side 1) the second. */
export function draw(picture: Picture): { dots: Dot[]; lines: Line[]; labels: Label[]; arrow: { side: number; d: string } | null } {
  const branches = [picture.top, picture.bottom];
  const mover = picture.mover === "top" ? 0 : 1;
  const other = 1 - mover;
  const effect = effectOf(picture);
  const dots: Dot[] = [];
  const lines: Line[] = [{ side: 0, d: `M2 ${ROW[0]}H${BASE_X}`, kind: "replaced" }];
  const drawn = branches.map((branch) => Math.min(branch.count, DOTS));
  // A branch without commits of its own is at the common commit, on the upper row.
  const tips = drawn.map((count, side) => ({ x: at(count), y: ROW[count === 0 ? 0 : side] }));

  /** A run of `count` dots on a row, from a starting point; dotted after the first when there are more commits than dots. */
  function run(side: number, row: number, from: { x: number; y: number }, firstColumn: number, branch: PictureSide, kind: Dot["kind"]): void {
    const count = Math.min(branch.count, DOTS);
    if (count === 0) return;
    const y = ROW[row];
    const first = at(firstColumn);
    const line = kind === "replaced" ? "replaced" : "solid";
    const to = from.y === y ? `M${from.x} ${y}H${first}` : `M${from.x} ${from.y}C${from.x + 16} ${from.y} ${from.x + 8} ${y} ${first} ${y}`;
    lines.push({ side, d: to, kind: line });
    for (let index = 0; index < count; index++) {
      const x = at(firstColumn + index);
      dots.push({ kind, side, x, y });
      if (index > 0) lines.push({ side, d: `M${x - STEP} ${y}H${x}`, kind: index === 1 && branch.count > DOTS ? "more" : line });
    }
  }

  const base = { x: BASE_X, y: ROW[0] };
  dots.push({ kind: "commit", side: 0, ...base });
  for (const side of [0, 1]) run(side, side, base, 1, branches[side], effect === "copy" && side === mover ? "replaced" : "commit");

  const labelTips = tips.map((tip) => ({ ...tip }));
  let arrow: { side: number; d: string } | null = null;
  if (effect === "move") {
    labelTips[mover] = { ...tips[other] };
    // The branch had no commit of its own: it was at the common commit, and the arrow goes from there to where it is now.
    const end = tips[other];
    const row = ROW[mover];
    const head = end.y > row ? end.y - 8 : end.y + 8;
    const back = end.y > row ? -4 : 4;
    arrow = { side: mover, d: `M${end.x - 4} ${head + back}L${end.x} ${head}L${end.x + 4} ${head + back}` };
    lines.push({ side: mover, d: `M${BASE_X + 9} ${row}H${end.x - 10}Q${end.x} ${row} ${end.x} ${head}`, kind: "moved" });
  } else if (effect === "join") {
    const column = Math.max(drawn[0], drawn[1]) + 1;
    const merge = { x: at(column), y: ROW[mover] };
    lines.push({ side: mover, d: `M${tips[mover].x} ${tips[mover].y}${tips[mover].y === merge.y ? `H${merge.x}` : `L${merge.x} ${merge.y}`}`, kind: "solid" });
    lines.push({ side: other, d: `M${tips[other].x} ${tips[other].y}H${merge.x - 20}Q${merge.x} ${tips[other].y} ${merge.x} ${merge.y}`, kind: "solid" });
    dots.push({ kind: "merge", side: mover, ...merge });
    labelTips[mover] = merge;
  } else if (effect === "copy") {
    const copies = { name: branches[mover].name, count: copiesOf(picture) };
    run(mover, other, tips[other], drawn[other] + 1, copies, "copy");
    // Only merge commits of its own: the branch ends at the other one's last commit.
    labelTips[mover] = copies.count === 0 ? { ...tips[other] } : { x: at(drawn[other] + Math.min(copies.count, DOTS)), y: ROW[other] };
  }

  // After a rebase the branch that moved counts the copies, not the commits it had.
  const counted = (side: number) => (effect === "copy" && side === mover ? { name: branches[side].name, count: copiesOf(picture) } : branches[side]);
  const labels = [0, 1].map((side) => labelOf(side, counted(side), labelTips[side].x));
  // A name whose dot is on the other row stands by that row when the other name leaves room for it (a copied branch is then read
  // on one straight line), moved aside a little if it still covers its dot; otherwise it stays on its own line, with a thin line.
  labelTips.forEach((tip, side) => {
    if (tip.y === ROW[side]) return;
    const label = labels[side];
    const beside = labels[1 - side];
    const after = Math.max(label.x, beside.x + beside.width + LABEL_GAP);
    const before = label.x + label.width + LABEL_GAP < beside.x;
    if (before || (after <= tip.x && after + label.width <= WIDTH - 2)) {
      if (!before) label.x = after;
      label.line = beside.line;
      label.y = beside.y;
    } else {
      lines.push({ side, d: `M${tip.x} ${side === 0 ? LABEL[0] + 3 : LABEL[1] - 10}V${tip.y + (side === 0 ? -8 : 8)}`, kind: "stem" });
    }
  });
  return { dots, lines, labels, arrow };
}

/** The picture of two branches, drawn like the graph's lanes and dots. It repeats what the words next to it say, so a screen reader skips it. */
@Component({
  selector: "app-history-picture",
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { "aria-hidden": "true", "[attr.data-action]": "picture().action" },
  template: `
    <svg viewBox="0 0 240 72" focusable="false">
      @for (line of shapes().lines; track $index) {
        <path [attr.class]="'line side-' + line.side + ' ' + line.kind" [attr.d]="line.d" />
      }
      @if (shapes().arrow; as arrow) {
        <path [attr.class]="'line arrow side-' + arrow.side" [attr.d]="arrow.d" />
      }
      @for (dot of shapes().dots; track $index) {
        <circle [attr.class]="'dot side-' + dot.side + ' ' + dot.kind" [attr.data-dot]="dot.kind" [attr.data-side]="dot.side" [attr.cx]="dot.x" [attr.cy]="dot.y" r="6" />
      }
      @for (label of shapes().labels; track label.side) {
        <text [attr.class]="'side-' + label.side" [attr.data-label]="label.side" [attr.x]="label.x" [attr.y]="label.y">{{ label.text }}<title>{{ label.full }}</title></text>
      }
    </svg>
  `,
  styles: `
    :host { display: block; width: 100%; max-width: 252px; aspect-ratio: 240 / 72; }
    svg { display: block; width: 100%; height: 100%; }
    .side-0 { --branch: var(--lane-0); --branch-text: var(--lane-text-0, var(--lane-0)); }
    .side-1 { --branch: var(--lane-1); --branch-text: var(--lane-text-1, var(--lane-1)); }
    .line { fill: none; stroke: var(--branch); stroke-width: 2; stroke-linecap: round; }
    .line.more { stroke-dasharray: 1 5; }
    .line.replaced { opacity: 0.45; stroke-dasharray: 3 4; }
    .line.moved { stroke-dasharray: 5 4; }
    .line.arrow { stroke-linejoin: round; }
    .line.stem { stroke-width: 1; stroke-dasharray: 2 2; }
    .dot { fill: var(--branch); stroke: var(--branch); stroke-width: 2; }
    .dot.replaced { opacity: 0.4; }
    .dot.copy { fill: var(--surface); stroke-dasharray: 3.2 2.1; }
    .dot.merge { fill: var(--surface); stroke-width: 3.5; }
    text { fill: var(--branch-text); font-size: 11px; font-weight: 600; }
  `,
})
export class HistoryPicture {
  readonly picture = input.required<Picture>();
  protected readonly shapes = computed(() => draw(this.picture()));
}
