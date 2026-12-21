import { ChangeDetectionStrategy, Component, computed, effect, input, output, untracked } from "@angular/core";
import { GraphLine, WorkingTreeStatus } from "../../core/repository-types";
import { MenuItem } from "../../shared/menu-target";
import type { MenuTarget } from "../../state/with-overlay";
import { RowView } from "../../state/with-graph";
import { ROW_CENTER, ROW_HEIGHT, MERGE_NODE_RADIUS, NODE_RADIUS, NODE_RING_WIDTH, STASH_NODE_RADIUS, drawingOrder, pictureBox, initials, type PictureFor, laneColor, lineFrom, laneX, lineColor, lineDashed, linePath, lineTo } from "./graph-geometry";
import { DisplayLabel, visibleCount } from "./label-fit";

/** The dull color of stash and uncommitted-changes lines and nodes. It is not one of the lane colors. */
export const DULL_COLOR = "var(--muted)";

export interface OverflowHover {
  labels: DisplayLabel[];
  /** Where the "+N" chip is, in window coordinates. */
  x: number;
  /** The bottom and the top of the chip. */
  y: number;
  top: number;
}

const DATE_FORMAT = new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

const COMPACT_DATE_FORMAT = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

/** One row of the graph: the labels, the lanes, the date and the message. Also draws the uncommitted-changes row when `wip` is set. */
@Component({
  selector: "app-graph-row",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MenuItem],
  templateUrl: "./graph-row.html",
  styleUrl: "./graph-row.scss",
  host: {
    role: "option",
    "[attr.aria-selected]": "selected()",
    "[attr.aria-label]": "wip() ? 'Uncommitted changes' : null",
    "[class.selected]": "selected()",
    "[class.match]": "match()",
    "[class.stash]": "view()?.row?.kind === 'stash'",
    "[class.wip]": "!!wip()",
    "[class.placeholder]": "!wip() && !view()",
    "[attr.aria-busy]": "!wip() && !view() ? true : null",
    "[attr.data-kind]": "wip() ? 'wip' : (view()?.row?.kind ?? null)",
    "[id]": "wip() ? 'row-wip' : view() ? 'row-' + view()!.row.hash : null",
    "(click)": "select.emit($event)",
  },
})
export class GraphRow {
  /** The row's data, or undefined while its page is being fetched. */
  readonly view = input<RowView | undefined>(undefined);
  /** Set for the uncommitted-changes row. */
  readonly wip = input<WorkingTreeStatus | null>(null);
  /** There is no dashed connector when the repository has no HEAD yet. */
  readonly wipHasHead = input(true);
  /** For the uncommitted-changes row and the rows below it: the lane of the HEAD commit, which the dashed line follows. */
  readonly wipColumn = input(0);
  /** "through" for rows between the WIP row and the HEAD commit, "end" for the HEAD commit's row. */
  readonly wipLink = input<"through" | "end" | null>(null);
  /** Gives the address of a person's picture, or null while pictures are off. */
  readonly pictureFor = input<PictureFor | null>(null);
  /** The email whose picture this row's node needs. */
  readonly pictureWanted = output<string>();
  readonly selected = input(false);
  /** This row is the second side of the current comparison. */
  readonly comparison = input(false);
  /** The commit matches the search. */
  readonly match = input(false);
  /** A narrow list shows the date without the year. */
  readonly compactDate = input(false);
  /** The width of the labels column in pixels. */
  readonly labelsWidth = input(220);
  /** The width of the lanes in pixels, for the drawing. The column may be narrower and clips it. */
  readonly lanesWidth = input(60);

  /** The name of the local branch whose label is highlighted for a moment (it was just checked out). */
  readonly flash = input<string | null>(null);

  readonly select = output<MouseEvent>();
  /** A double-click on the commit's dot. */
  readonly nodeDoubleClick = output<MouseEvent>();
  readonly overflowHover = output<OverflowHover | null>();
  /** A double-click on a branch label: the row's owner checks that branch out. */
  readonly checkout = output<DisplayLabel>();

  protected readonly rowHeight = ROW_HEIGHT;
  protected readonly radius = NODE_RADIUS;
  protected readonly stashRadius = STASH_NODE_RADIUS;
  protected readonly ringWidth = NODE_RING_WIDTH;
  protected readonly mergeRadius = MERGE_NODE_RADIUS;
  protected readonly center = ROW_CENTER;
  protected readonly dull = DULL_COLOR;

  protected readonly labels = computed<DisplayLabel[]>(() => {
    const row = this.view()?.row;
    if (!row) return [];
    const list: DisplayLabel[] = row.isDetachedHead ? [{ kind: "head", name: "HEAD", isHead: true, upstream: null }] : [];
    return [...list, ...row.labels.map((label) => ({ kind: label.kind, name: label.name, isHead: label.isHead, upstream: label.upstream, otherUpstream: label.otherUpstream ?? null }))];
  });

  protected readonly shown = computed(() => {
    const labels = this.labels();
    const available = this.labelsWidth() - 2 * 8 - 10;
    return labels.slice(0, visibleCount(labels, available));
  });

  /** The menu of a label is the menu of what it names, not of the commit. A detached HEAD label has no menu of its own. */
  protected labelTarget(label: DisplayLabel): MenuTarget | null {
    const row = this.view()?.row;
    if (!row) return null;
    if (label.kind === "head") return { kind: "commit", row };
    return { kind: "reference", row: { hash: row.hash, title: label.name, kind: label.kind === "remote" ? "remote-branch" : label.kind } };
  }

  protected checkoutLabel(label: DisplayLabel): void {
    if (label.kind === "local" || label.kind === "remote") this.checkout.emit(label);
  }

  protected readonly hiddenCount = computed(() => this.labels().length - this.shown().length);
  protected readonly moreText = computed(() => `${this.hiddenCount()} more: ${this.labels().map((label) => label.name).join(", ")}`);

  protected readonly node = computed(() => {
    const layout = this.view()?.layout;
    return layout ? { x: laneX(layout.column), color: layout.color } : null;
  });

  constructor() {
    // Only a commit node that is drawn asks for its author's picture, so a long history asks about the people of the rows on screen.
    effect(() => {
      const email = this.pictureEmail();
      // A new `pictureFor` runs this again when pictures are turned back on.
      if (email && this.pictureFor()) untracked(() => this.pictureWanted.emit(email));
    });
  }

  /** The author whose picture the node shows. A merge node, a stash node and the uncommitted-changes row have none. */
  private readonly pictureEmail = computed(() => {
    const row = this.view()?.row;
    return row && row.kind === "commit" && !this.merge() ? row.authorEmail : "";
  });
  /** The picture to draw in the commit node, or null for initials. */
  protected readonly picture = computed(() => {
    const email = this.pictureEmail();
    const src = email ? this.pictureFor()?.(email) ?? null : null;
    const at = this.node();
    if (!src || !at) return null;
    return { src, ...pictureBox(at.x, this.center, src.startsWith("agent-pictures/")), agent: src.startsWith("agent-pictures/") };
  });
  protected readonly clipId = computed(() => `picture-${this.view()?.row.hash ?? ""}`);

  protected readonly stash = computed(() => this.view()?.row.kind === 'stash');
  /** A merge commit has a line to each of its parents, and every one of them leaves the node's own column. */
  protected readonly merge = computed(() => {
    const layout = this.view()?.layout;
    return !!layout && !this.stash() && layout.lines.filter((line) => lineFrom(line) === layout.column).length > 1;
  });
  protected readonly nodeColor = computed(() => (this.stash() ? DULL_COLOR : laneColor(this.node()?.color ?? 0)));
  protected readonly initialsColor = computed(() => `var(--lane-ink-${this.node()?.color ?? 0}, #0f1d26)`);
  protected readonly initialsText = computed(() => initials(this.view()?.row.authorName ?? ""));
  protected readonly nodeTitle = computed(() => {
    const row = this.view()?.row;
    if (!row) return "";
    return row.kind === "stash" ? `${row.stashName ?? "stash"} · ${row.hash.slice(0, 7)}` : `${row.authorName} · ${row.hash.slice(0, 7)}`;
  });
  protected readonly date = computed(() => {
    const row = this.view()?.row;
    return row ? (this.compactDate() ? COMPACT_DATE_FORMAT : DATE_FORMAT).format(new Date(row.authorTime)) : "";
  });

  protected readonly wipX = computed(() => laneX(this.wipColumn()));

  /** The lines that come from the row above and the ones that go down, in drawing order. */
  protected readonly linesAbove = computed(() => drawingOrder(this.view()?.above ?? []));
  protected readonly linesBelow = computed(() => drawingOrder(this.view()?.layout.lines ?? []));

  /** A line from the row above ends at this row's node when it ends in the node's column; one that goes down ends at the next row's node. */
  protected path(line: GraphLine, shift: 0 | -1): string {
    const view = this.view();
    const nodeColumn = shift === -1 ? view?.layout.column : view?.nextColumn;
    return linePath(line, shift, nodeColumn === lineTo(line));
  }

  protected stroke(line: GraphLine): string {
    return lineDashed(line) ? DULL_COLOR : laneColor(lineColor(line));
  }

  protected dash(line: GraphLine): string | null {
    return lineDashed(line) ? "3 3" : null;
  }

  protected hoverMore(event: MouseEvent | FocusEvent): void {
    const target = event.currentTarget as HTMLElement;
    const box = target.getBoundingClientRect();
    this.overflowHover.emit({ labels: this.labels(), x: box.left, y: box.bottom, top: box.top });
  }
}
