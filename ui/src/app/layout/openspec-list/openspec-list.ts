import { CdkVirtualScrollViewport, ScrollingModule } from "@angular/cdk/scrolling";
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal, untracked, viewChild } from "@angular/core";
import { ChangeStatus, OpenSpecFolder } from "../../core/repository-types";
import type { FileIconFor } from "../../state/with-file-icons";
import type { OpenSpecRead } from "../../state/with-openspec";
import { FileIcon } from "../file-icon/file-icon";
import { SHOW_PAUSE, focusShowsRing, rowForKey, rowFrom } from "../file-list/cursor-keys";
import { followListSize, revealRow } from "../file-list/cursor-scroll";
import { Panels } from "../keyboard/panels";
import { FILE_ROW_HEIGHT } from "../file-list/file-rows";
import { LinkIcon, RowChevron } from "../file-list/row-marks";
import { FileStatusBadge } from "../file-status-badge/file-status-badge";
import { OpenSpecRow, openSpecRows, rowIcon } from "./openspec-rows";

/**
 * The OpenSpec folder of a checkout: its changes, specs and archive, read only. A virtual list with fixed rows, so that a large archive
 * costs no more than the rows in view. It only takes inputs and gives outputs; the details panel connects it to the store.
 */
@Component({
  selector: "app-openspec-list",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ScrollingModule, FileStatusBadge, FileIcon, LinkIcon, RowChevron],
  templateUrl: "./openspec-list.html",
  styleUrl: "./openspec-list.scss",
})
export class OpenSpecList {
  readonly folder = input.required<OpenSpecFolder>();
  /** Names the repository tab: another tab starts the list at the top. */
  readonly listId = input<string | null>(null);
  readonly reads = input<Readonly<Record<string, OpenSpecRead>>>({});
  readonly folds = input<Readonly<Record<string, boolean>>>({});
  /** The badges, by path from the top of the checkout. */
  readonly marks = input<ReadonlyMap<string, ChangeStatus>>(new Map());
  /** The open file, by its path below the OpenSpec folder. */
  readonly chosen = input<string | null>(null);
  readonly iconFor = input<FileIconFor>(() => null);

  /** A file to show, by its path below the OpenSpec folder. */
  readonly choose = output<string>();
  readonly fold = output<{ key: string; open: boolean }>();

  private readonly viewport = viewChild(CdkVirtualScrollViewport);
  protected readonly rowHeight = FILE_ROW_HEIGHT;
  protected readonly rows = computed(() => openSpecRows(this.folder(), this.reads(), this.folds()));

  /** The key of the row that the user is on. It is kept by key, so it survives what folds above it. */
  private readonly cursorKey = signal<string | null>(null);
  /** The row of the cursor: the one the user was on, else the open file, else the first that can be chosen. */
  protected readonly cursor = computed(() => {
    const rows = this.rows();
    const key = this.cursorKey();
    const at = key === null ? -1 : rows.findIndex((row) => row.key === key);
    if (at >= 0) return at;
    const chosen = this.chosen();
    const chosenAt = chosen === null ? -1 : rows.findIndex((row) => row.key === `file:${chosen}`);
    return chosenAt >= 0 ? chosenAt : rows.findIndex((row) => row.type !== "note" && row.type !== "status");
  });
  /** The keyboard is on the list. */
  protected hasKeys = false;
  private showing: ReturnType<typeof setTimeout> | undefined;
  /** The file that the list itself asked to show, until it is the chosen one. */
  private asked: string | null = null;

  constructor() {
    const destroyed = inject(DestroyRef);
    destroyed.onDestroy(() => clearTimeout(this.showing));
    // The list stands where the changed files stand. It is read only: no command writes an entry of it.
    destroyed.onDestroy(inject(Panels).registerList({
      cursorFile: () => null,
      own: () => {
        const row = this.rows()[this.cursor()];
        return row?.type === "file" ? () => this.show(row.path) : null;
      },
      toFile: () => this.toFile(),
      cursorTarget: () => ({ kind: "other" }),
      hold: () => undefined,
      leaving: () => undefined,
      wrote: () => undefined,
      stayed: () => undefined,
      waits: () => false,
    }));
    // A row that a new read of the disk takes away gives the cursor to the nearest one that is left: below it in the same folder,
    // else above it.
    let before: readonly OpenSpecRow[] = [];
    effect(() => {
      const rows = this.rows();
      untracked(() => {
        const was = before;
        before = rows;
        // With the keyboard on the list the cursor also stays on the row that it only started on.
        const key = this.cursorKey() ?? (this.hasKeys ? (was.find((row) => row.type !== "note" && row.type !== "status")?.key ?? null) : null);
        if (key === null) return;
        if (rows.some((row) => row.key === key)) {
          this.cursorKey.set(key);
          return;
        }
        const at = was.findIndex((row) => row.key === key);
        if (at < 0) return;
        const left = new Set(rows.filter((row) => row.type !== "note" && row.type !== "status").map((row) => row.key));
        const after = was.slice(at + 1);
        const end = after.findIndex((row) => row.depth < was[at].depth);
        const inside = end < 0 ? after : after.slice(0, end);
        const near = [...inside, ...was.slice(0, at).reverse(), ...after].find((row) => left.has(row.key));
        this.cursorKey.set(near?.key ?? null);
      });
    });
    effect(() => {
      this.listId();
      untracked(() => {
        clearTimeout(this.showing);
        this.asked = null;
        this.cursorKey.set(null);
        this.viewport()?.scrollToOffset(0);
      });
    });
    effect(() => {
      const chosen = this.chosen();
      untracked(() => {
        const asked = this.asked;
        this.asked = null;
        // The list's own file: the cursor is there already, or has gone on with a later arrow, and stays.
        if (chosen === null || chosen === asked || this.cursorKey() === `file:${chosen}`) return;
        clearTimeout(this.showing);
        this.cursorKey.set(`file:${chosen}`);
        requestAnimationFrame(() => this.revealCursor());
      });
    });
    effect((onCleanup) => {
      const viewport = this.viewport();
      if (!viewport) return;
      onCleanup(followListSize(viewport, { rowHeight: FILE_ROW_HEIGHT, cursor: () => this.cursor(), hasKeys: () => this.hasKeys }));
    });
  }

  protected pick(row: OpenSpecRow): void {
    if (row.type === "note" || row.type === "status" || (row.type === "section" && row.count === 0)) return;
    clearTimeout(this.showing);
    this.cursorKey.set(row.key);
    if (row.type === "file") this.choose.emit(row.path);
    else this.fold.emit({ key: row.fold, open: !row.open });
  }

  /** The keyboard is on the list: by the focus ring now, or by a key. */
  protected keyboardCame(): void {
    if (focusShowsRing(this.viewport())) this.hasKeys = true;
  }

  /** The keys that move inside the list. Enter on a file, and Right and Left where nothing folds, are left to the key map. */
  protected keydown(event: KeyboardEvent): void {
    this.hasKeys = true;
    const rows = this.rows();
    const at = this.cursor();
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || at < 0) return;
    const row = rows[at];
    const folds = this.foldable(row);
    const to = rowForKey(event.key, this.cursorRows(), at, this.viewport(), FILE_ROW_HEIGHT);
    if (to !== null) {
      this.move(to);
      event.preventDefault();
      return;
    }
    switch (event.key) {
      case "Enter":
        if (row.type === "file") return;
        this.pick(row);
        break;
      case "ArrowRight":
        if (!folds) return;
        if (folds.open) this.move(rowFrom(this.cursorRows(), at + 1, 1));
        else this.pick(row);
        break;
      case "ArrowLeft": {
        if (folds?.open) {
          this.pick(row);
          break;
        }
        // To the row that holds this one.
        let up = at - 1;
        while (up >= 0 && !(rows[up].depth < row.depth && this.foldable(rows[up]))) up--;
        if (up < 0) return;
        clearTimeout(this.showing);
        this.cursorKey.set(rows[up].key);
        this.revealCursor();
        break;
      }
      default:
        return;
    }
    event.preventDefault();
  }

  /** The row as one that opens and closes, or null. A section that holds nothing does not. */
  private foldable(row: OpenSpecRow): { open: boolean } | null {
    if (row.type === "file" || row.type === "note" || row.type === "status") return null;
    return row.type === "section" && row.count === 0 ? null : row;
  }

  /** The keyboard can stand on every row but a note and the status of a change. */
  private cursorRows() {
    const rows = this.rows();
    return { count: rows.length, holds: (at: number) => rows[at].type !== "note" && rows[at].type !== "status" };
  }

  /** Moves the cursor and shows the file that it reaches, unless another move follows at once. */
  private move(next: number): void {
    clearTimeout(this.showing);
    // With no row further that way the cursor stays, and its row still comes into view.
    if (next >= 0) this.cursorKey.set(this.rows()[next].key);
    this.revealCursor();
    const key = this.cursorKey();
    this.showing = setTimeout(() => {
      const row = this.rows().find((candidate) => candidate.key === key);
      if (row?.type === "file") this.show(row.path);
    }, SHOW_PAUSE);
  }

  private show(path: string): void {
    if (path === this.chosen()) return;
    this.asked = path;
    this.choose.emit(path);
  }

  /** Puts the cursor on the open file, or leaves it where it is. */
  private toFile(): void {
    clearTimeout(this.showing);
    const chosen = this.chosen();
    const at = chosen === null ? -1 : this.rows().findIndex((row) => row.key === `file:${chosen}`);
    const to = at >= 0 ? at : this.cursor();
    if (to < 0) return;
    this.cursorKey.set(this.rows()[to].key);
    this.revealCursor();
  }

  protected trackRow(_: number, row: OpenSpecRow): string {
    return row.key;
  }

  protected icon(row: OpenSpecRow): string | null {
    return rowIcon(row, this.iconFor());
  }

  protected badge(path: string): ChangeStatus | null {
    // Git reports nothing below a link.
    const folder = this.folder();
    return folder.linked ? null : (this.marks().get(`${folder.path}/${path}`) ?? null);
  }

  protected revealCursor(): void {
    if (this.cursor() >= 0) revealRow(this.viewport(), this.cursor(), FILE_ROW_HEIGHT);
  }

  protected idOf(row: OpenSpecRow): string {
    return `openspec-row-${row.key}`;
  }

  protected activeId(): string | null {
    const row = this.rows()[this.cursor()];
    return row ? this.idOf(row) : null;
  }
}
