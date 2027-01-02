import { CdkVirtualScrollViewport, ScrollingModule } from "@angular/cdk/scrolling";
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, signal, untracked, viewChild } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { WorkingTreeStatus } from "../../core/repository-types";
import { ResizeHandle } from "../../shared/resize-handle/resize-handle";
import { MenuItem } from "../../shared/menu-target";
import { AppStore } from "../../state/app.store";
import { mainModifier } from "../../shared/platform";
import { DEFAULT_LABELS_WIDTH } from "../../state/with-preferences";
import { Comparison, GraphData, Selection, rowAt } from "../../state/with-graph";
import { GRAPH_MAX_SHARE, ROW_HEIGHT, graphWidth, lineFrom, lineTo } from "./graph-geometry";
import { RefActions } from "../overlays/ref-actions";
import { KeyWords } from "../keyboard/keycaps";
import { DisplayLabel } from "./label-fit";
import { GraphRow, OverflowHover } from "./graph-row";

export const DATE_WIDTH = 150;
/** In a narrow list the date drops the year and gets less room. */
export const COMPACT_DATE_WIDTH = 118;
export const COMPACT_BELOW = 640;
/** The message keeps at least this much room. The labels column gives way first, then the date is shortened. */
export const MESSAGE_MIN = 160;
/** The least the labels column is narrowed to for the message's sake. The user's own minimum is the larger LABELS_MIN. */
export const LABELS_FLOOR = 60;
export const LABELS_MIN = 100;
const POPOVER_WIDTH = 360;

/** The graph of one repository: the header, the virtual list of rows and the keyboard. Data comes from the store. */
@Component({
  selector: "app-graph-view",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MenuItem, ScrollingModule, GraphRow, ResizeHandle, KeyWords],
  templateUrl: "./graph-view.html",
  styleUrl: "./graph-view.scss",
  host: { "(document:keydown.escape)": "dismissPopover()" },
})
export class GraphView {
  readonly repositoryId = input.required<string>();

  protected readonly store = inject(AppStore);
  private readonly refActions = inject(RefActions);
  private readonly viewport = viewChild(CdkVirtualScrollViewport);

  protected readonly rowHeight = ROW_HEIGHT;
  protected readonly data = computed<GraphData | undefined>(() => this.store.graphs()[this.repositoryId()]);
  protected readonly status = computed<WorkingTreeStatus | undefined>(() => this.store.statuses()[this.repositoryId()]);
  protected readonly selection = computed<Selection | null>(() => this.store.selections()[this.repositoryId()] ?? null);
  protected readonly comparison = computed<Comparison | undefined>(() => this.store.comparisons()[this.repositoryId()]);
  protected readonly workingTreeSelected = computed(() => this.store.workingTreeSelected()[this.repositoryId()] ?? false);
  /** The uncommitted changes row is what was chosen first: alone, or as a side of a comparison. The keys go on from it. */
  protected readonly onWorkingTree = computed(() => this.workingTreeSelected() || this.comparison()?.working === "first");
  /** The uncommitted changes row is the second side of the comparison. */
  protected readonly workingTreeCompared = computed(() => this.comparison()?.working === "second");
  protected readonly wip = computed(() => {
    const status = this.status();
    return status?.hasChanges ? status : null;
  });
  /** 1 when the uncommitted-changes row is the first item of the list, which moves every commit down by one. */
  protected readonly offset = computed(() => (this.wip() ? 1 : 0));
  /** The row index of each list item. The uncommitted-changes row is -1. */
  protected readonly items = computed(() => {
    const count = this.data()?.rowCount ?? 0;
    const offset = this.offset();
    const items = new Array<number>(count + offset);
    for (let item = 0; item < items.length; item++) items[item] = item - offset;
    return items;
  });

  /** The items that are in the document, as the list reports them. */
  protected readonly range = signal({ start: 0, end: 0 });
  protected readonly width = signal(0);
  private readonly scrollbar = signal(0);
  protected readonly scrollbarWidth = this.scrollbar.asReadonly();
  protected readonly overflow = signal<OverflowHover | null>(null);

  private readonly searchBox = viewChild<ElementRef<HTMLInputElement>>("searchBox");
  protected readonly search = computed(() => this.store.searches()[this.repositoryId()] ?? null);
  /** The matching rows, for the snapshot that is shown. Rows found in another snapshot are not shown until the search ran again. */
  protected readonly matches = computed(() => {
    const search = this.search();
    return search && search.searched !== null && search.version === this.data()?.version ? new Set(search.rows) : new Set<number>();
  });
  /** What the search says about its result. */
  protected readonly searchText = computed(() => {
    const search = this.search();
    if (!search || search.searched === null) return search?.searching ? "Searching" : "";
    if (search.text !== search.searched || search.searching) return "Searching";
    if (search.count === 0) return "Nothing found";
    const at = this.selection() ? search.rows.indexOf(this.selection()!.index) : -1;
    return at >= 0 ? `${at + 1} of ${search.count}` : `${search.count} ${search.count === 1 ? "match" : "matches"}`;
  });

  /** Where the "+N" list opens: below the chip, above it when there is no room below, and always inside the window. */
  protected readonly popover = computed(() => {
    const hover = this.overflow();
    if (!hover) return null;
    const margin = 8;
    const height = Math.min(window.innerHeight - 2 * margin, 14 + hover.labels.length * 21);
    const below = hover.y + 4;
    const top = below + height <= window.innerHeight - margin ? below : Math.max(margin, hover.top - 4 - height);
    const left = Math.max(margin, Math.min(hover.x, window.innerWidth - POPOVER_WIDTH - margin));
    return { left, top, maxHeight: window.innerHeight - 2 * margin };
  });

  protected readonly compactDate = computed(() => this.width() > 0 && this.width() < COMPACT_BELOW);
  protected readonly dateWidth = computed(() => (this.compactDate() ? COMPACT_DATE_WIDTH : DATE_WIDTH));
  /** The highest lane that the rows on screen use. */
  private readonly highestColumn = computed(() => {
    const data = this.data();
    if (!data) return 0;
    const { start, end } = this.range();
    const wip = !!this.wip();
    let highest = 0;
    for (let item = Math.max(0, start); item <= end; item++) {
      const index = this.items()[item];
      if (index === undefined) break;
      const view = rowAt(data, index, wip);
      if (!view) continue;
      highest = Math.max(highest, view.layout.column);
      for (const line of view.layout.lines) highest = Math.max(highest, lineFrom(line), lineTo(line));
      for (const line of view.above) highest = Math.max(highest, lineFrom(line), lineTo(line));
    }
    return highest;
  });

  protected readonly neededLanes = computed(() => graphWidth(this.highestColumn()));
  protected readonly graphColumn = computed(() => Math.min(this.neededLanes(), Math.floor(this.width() * GRAPH_MAX_SHARE) || this.neededLanes()));
  protected readonly clipped = computed(() => this.neededLanes() > this.graphColumn());

  protected readonly minLabels = computed(() => Math.min(LABELS_MIN, this.maxLabels()));

  /** What the labels column may take: half of the list, and never so much that the message has less than its minimum. */
  protected readonly maxLabels = computed(() => {
    const width = this.width();
    if (width === 0) return 4000;
    return Math.max(LABELS_FLOOR, Math.min(Math.floor(width * 0.5), width - this.graphColumn() - this.dateWidth() - MESSAGE_MIN));
  });
  protected readonly labelsWidth = computed(() => Math.min(Math.max(this.store.labelsWidth(), Math.min(LABELS_MIN, this.maxLabels())), this.maxLabels()));
  protected readonly columns = computed(() => `${this.labelsWidth()}px ${this.graphColumn()}px ${this.dateWidth()}px minmax(0, 1fr)`);
  /** The lane of the HEAD commit's row, which the uncommitted-changes row's dashed line follows. */
  protected readonly wipColumn = computed(() => this.data()?.headColumn ?? 0);

  protected readonly activeDescendant = computed(() => {
    if (this.onWorkingTree() && this.wip()) return "row-wip";
    const hash = this.selection()?.hash;
    return hash ? `row-${hash}` : null;
  });

  private gone = false;

  constructor() {
    const destroyed = inject(DestroyRef);
    destroyed.onDestroy(() => (this.gone = true));

    afterNextRender(() => {
      const viewport = this.viewport();
      if (!viewport) return;
      viewport.renderedRangeStream.pipe(takeUntilDestroyed(destroyed)).subscribe((range) => this.range.set(range));
      const element = viewport.elementRef.nativeElement;
      // The place of this tab: the commit row at the top of the list.
      viewport.elementScrolled().pipe(takeUntilDestroyed(destroyed)).subscribe(() => this.writePlace());
      this.restorePlace();
      const observer = new ResizeObserver(() => {
        // The list measures itself at start and when the window resizes. It is hidden until the first rows arrive, so it measures again here.
        viewport.checkViewportSize();
        this.width.set(element.clientWidth);
        this.scrollbar.set(element.offsetWidth - element.clientWidth);
      });
      observer.observe(element);
      destroyed.onDestroy(() => observer.disconnect());
    });

    // Fetch the pages of the rows that are in the document. A new snapshot drops the pages, and this runs again for the new first page.
    effect(() => {
      const data = this.data();
      const { start, end } = this.range();
      const offset = this.offset();
      if (data?.status !== "ready") return;
      untracked(() => void this.store.ensureRows(this.repositoryId(), start - offset, end - offset).then(() => this.writePlace()));
    });

    // The backend asked for a scroll: a new snapshot moved the commit at the top, or the sidebar or the search picked a row.
    let handled: number | undefined;
    effect(() => {
      const request = this.store.scrollRequests()[this.repositoryId()];
      if (handled === undefined) {
        // A request that was made before this view was created is not this view's to carry out.
        handled = request?.token ?? 0;
        return;
      }
      if (!request || request.token === handled) return;
      handled = request.token;
      untracked(() => (request.mode === "top" ? this.scrollTo(request.index + this.offset()) : this.reveal(request.index + this.offset())));
    });

    // The uncommitted-changes row appears or goes away above the commits. The commit at the top stays at the top.
    let before: number | undefined;
    effect(() => {
      const offset = this.offset();
      if (before === undefined || offset === before) {
        before = offset;
        return;
      }
      const step = (offset - before) * ROW_HEIGHT;
      before = offset;
      untracked(() => {
        const viewport = this.viewport();
        if (viewport && viewport.measureScrollOffset() > 0) viewport.scrollToOffset(Math.max(0, viewport.measureScrollOffset() + step));
      });
    });

    // Bring the selected row into view when a different commit gets selected: by keyboard, or through a parent in the details panel.
    // A new snapshot that only moves the selected commit's row does not scroll, so the user keeps their place.
    // The uncommitted changes row is above everything, so selecting it scrolls to the top.
    effect(() => {
      if (this.workingTreeSelected() && this.wip()) untracked(() => this.reveal(0));
    });
    const selectedHash = computed(() => this.selection()?.hash ?? null);
    // A graph view that is made for a tab that has a place shows that place and does not jump to the selection.
    let first: boolean | undefined;
    effect(() => {
      const hash = selectedHash();
      const skip = first ?? untracked(() => !!this.store.places()[this.repositoryId()]);
      first = false;
      if (!hash || skip) return;
      untracked(() => {
        const selection = this.selection();
        if (selection) this.reveal(selection.index + this.offset());
      });
    });
  }

  protected viewFor(index: number) {
    return rowAt(this.data(), index, !!this.wip());
  }

  protected trackItem(_: number, row: number): number {
    return row;
  }

  protected linkFor(index: number): "through" | "end" | null {
    const headRow = this.data()?.headRow;
    if (!this.wip() || headRow === null || headRow === undefined) return null;
    return index < headRow ? "through" : index === headRow ? "end" : null;
  }

  protected commitTarget(index: number) {
    if (index < 0) return { kind: "uncommitted" as const };
    const row = this.viewFor(index)?.row;
    return row ? { kind: "commit" as const, row } : null;
  }

  protected readonly flashed = computed(() => this.store.flashedBranch()[this.repositoryId()] ?? null);

  /**
   * Double-clicking a commit's dot acts on the commit's local branches: one is checked out like its label, several open the menu to
   * choose from, none does nothing (the commit is selected by the first click).
   */
  protected checkoutNode(index: number, event: MouseEvent): void {
    const row = this.viewFor(index)?.row;
    if (!row || row.kind !== "commit") return;
    const names = row.labels.filter((label) => label.kind === "local").map((label) => label.name);
    if (names.length === 1) this.refActions.checkout("local", names[0], row.hash);
    else if (names.length > 1) this.store.showMenu({ kind: "branches", hash: row.hash, names }, event.clientX, event.clientY);
  }

  /** Double-clicking a branch label checks the branch out. The row was selected by the first click. */
  protected checkoutLabel(index: number, label: DisplayLabel): void {
    const row = this.viewFor(index)?.row;
    if (row && (label.kind === "local" || label.kind === "remote")) this.refActions.checkout(label.kind === "remote" ? "remote-branch" : "local", label.name, row.hash);
  }

  /** The row is marked as the selection: the side of a comparison that was chosen first. */
  protected isSelected(index: number): boolean {
    if (index < 0) return this.onWorkingTree();
    return this.comparison()?.working !== "first" && this.selection()?.index === index;
  }

  /** The row is marked as the second side of the comparison. */
  protected isCompared(index: number): boolean {
    const comparison = this.comparison();
    if (index < 0) return this.workingTreeCompared();
    if (comparison?.working) return comparison.working === "first" && this.selection()?.index === index;
    return comparison?.index === index;
  }

  protected select(index: number, event?: MouseEvent): void {
    if (event && mainModifier(event)) void this.store.compareWith(this.repositoryId(), index);
    else void this.store.selectIndex(this.repositoryId(), index);
  }

  /** The list of a row's labels, which hovering shows, closes on Escape as any popover does. */
  protected dismissPopover(): void {
    if (!this.store.overlay()) this.overflow.set(null);
  }

  protected selectWorkingTree(event?: MouseEvent): void {
    if (event && mainModifier(event)) this.store.compareWorking(this.repositoryId());
    else this.store.selectWorkingTree(this.repositoryId());
  }

  protected setLabelsWidth(width: number): void {
    this.store.setLabelsWidth(width);
  }

  protected resetLabelsWidth(): void {
    this.store.setLabelsWidth(DEFAULT_LABELS_WIDTH);
  }

  protected retry(): void {
    this.store.retryRead(this.repositoryId());
  }

  protected keydown(event: KeyboardEvent): void {
    const data = this.data();
    if (!data || event.ctrlKey || event.metaKey || event.altKey) return;
    if (data.rowCount === 0) {
      if (!this.wip() || this.workingTreeSelected()) return;
      if (event.key === "ArrowUp" || event.key === "ArrowDown" || event.key === "Home") {
        return this.selectKey(event, () => this.selectWorkingTree());
      }
      return;
    }
    const onWip = this.onWorkingTree() && !!this.wip();
    const current = onWip ? -1 : (this.selection()?.index ?? -1);
    const page = Math.max(1, Math.floor((this.viewport()?.getViewportSize() ?? 0) / ROW_HEIGHT) - 1);
    let next: number;
    switch (event.key) {
      case "ArrowDown":
        next = current + 1;
        break;
      case "ArrowUp":
        // From the first commit the selection goes up onto the uncommitted changes row.
        if (this.wip() && current === 0) return this.selectKey(event, () => this.selectWorkingTree());
        if (onWip) return this.selectKey(event, () => undefined);
        next = current < 0 ? 0 : current - 1;
        break;
      case "PageDown":
        next = current < 0 ? page - 1 : current + page;
        break;
      case "PageUp":
        next = current < 0 ? 0 : current - page;
        break;
      case "Home":
        if (this.wip()) return this.selectKey(event, () => this.selectWorkingTree());
        next = 0;
        break;
      case "End":
        next = data.rowCount - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    this.select(Math.min(Math.max(next, 0), data.rowCount - 1));
  }

  /** Scrolls the row that the keyboard is on into view, for the menu that the menu key opens at it. */
  protected revealCursor(): void {
    if (this.onWorkingTree() && this.wip()) return this.reveal(0);
    const index = this.selection()?.index ?? -1;
    if (index >= 0) this.reveal(index + this.offset());
  }

  private selectKey(event: KeyboardEvent, action: () => void): void {
    event.preventDefault();
    action();
  }

  /** Writes the commit row at the top of the list into the store. At the very top it writes none, so new commits stay in view. */
  private writePlace(): void {
    const viewport = this.viewport();
    const data = this.data();
    if (!viewport || data?.status !== "ready") return;
    const offset = viewport.measureScrollOffset();
    const id = this.repositoryId();
    if (offset <= 0) {
      this.store.setPlace(id, { hash: null, index: 0 });
      return;
    }
    const index = Math.max(0, Math.floor(offset / ROW_HEIGHT) - this.offset());
    const view = rowAt(data, index);
    if (view) this.store.setPlace(id, { hash: view.row.hash, index });
  }

  /**
   * Shows the place that the store kept for this tab. The list has no height until it has drawn its first rows, so it tries again
   * on the next frames, for a short while.
   */
  private restorePlace(): void {
    const place = this.store.places()[this.repositoryId()];
    if (!place || place.index <= 0) return;
    const target = (place.index + this.offset()) * ROW_HEIGHT;
    let frames = 0;
    const attempt = () => {
      const viewport = this.viewport();
      if (!viewport || this.gone) return;
      viewport.scrollToOffset(target);
      if (Math.abs(viewport.measureScrollOffset() - target) > 1 && frames++ < 30) requestAnimationFrame(attempt);
    };
    attempt();
  }

  private scrollTo(item: number): void {
    this.viewport()?.scrollToOffset(Math.max(0, item) * ROW_HEIGHT);
  }

  protected typed(event: Event): void {
    this.store.typeSearch(this.repositoryId(), (event.target as HTMLInputElement).value);
  }

  protected closeSearch(): void {
    this.store.closeSearch(this.repositoryId());
    this.viewport()?.elementRef.nativeElement.focus();
  }

  protected step(step: 1 | -1): void {
    void this.store.stepSearch(this.repositoryId(), step);
  }

  protected searchKey(event: KeyboardEvent): void {
    if (event.key === "Enter") this.step(event.shiftKey ? -1 : 1);
    else if (event.key === "Escape") this.closeSearch();
    else return;
    event.preventDefault();
    event.stopPropagation();
  }

  /** Scrolls the least that shows the item. */
  private reveal(item: number): void {
    const viewport = this.viewport();
    if (!viewport) return;
    const top = item * ROW_HEIGHT;
    const offset = viewport.measureScrollOffset();
    const size = viewport.getViewportSize();
    if (top < offset) viewport.scrollToOffset(top);
    else if (top + ROW_HEIGHT > offset + size) viewport.scrollToOffset(top + ROW_HEIGHT - size);
  }
}
