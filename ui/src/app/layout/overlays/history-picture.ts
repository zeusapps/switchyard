import { ChangeDetectionStrategy, Component, computed, input } from "@angular/core";
import { textWidth } from "../graph/label-fit";
import { copiesOf, effectOf, type Picture, type PictureSide } from "./integration-words";

const WIDTH = 240;
const BASE_X = 16;
const STEP = 32;
/** The two rows of dots and the two lines of names: each branch has a line of its own, so that names never cover each other. */
const ROW = [24, 48];
const LABEL = [11, 66];
/** More commits than this are drawn as this many dots; the name then says how many. */
const DOTS = 3;
/** The room of one name with its count, and of each of two names that stand side by side. */
const LABEL_ROOM = WIDTH - 4;
const PAIR_WIDTH = (LABEL_ROOM - 6) / 2;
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
  x: number;
  width: number;
  y: number;
  text: string;
  full: string;
}

const at = (column: number) => BASE_X + STEP * column;

/** A guess of a text's width that errs to the wide side, so that a name is cut rather than run over the edge. */
const guess = (text: string) =>
  Array.from(text).reduce((sum, character) => sum + (/[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uf900-\uffef]/.test(character) ? 11 : /[MWmw@%]/.test(character) ? 10.5 : /[A-Z]/.test(character) ? 8 : CHARACTER), 0);
const widthOf = (text: string) => textWidth(text, guess);

/** The name, cut in the middle when it is wider than `room`: two long names mostly differ at their ends. */
function cut(name: string, room: number): string {
  const characters = Array.from(name);
  let text = name;
  for (let keep = characters.length - 1; widthOf(text) > room && keep > 1; keep--) {
    const end = Math.floor(keep / 2);
    text = `${characters.slice(0, keep - end).join("")}…${characters.slice(characters.length - end).join("")}`;
  }
  return text;
}

/** A branch's name at a dot, at most `room` wide with its count, which is never cut. */
function labelOf(side: number, branch: PictureSide, tip: number, room = LABEL_ROOM): Label {
  const count = branch.count > DOTS ? ` · ${branch.count} commits` : "";
  const text = cut(branch.name, room - widthOf(count)) + count;
  const width = widthOf(text);
  return { side, width, x: Math.max(2, Math.min(tip - width / 2, WIDTH - 2 - width)), y: LABEL[side], text, full: branch.name };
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
  function run(side: number, row: number, from: { x: number; y: number }, firstColumn: number, branch: PictureSide, kind: Dot["kind"], kept = 0): void {
    const count = Math.min(branch.count, DOTS);
    if (count === 0) return;
    const y = ROW[row];
    const first = at(firstColumn);
    const solid = (index: number) => kind !== "replaced" || index < kept;
    const line = solid(0) ? "solid" : "replaced";
    const to = from.y === y ? `M${from.x} ${y}H${first}` : `M${from.x} ${from.y}C${from.x + 16} ${from.y} ${from.x + 8} ${y} ${first} ${y}`;
    lines.push({ side, d: to, kind: line });
    for (let index = 0; index < count; index++) {
      const x = at(firstColumn + index);
      dots.push({ kind: solid(index) && kind === "replaced" ? "commit" : kind, side, x, y });
      if (index > 0) lines.push({ side, d: `M${x - STEP} ${y}H${x}`, kind: index === 1 && branch.count > DOTS ? "more" : solid(index) ? "solid" : "replaced" });
    }
  }

  const base = { x: BASE_X, y: ROW[0] };
  dots.push({ kind: "commit", side: 0, ...base });
  // The commits that git keeps come first on the branch that a rebase changes; only the ones after them are replaced.
  const keptDrawn = effect === "copy" ? Math.min(picture.kept, drawn[mover] - (copiesOf(picture) > 0 ? 1 : 0)) : 0;
  for (const side of [0, 1]) run(side, side, base, 1, branches[side], effect === "copy" && side === mover ? "replaced" : "commit", side === mover ? keptDrawn : 0);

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
    const copies = copiesOf(picture);
    // The copies follow the other branch's last commit, or the last commit that stays.
    const from = keptDrawn > 0 ? { x: at(keptDrawn), y: ROW[mover] } : tips[other];
    const first = (keptDrawn > 0 ? keptDrawn : drawn[other]) + 1;
    run(mover, other, from, first, { name: branches[mover].name, count: copies }, "copy");
    // Nothing is copied: the branch ends at the last commit that stays, or at the other branch's.
    labelTips[mover] = copies > 0 ? { x: at(first + Math.min(copies, DOTS) - 1), y: ROW[other] } : { ...from };
  }

  // After a rebase the branch that moved counts what it has then.
  const counted = (side: number) => (effect === "copy" && side === mover ? { name: branches[side].name, count: branches[side].count - picture.merges } : branches[side]);
  // Two branches that end on one dot have their names side by side at it, so that neither is read at an older commit.
  if (labelTips[0].x === labelTips[1].x && labelTips[0].y === labelTips[1].y && effect !== "none") {
    const tip = labelTips[0];
    const row = tip.y === ROW[0] ? 0 : 1;
    // Each name has half of the line, and more when the other one needs less than its half.
    const natural = [other, mover].map((side) => labelOf(side, counted(side), tip.x).width);
    const pair = [other, mover].map((side, index) => labelOf(side, counted(side), tip.x, Math.max(PAIR_WIDTH, LABEL_ROOM - LABEL_GAP - natural[1 - index])));
    const start = Math.max(2, Math.min(tip.x - (pair[0].width + LABEL_GAP + pair[1].width) / 2, WIDTH - 2 - pair[0].width - LABEL_GAP - pair[1].width));
    pair[0].x = start;
    pair[1].x = start + pair[0].width + LABEL_GAP;
    for (const label of pair) label.y = LABEL[row];
    return { dots, lines, labels: [...pair].sort((a, b) => a.side - b.side), arrow };
  }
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
