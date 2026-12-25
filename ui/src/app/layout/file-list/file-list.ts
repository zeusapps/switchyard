import { NgTemplateOutlet } from "@angular/common";
import { CdkVirtualScrollViewport, ScrollingModule } from "@angular/cdk/scrolling";
import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal, untracked, viewChild } from "@angular/core";
import { FileListMode } from "../../core/api-client";
import { ChangeTarget, FileWriteAction } from "../../core/repository-types";
import { ChosenFile, FileGroup, targetKey, writable } from "../../state/with-changes";
import { entryKey } from "../../state/with-writes";
import { MenuItem, isMenuKey } from "../../shared/menu-target";
import { FILE_ROW_HEIGHT, FileRow, FolderRow, Listing, ListRow, listRows } from "./file-rows";
import { CHANGE_STATUS, FileStatusBadge } from "../file-status-badge/file-status-badge";
import { FileIcon } from "../file-icon/file-icon";
import type { FileIconFor } from "../../state/with-file-icons";

/**
 * The files of one or more groups, as a path list, a folder tree or All files. A virtual list with fixed rows, so thousands of files cost no
 * more than the rows in view. It only takes inputs and gives outputs; the details panel connects it to the store.
 */
@Component({
  selector: "app-file-list",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, MenuItem, ScrollingModule, FileStatusBadge, FileIcon],
  templateUrl: "./file-list.html",
  styleUrl: "./file-list.scss",
})
export class FileList {
  readonly groups = input.required<FileGroup[]>();
  readonly mode = input<FileListMode>("path");
  /** Names the repository tab that the lists belong to: another tab starts a new list, even when its targets are the same. */
  readonly listId = input<string | null>(null);
  readonly chosen = input<ChosenFile | null>(null);
  /** Keys of the folders that are collapsed. */
  readonly collapsed = input<string[]>([]);
  /** The unchanged files of All files, where that mode lists them. */
  readonly listing = input<Listing | undefined>(undefined);

  /** Chooses the icon of a path. It is asked only for the rows that are drawn. */
  readonly iconFor = input<FileIconFor>(() => null);

  /** The keys of the entries that a write is running for (`<group>:<path>`). */
  readonly working = input<readonly string[]>([]);

  readonly choose = output<ChosenFile>();
  /** A write action on one or more entries of one group, from a button, or from the buttons of a group. */
  /** `all` is Discard all of the unstaged group: it has its own question, which lists the files. */
  readonly act = output<{ action: FileWriteAction; files: ChosenFile[]; all?: boolean }>();
  /** Open in editor or Mark resolved on a conflicted entry. */
  readonly conflictAct = output<{ action: "open" | "resolve"; file: ChosenFile }>();
  readonly folderToggle = output<{ key: string; collapsed: boolean }>();

  private readonly viewport = viewChild(CdkVirtualScrollViewport);
  protected readonly rowHeight = FILE_ROW_HEIGHT;
  protected readonly rows = computed(() => listRows(this.groups(), this.mode(), this.collapsed(), this.listing()));

  /** How far the list is scrolled, and the width of its rows, for the group header that stays at the top. */
  private readonly scrollOffset = signal(0);
  protected readonly stickyWidth = signal<number | null>(null);
  /**
   * The header of the group that the top of the list is in, once its own row has scrolled away. The rows are virtual, so the header is
   * drawn over the list and not made sticky in it. The next group's header pushes it out as it arrives.
   */
  protected readonly sticky = computed(() => {
    const rows = this.rows();
    const offset = this.scrollOffset();
    let current = -1;
    let next = -1;
    for (let at = 0; at < rows.length; at++) {
      if (rows[at].type !== "group") continue;
      if (at * FILE_ROW_HEIGHT < offset) current = at;
      else {
        next = at;
        break;
      }
    }
    const row = current >= 0 ? rows[current] : null;
    if (row?.type !== "group") return null;
    return { row, push: next >= 0 ? Math.max(0, offset + FILE_ROW_HEIGHT - next * FILE_ROW_HEIGHT) : 0 };
  }, {
    // Scrolling inside a group changes neither the row nor the push, so a scroll frame then refreshes none of the rows.
    equal: (a, b) => a?.row === b?.row && a?.push === b?.push,
  });
  private readonly hasGroups = computed(() => this.rows().some((row) => row.type === "group"));

  /** The key of the row that the keyboard is on. It is kept by key, so it survives a folder that is collapsed above it. */
  private readonly cursorKey = signal<string | null>(null);
  /** The keys of the rows that were chosen together with Ctrl or Shift, for the write actions. */
  protected readonly marked = signal<readonly string[]>([]);
  private markAnchor: string | null = null;
  protected readonly treeShaped = computed(() => this.mode() !== "path");
  protected readonly cursor = computed(() => {
    const rows = this.rows();
    const key = this.cursorKey();
    const at = key === null ? -1 : rows.findIndex((row) => row.key === key);
    if (at >= 0) return at;
    const chosen = this.chosen();
    const chosenAt = chosen ? rows.findIndex((row) => row.type === "file" && row.group === chosen.group && row.path === chosen.path) : -1;
    return chosenAt >= 0 ? chosenAt : rows.findIndex((row) => row.type !== "group" && row.type !== "note");
  });

  /** Names the list that is shown: its tab, its mode and the targets of its groups. The same list read again has the same key. */
  private readonly listKey = computed(() => `${this.listId() ?? ""}|${this.mode()}|${this.groups().map((group) => `${group.id}=${targetKey([group.target])}`).join(",")}`);
  /** The keys of the rows of the changed files that the groups hold, whether or not their folders are open. */
  private readonly fileKeys = computed(() => new Set(this.groups().flatMap((group) => group.files.map((file) => `${group.id}:file:${file.path}`))));

  constructor() {
    // A different list, or a mode switch, starts again at the top. A refresh of the same list does not.
    effect(() => {
      this.listKey();
      untracked(() => {
        this.cursorKey.set(null);
        this.marked.set([]);
        this.markAnchor = null;
        this.viewport()?.scrollToOffset(0);
      });
    });
    effect((onCleanup) => {
      const viewport = this.viewport();
      if (!viewport) return;
      const element = viewport.elementRef.nativeElement;
      const measure = () => {
        this.scrollOffset.set(viewport.measureScrollOffset());
        // The width of the rows, exact at any scaling: the viewport without its scrollbar.
        const wrapper = element.querySelector(".cdk-virtual-scroll-content-wrapper");
        this.stickyWidth.set(wrapper ? wrapper.getBoundingClientRect().width : null);
      };
      measure();
      const subscription = viewport.elementScrolled().subscribe(measure);
      const observer = new ResizeObserver(measure);
      observer.observe(element);
      onCleanup(() => {
        subscription.unsubscribe();
        observer.disconnect();
      });
    });
    // After a refresh only the entries whose files are gone stop being chosen.
    effect(() => {
      const keys = this.fileKeys();
      untracked(() => {
        const marked = this.marked();
        const kept = marked.filter((key) => keys.has(key));
        if (kept.length !== marked.length) this.marked.set(kept);
        if (this.markAnchor !== null && !keys.has(this.markAnchor)) this.markAnchor = null;
      });
    });
  }

  /** The pinned header is outside the scroller, so the wheel over it is passed on to the list. */
  protected scrollList(event: WheelEvent): void {
    const element = this.viewport()?.elementRef.nativeElement;
    if (!element) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? FILE_ROW_HEIGHT : event.deltaMode === 2 ? element.clientHeight : 1;
    element.scrollBy({ top: event.deltaY * unit, left: event.deltaX * unit });
  }

  protected trackRow(_: number, row: ListRow): string {
    return row.key;
  }

  protected fileIcon(row: FileRow): string | null {
    return this.iconFor()(row.path, "file");
  }

  protected folderIcon(row: FolderRow): string | null {
    // The key is `<group>:<path of the deepest folder>`; a row that joins a chain of folders shows the icon of the last one.
    return this.iconFor()(row.key.slice(row.group.length + 1), row.collapsed ? "folder" : "folder-open");
  }

  protected isChosen(row: ListRow): boolean {
    const chosen = this.chosen();
    return row.type === "file" && !!chosen && chosen.group === row.group && chosen.path === row.path;
  }

  protected rowLabel(row: FileRow): string {
    const file = row.file;
    if (!file && row.through && !row.link) return `${row.path}, behind the link ${row.through.path}`;
    if (!file && row.link) return `${row.path}, link to ${row.link.target}${row.link.missing ? ", target missing" : ""}`;
    if (!file) return row.entryType === "symbolicLink" ? `${row.path}, unchanged, symbolic link` : row.entryType === "submodule" ? `${row.path}, unchanged, submodule` : `${row.path}, unchanged`;
    const parts = [file.path, CHANGE_STATUS[file.status].label.toLowerCase()];
    if (file.oldPath) parts.push(`from ${file.oldPath}`);
    if (file.untracked) parts.push("untracked");
    if (file.conflicted) parts.push("conflicted");
    if (file.isBinary) parts.push("binary");
    else if (file.added !== null && file.removed !== null) parts.push(`${file.added} added, ${file.removed} removed`);
    return parts.join(", ");
  }

  protected pick(row: ListRow, event?: MouseEvent): void {
    if (row.type === "note") return;
    this.cursorKey.set(row.key);
    if (row.type === "file" && event && (event.ctrlKey || event.metaKey || event.shiftKey) && this.markable(row)) {
      if (event.shiftKey) this.markRange(row);
      else this.toggleMark(row);
      return;
    }
    if (row.type === "file" && row.inert) return;
    if (row.type === "file") {
      this.marked.set([]);
      this.markAnchor = row.key;
      this.choose.emit(this.chosenOf(row));
    } else if (row.type === "folder") this.folderToggle.emit({ key: row.key, collapsed: !row.collapsed });
  }

  /** A changed file of the unstaged or the staged group can be chosen with others for a write. */
  protected markable(row: ListRow): row is FileRow {
    return row.type === "file" && !!row.file && writable({ group: row.group, conflicted: row.file.conflicted });
  }

  /** The buttons of an entry: Stage and Discard in the unstaged group, Unstage in the staged one. Unchanged and conflicted entries have none. */
  protected actionsOf(row: ListRow): FileWriteAction[] {
    if (!this.markable(row)) return [];
    return row.group === "unstaged" ? ["stage", "discard"] : ["unstage"];
  }

  protected resolve(event: Event, action: "open" | "resolve", row: FileRow): void {
    event.stopPropagation();
    this.conflictAct.emit({ action, file: this.chosenOf(row) });
  }

  protected isWorking(row: ListRow): boolean {
    const working = this.working();
    if (row.type === "file") return working.includes(entryKey(row));
    return row.type === "group" && working.some((key) => key.startsWith(`${row.group}:`));
  }

  protected isMarked(row: ListRow): boolean {
    return this.marked().includes(row.key);
  }

  /** The entries a write on this row acts on: all the marked ones when the row is one of them, else the row alone. */
  protected entriesOf(row: FileRow): ChosenFile[] {
    const marked = this.marked();
    if (marked.length > 1 && marked.includes(row.key)) {
      return this.rows().filter((candidate): candidate is FileRow => candidate.type === "file" && marked.includes(candidate.key)).map((candidate) => this.chosenOf(candidate));
    }
    return [this.chosenOf(row)];
  }

  protected menuTargetOf(row: ListRow) {
    if (row.type === "folder") return row.link ? { kind: "folder-link" as const, link: row.link } : null;
    return row.type === "file" ? { kind: "file" as const, file: this.chosenOf(row), files: this.entriesOf(row), link: row.link ?? row.through, inert: row.inert } : null;
  }

  protected run(event: Event, action: FileWriteAction, row: FileRow): void {
    event.stopPropagation();
    if (this.isWorking(row)) return;
    this.act.emit({ action, files: this.entriesOf(row) });
  }

  /** Stage all or Unstage all of a group. */
  protected runGroup(event: Event, row: ListRow): void {
    event.stopPropagation();
    if (row.type !== "group" || this.isWorking(row)) return;
    const group = this.groups().find((candidate) => candidate.id === row.group);
    if (!group) return;
    this.act.emit({ action: row.group === "unstaged" ? "stage" : "unstage", files: group.files.map((file) => ({ ...file, group: group.id, target: group.target })) });
  }

  /** Discard all of the unstaged group. The question comes before anything is discarded. */
  protected runDiscardAll(event: Event, row: ListRow): void {
    event.stopPropagation();
    if (row.type !== "group" || row.group !== "unstaged" || this.isWorking(row)) return;
    const group = this.groups().find((candidate) => candidate.id === row.group);
    if (!group) return;
    this.act.emit({ action: "discard", all: true, files: group.files.map((file) => ({ ...file, group: group.id, target: group.target })) });
  }

  protected groupWrites(row: ListRow): boolean {
    return row.type === "group" && (row.group === "unstaged" || row.group === "staged") && row.count > 0;
  }

  private toggleMark(row: FileRow): void {
    const marked = this.marked();
    // The first Ctrl+click also marks the row that was chosen before, so that two rows are two entries.
    const chosen = this.chosen();
    const base = marked.length === 0 && chosen && chosen.group === row.group && !this.isChosen(row) ? [`${chosen.group}:file:${chosen.path}`] : [...marked];
    const next = base.includes(row.key) ? base.filter((key) => key !== row.key) : [...base, row.key];
    this.marked.set(this.sameGroup(next, row.group));
    this.markAnchor = row.key;
  }

  private markRange(row: FileRow): void {
    const rows = this.rows();
    const anchorKey = this.markAnchor ?? (this.chosen() ? `${this.chosen()!.group}:file:${this.chosen()!.path}` : row.key);
    const from = rows.findIndex((candidate) => candidate.key === anchorKey);
    const to = rows.findIndex((candidate) => candidate.key === row.key);
    if (from < 0 || to < 0) return;
    const [low, high] = from < to ? [from, to] : [to, from];
    const keys = rows.slice(low, high + 1).filter((candidate) => this.markable(candidate) && candidate.group === row.group).map((candidate) => candidate.key);
    this.marked.set(keys);
    this.markAnchor ??= anchorKey;
  }

  /** Only entries of one group are chosen together: a write acts on one side of the index. */
  private sameGroup(keys: string[], group: string): string[] {
    return keys.filter((key) => key.startsWith(`${group}:`));
  }

  protected chosenOf(row: FileRow): ChosenFile {
    if (!row.file) return { path: row.path, oldPath: null, status: "unchanged", unchanged: true, untracked: false, conflicted: false, group: row.group, target: row.target as ChangeTarget, ...(row.through ? { link: row.through.path } : {}) };
    return { ...row.file, group: row.group, target: row.target as ChangeTarget };
  }

  protected activeId(): string | null {
    const row = this.rows()[this.cursor()];
    return row ? this.idOf(row) : null;
  }

  protected idOf(row: ListRow): string {
    return `file-row-${row.key}`;
  }

  protected keydown(event: KeyboardEvent): void {
    const rows = this.rows();
    const at = this.cursor();
    if (at >= 0 && (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key === " ") {
      const current = rows[at];
      if (this.markable(current)) this.toggleMark(current);
      event.preventDefault();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (at < 0) return;
    const row = rows[at];
    if (isMenuKey(event) && (row.type === "file" || (row.type === "folder" && row.link))) this.reveal(at);
    const move = (to: number, step: 1 | -1) => {
      const next = this.selectable(rows, to, step);
      if (next >= 0) {
        this.cursorKey.set(rows[next].key);
        this.reveal(next);
      }
    };
    switch (event.key) {
      case "ArrowDown":
        move(at + 1, 1);
        if (event.shiftKey) this.extendMark(row, rows);
        break;
      case "ArrowUp":
        move(at - 1, -1);
        if (event.shiftKey) this.extendMark(row, rows);
        break;
      case "Home":
        move(0, 1);
        break;
      case "End":
        move(rows.length - 1, -1);
        break;
      case "Enter":
      case " ":
        this.pick(row);
        break;
      case "ArrowRight":
        if (!this.treeShaped() || row.type !== "folder") return;
        if (row.collapsed) this.folderToggle.emit({ key: row.key, collapsed: false });
        else move(at + 1, 1);
        break;
      case "ArrowLeft": {
        if (!this.treeShaped()) return;
        if (row.type === "folder" && !row.collapsed) this.folderToggle.emit({ key: row.key, collapsed: true });
        else {
          // On a file or a collapsed folder, go to the folder that holds it.
          const depth = row.type === "group" ? 0 : row.depth;
          for (let up = at - 1; up >= 0 && depth > 0; up--) {
            const candidate = rows[up];
            if (candidate.type === "folder" && candidate.depth < depth && candidate.group === row.group) {
              this.cursorKey.set(candidate.key);
              this.reveal(up);
              break;
            }
          }
        }
        break;
      }
      default:
        return;
    }
    event.preventDefault();
  }

  /** Shift with an arrow marks the rows from where the marking started to the one the cursor moved to. */
  private extendMark(from: ListRow, rows: readonly ListRow[]): void {
    const key = this.cursorKey();
    const target = rows.find((candidate) => candidate.key === key);
    if (!target || !this.markable(target) || !this.markable(from)) return;
    this.markAnchor ??= from.key;
    this.markRange(target);
  }

  /** The nearest row from `from` in a direction that the keyboard can stand on: not a group header or a note. */
  private selectable(rows: readonly ListRow[], from: number, step: 1 | -1): number {
    for (let at = from; at >= 0 && at < rows.length; at += step) if (rows[at].type !== "group" && rows[at].type !== "note") return at;
    return -1;
  }

  private reveal(at: number): void {
    const viewport = this.viewport();
    if (!viewport) return;
    const top = at * FILE_ROW_HEIGHT;
    // The group header that stays at the top covers the first row of the view, so a row above that must scroll in below it.
    const cover = this.hasGroups() ? FILE_ROW_HEIGHT : 0;
    const offset = viewport.measureScrollOffset();
    const size = viewport.getViewportSize();
    if (top < offset + cover) viewport.scrollToOffset(Math.max(0, top - cover));
    else if (top + FILE_ROW_HEIGHT > offset + size) viewport.scrollToOffset(top + FILE_ROW_HEIGHT - size);
  }
}
