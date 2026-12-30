import { NgTemplateOutlet } from "@angular/common";
import { CdkVirtualScrollViewport, ScrollingModule } from "@angular/cdk/scrolling";
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal, untracked, viewChild } from "@angular/core";
import { CursorTarget, Panels } from "../keyboard/panels";
import { FileListMode } from "../../core/api-client";
import { ChangeTarget, FileWriteAction } from "../../core/repository-types";
import { ChosenFile, FileGroup, FileGroupId, targetKey, writable } from "../../state/with-changes";
import { entryKey } from "../../state/with-writes";
import { MenuItem } from "../../shared/menu-target";
import { KeyHint } from "../keyboard/key-hint";
import { BadgeRoom } from "./badge-room";
import { mainModifier } from "../../shared/platform";
import { FILE_ROW_HEIGHT, FileRow, FolderRow, Listing, ListRow, listRows } from "./file-rows";
import { CHANGE_STATUS, FileStatusBadge } from "../file-status-badge/file-status-badge";
import { FileIcon } from "../file-icon/file-icon";
import type { FileIconFor } from "../../state/with-file-icons";

/** How long an arrow waits for the next one before the file it reached is shown, so that a held arrow does not read every file. */
export const SHOW_PAUSE = 100;

/**
 * The files of one or more groups, as a path list, a folder tree or All files. A virtual list with fixed rows, so thousands of files cost no
 * more than the rows in view. It only takes inputs and gives outputs; the details panel connects it to the store.
 */
@Component({
  selector: "app-file-list",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, MenuItem, ScrollingModule, FileStatusBadge, FileIcon, KeyHint, BadgeRoom],
  templateUrl: "./file-list.html",
  styleUrl: "./file-list.scss",
})
export class FileList {
  readonly groups = input.required<FileGroup[]>();
  readonly mode = input<FileListMode>("path");
  /** Names the repository tab that the lists belong to: another tab starts a new list, even when its targets are the same. */
  readonly listId = input<string | null>(null);
  /** The number of the newest read of the changes of the tab that is complete; the reads are numbered in the order they began. */
  readonly read = input(0);
  /** How many reads of the changes of the tab have begun. */
  readonly begun = input(0);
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
  /** The row of the cursor, or -1: also after its file left and the cursor did not go on, when no row is drawn as the cursor. */
  protected readonly cursor = computed(() => {
    const rows = this.rows();
    const key = this.cursorKey();
    const at = key === null ? -1 : rows.findIndex((row) => row.key === key);
    if (at >= 0) return at;
    if (key !== null && this.gone()?.key === key) return -1;
    const chosen = this.chosen();
    const chosenAt = chosen ? rows.findIndex((row) => row.type === "file" && row.group === chosen.group && row.path === chosen.path) : -1;
    return chosenAt >= 0 ? chosenAt : rows.findIndex((row) => row.type !== "group" && row.type !== "note");
  });

  /** The targets of the groups that are there: it changes when a group appears or goes away with its first or last file. */
  private readonly groupsKey = computed(() => this.groups().map((group) => `${group.id}=${targetKey([group.target])}`).join(","));
  /**
   * Names the list that is shown: its tab, its mode and what its groups read. The same list read again has the same key, also when a
   * group of the uncommitted changes appears or goes away with its first or last file.
   */
  private readonly listKey = computed(() => {
    const targets = new Set(this.groups().map((group) => (group.target.kind === "unstaged" || group.target.kind === "staged" ? "uncommitted" : targetKey([group.target]))));
    return `${this.listId() ?? ""}|${this.mode()}|${[...targets].join(",")}`;
  });
  /** The keys of the rows of the changed files that the groups hold, whether or not their folders are open. */
  private readonly fileKeys = computed(() => new Set(this.groups().flatMap((group) => group.files.map((file) => `${group.id}:file:${file.path}`))));

  /** Names the changes that are listed, whatever the mode: two lists of one scope hold the same files. */
  private readonly scope = computed(() => `${this.listId() ?? ""}|${this.groups().map((group) => (group.id === "files" ? targetKey([group.target]) : "uncommitted"))[0] ?? ""}`);

  private showing: ReturnType<typeof setTimeout> | undefined;
  /** The key of the file that the list itself asked to show, until it is the chosen one. */
  private asked: string | null = null;
  /**
   * A write of the cursor's file that the list waits for (design decision 12): the cursor goes on when the file leaves. `since` and
   * `answered` are the reads that had begun when the write was asked and when git answered.
   */
  private follow: { from: string; group: FileGroupId; destination: FileGroupId | null; order: readonly string[]; leaving: ReadonlySet<string>; since: number; answered: number; written: boolean } | null = null;
  /** The cursor's file left its group and the cursor did not go on: where it was, by which the next arrow goes on. */
  private readonly gone = signal<{ key: string; group: FileGroupId; order: readonly string[] } | null>(null);
  /** The list as it was last looked at, by which a file that has left is known and what stood around it. */
  private before: { scope: string; rows: readonly ListRow[] } | null = null;
  /** The row whose buttons keep the room of their key badges, so that they do not move under the pointer when the badges hide. */
  protected readonly keyedRow = signal<string | null>(null);
  /** The keyboard is on the list, kept from its events: to ask the page on each stroke would cost a restyle. */
  private hasKeys = false;

  constructor() {
    const destroyed = inject(DestroyRef);
    destroyed.onDestroy(() => clearTimeout(this.showing));
    destroyed.onDestroy(inject(Panels).registerList({
      cursorFile: () => this.cursorFile(),
      toFile: () => this.toFile(),
      cursorTarget: () => this.cursorTarget(),
      hold: (chosenOnly) => this.hold(chosenOnly),
      leaving: (action, files) => this.leaving(action, files),
      wrote: (files) => this.wrote(files),
      stayed: (files) => this.stayed(files),
      waits: (file) => this.waits(`${file.group}:file:${file.path}`),
    }));
    // The cursor goes with the chosen file, also when the diff stepped to another one.
    const chosenKey = computed(() => {
      const chosen = this.chosen();
      return chosen ? `${chosen.group}:file:${chosen.path}` : null;
    });
    effect(() => {
      const key = chosenKey();
      untracked(() => {
        const asked = this.asked;
        this.asked = null;
        // The list's own file: the cursor is there already, or has gone on with a later arrow, and stays.
        if (key === null || key === asked) return;
        clearTimeout(this.showing);
        if (this.cursorKey() === key) return;
        this.cursorKey.set(key);
        requestAnimationFrame(() => this.revealCursor());
      });
    });
    // A different list starts again at the top. A refresh of the same list does not. A group that appears or goes away does too,
    // unless the cursor has something to stay on or to go on from: the file it is or was on, or a write of it. A mode switch keeps the
    // cursor on its file, and a write that is under way. Between the two reads of the uncommitted changes the list can be empty, which
    // says nothing about it.
    let shownList: string | null = null;
    let shownScope: string | null = null;
    effect(() => {
      const list = this.listKey();
      this.groupsKey();
      untracked(() => {
        if (this.groups().length === 0) return;
        const same = list === shownList;
        const scope = this.scope();
        const switched = !same && shownList !== null && scope === shownScope;
        shownList = list;
        shownScope = scope;
        const cursor = this.cursorKey();
        const holds = cursor !== null && (this.follow?.from === cursor || this.gone()?.key === cursor || this.fileKeys().has(cursor) || this.wasListed(cursor) !== null);
        if (switched && holds) {
          clearTimeout(this.showing);
          this.marked.set([]);
          this.markAnchor = cursor;
          this.openFoldersTo(cursor);
          requestAnimationFrame(() => this.revealCursor());
          return;
        }
        if (same && (this.follow || holds)) return;
        clearTimeout(this.showing);
        this.follow = null;
        this.cursorKey.set(null);
        this.marked.set([]);
        this.markAnchor = null;
        this.viewport()?.scrollToOffset(0);
        // The cursor is drawn on the chosen file: it is put there, as after a switch of the repository tab and back, so that a file
        // that leaves then hands the cursor to no other row.
        this.hold(true);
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
      // The library measures the height of the list at start and when the window resizes. The commit message box and the details of a
      // commit change it without one, so the list measures again here. The height of before is kept here and not asked of the library,
      // which may have measured a window resize already.
      let height = 0;
      const observer = new ResizeObserver(() => {
        // Only a row that was in view comes back: the user can have scrolled away from it.
        const inView = this.inView(this.cursor(), height);
        height = element.clientHeight;
        viewport.checkViewportSize();
        if (this.hasKeys && inView) this.revealCursor();
        measure();
      });
      observer.observe(element);
      onCleanup(() => {
        subscription.unsubscribe();
        observer.disconnect();
      });
    });
    // A file that a command or a button of the list wrote hands the cursor on when it leaves its group. One that leaves in any other
    // way takes the cursor's row with it.
    effect(() => {
      const rows = this.rows();
      this.read();
      untracked(() => {
        if (this.groups().length === 0) return;
        const gone = this.gone();
        if (gone && this.fileKeys().has(gone.key)) this.gone.set(null);
        this.noticeGone(rows);
        this.before = { scope: this.scope(), rows };
        this.followLeft(rows);
      });
    });
    // Where the keyboard goes, the room of the badges goes with it.
    effect(() => {
      const row = this.rows()[this.cursor()];
      untracked(() => {
        if (row && this.hasKeys) this.keyedRow.set(row.key);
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

  /** Opens the folders of the tree on the way to the file of a row's key. */
  private openFoldersTo(key: string): void {
    if (this.mode() === "path") return;
    const at = key.indexOf(":file:");
    const group = key.slice(0, at);
    let folder = "";
    for (const part of key.slice(at + ":file:".length).split("/").slice(0, -1)) {
      folder = folder ? `${folder}/${part}` : part;
      if (this.collapsed().includes(`${group}:${folder}`)) this.folderToggle.emit({ key: `${group}:${folder}`, collapsed: false });
    }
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

  /** The keyboard is on the list: the cursor's row shows the badges. */
  protected keyboardCame(): void {
    if (this.viewport()?.elementRef.nativeElement.matches(":focus-visible")) this.keepRoom();
  }

  private keepRoom(): void {
    this.hasKeys = true;
    const row = this.rows()[this.cursor()];
    if (row) this.keyedRow.set(row.key);
  }

  protected keyboardLeft(event: FocusEvent): void {
    this.hasKeys = false;
    this.letRoomGo(event.relatedTarget);
  }

  /** Lets go of the badges' room once neither the keyboard, the focus nor the pointer is on their row. */
  protected letRoomGo(next: EventTarget | null = document.activeElement): void {
    if (this.keyedRow() === null) return;
    const list = this.viewport()?.elementRef.nativeElement;
    const row = list?.querySelector(".row.keyed");
    if (!list || !row || row.matches(":hover") || (next instanceof Node && (row.contains(next) || (next === list && list.matches(":focus-visible"))))) return;
    this.keyedRow.set(null);
  }

  protected pick(row: ListRow, event?: MouseEvent): void {
    if (row.type === "note") return;
    clearTimeout(this.showing);
    this.cursorKey.set(row.key);
    if (row.type === "file" && event && (mainModifier(event) || event.shiftKey) && this.markable(row)) {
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

  /** The command that chooses the file under the cursor with the others, or takes it out again. */
  protected markCursor(): void {
    const row = this.rows()[this.cursor()];
    if (row && this.markable(row)) this.toggleMark(row);
  }

  /** Scrolls the row of the cursor into view, for the menu that the menu key opens at it. */
  protected revealCursor(): void {
    if (this.cursor() >= 0) this.reveal(this.cursor());
  }

  protected keydown(event: KeyboardEvent): void {
    this.keepRoom();
    const rows = this.rows();
    let at = this.cursor();
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    // Where the cursor's file has left, the keys that move go on from its place; the others have no row to act on.
    const gone = at < 0 && this.gone()?.key === this.cursorKey();
    if (gone) {
      if (!["ArrowDown", "ArrowUp", "Home", "End", "PageDown", "PageUp"].includes(event.key)) return;
      const arrow = event.key === "ArrowUp" || event.key === "ArrowDown";
      at = this.besideGone(rows, event.key === "ArrowUp" || event.key === "PageUp" ? -1 : 1);
      if (arrow && at >= 0) {
        this.cursorKey.set(rows[at].key);
        this.reveal(at);
        this.showSoon();
        event.preventDefault();
        return;
      }
    }
    if (at < 0) return;
    const row = rows[at];
    const move = (to: number, step: 1 | -1) => {
      const next = this.selectable(rows, to, step);
      if (next >= 0) this.cursorKey.set(rows[next].key);
      // With no row further that way the cursor stays, and its row still comes into view.
      this.reveal(next >= 0 ? next : at);
    };
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp": {
        const step = event.key === "ArrowDown" ? 1 : -1;
        move(at + step, step);
        // With Shift the arrow only marks.
        if (event.shiftKey) {
          clearTimeout(this.showing);
          this.extendMark(row, rows);
        } else this.showSoon();
        break;
      }
      case "Home":
        move(0, 1);
        this.showSoon();
        break;
      case "End":
        move(rows.length - 1, -1);
        this.showSoon();
        break;
      case "PageDown":
      case "PageUp": {
        const step = event.key === "PageDown" ? 1 : -1;
        // One row of the page before stays in view.
        const page = Math.max(1, Math.floor((this.viewport()?.getViewportSize() ?? 0) / FILE_ROW_HEIGHT) - 1);
        const to = Math.max(0, Math.min(rows.length - 1, at + step * page));
        // Past the last entry that way, the cursor goes to that one.
        move(this.selectable(rows, to, step) >= 0 ? to : this.selectable(rows, to, step === 1 ? -1 : 1), step);
        this.showSoon();
        break;
      }
      case "Enter":
        // On a file, Enter is left to the key map, which goes into the diff.
        if (row.type === "file") return;
        this.pick(row);
        break;
      // Right and Left open and close the folders of a tree. Where they have nothing of that to do, the key map takes them.
      case "ArrowRight":
        if (!this.treeShaped() || row.type !== "folder") return;
        if (row.collapsed) this.folderToggle.emit({ key: row.key, collapsed: false });
        else {
          move(at + 1, 1);
          this.showSoon();
        }
        break;
      case "ArrowLeft": {
        if (!this.treeShaped()) return;
        if (row.type === "folder" && !row.collapsed) this.folderToggle.emit({ key: row.key, collapsed: true });
        else {
          // On a file or a collapsed folder, go to the folder that holds it.
          const depth = row.type === "group" ? 0 : row.depth;
          let up = at - 1;
          while (up >= 0 && !this.holds(rows[up], row, depth)) up--;
          if (up < 0) return;
          this.cursorKey.set(rows[up].key);
          this.reveal(up);
        }
        clearTimeout(this.showing);
        break;
      }
      default:
        return;
    }
    event.preventDefault();
  }

  /** Whether a row is the folder that holds another one, which is this deep. */
  private holds(candidate: ListRow, row: ListRow, depth: number): boolean {
    return depth > 0 && candidate.type === "folder" && candidate.depth < depth && candidate.group === row.group;
  }

  /** Shows the file that the cursor reached, unless another move follows at once. A folder is not touched. */
  private showSoon(): void {
    clearTimeout(this.showing);
    const key = this.cursorKey();
    this.showing = setTimeout(() => {
      const row = this.rows().find((candidate) => candidate.key === key);
      if (row?.type === "file" && !row.inert && !this.isChosen(row)) this.show(row);
    }, SHOW_PAUSE);
  }

  /** Asks for the diff of a file that the cursor reached. */
  private show(row: FileRow): void {
    this.asked = row.key;
    this.choose.emit(this.chosenOf(row));
  }

  private cursorFile(): ChosenFile | null {
    const row = this.rows()[this.cursor()];
    return row?.type === "file" && !row.inert ? this.chosenOf(row) : null;
  }

  private toFile(): void {
    // After the cursor's file left, only a move of the user puts the cursor on a row again.
    if (this.gone() && this.gone()!.key === this.cursorKey()) return;
    clearTimeout(this.showing);
    const rows = this.rows();
    const chosen = rows.findIndex((row) => this.isChosen(row));
    const current = rows[this.cursor()]?.type === "file" ? this.cursor() : rows.findIndex((row) => row.type === "file");
    const at = chosen >= 0 ? chosen : current;
    if (at < 0) return;
    this.cursorKey.set(rows[at].key);
    this.reveal(at);
  }

  /** The cursor is set and no row shows it, such as a file in a closed folder: the user sees no cursor that a key could mean. */
  private unseen(): boolean {
    const cursor = this.cursorKey();
    return cursor !== null && !this.rows().some((row) => row.key === cursor);
  }

  /**
   * Whether no key may write this file now: the cursor has no row, or a write of the file is under way for the list. That is so
   * while the file has left and the cursor has not moved on yet, and after git wrote it until a read that began after the write
   * was asked is complete.
   */
  private waits(key: string): boolean {
    if (this.unseen()) return true;
    const follow = this.follow;
    return !!follow && follow.from === key && (!this.fileKeys().has(key) || (follow.written && this.read() <= follow.since));
  }

  private cursorTarget(): CursorTarget | null {
    const cursor = this.cursorKey();
    // With no row for the cursor, no key writes and none says why not.
    if (this.unseen()) return { kind: "files", group: "unstaged", files: [] };
    if (cursor !== null && this.follow?.from === cursor && this.waits(cursor)) return { kind: "files", group: this.follow.group, files: [] };
    const row = this.rows()[this.cursor()];
    if (!row || (row.type !== "file" && row.type !== "folder")) return null;
    if (row.type === "folder") return { kind: "folder" };
    if (row.file?.conflicted) return { kind: "conflicted" };
    if (!this.markable(row)) return { kind: "other" };
    const working = this.working();
    return { kind: "files", group: row.group, files: this.entriesOf(row).filter((file) => !working.includes(entryKey(file))) };
  }

  private hold(chosenOnly = false): void {
    if (chosenOnly) {
      // For a switch of the list's mode and for a new list: a row that is only the default cursor is not kept, a chosen file is.
      const chosen = this.chosen();
      const key = chosen && `${chosen.group}:file:${chosen.path}`;
      if (this.cursorKey() === null && key && this.fileKeys().has(key)) this.cursorKey.set(key);
      return;
    }
    // A cursor that was put somewhere stays there, also while no row shows it.
    const row = this.rows()[this.cursor()];
    if (row && this.cursorKey() === null) this.cursorKey.set(row.key);
  }

  /** Whether the answer of a write is about the cursor's file: the answer of an earlier write is not. */
  private awaited(files: readonly ChosenFile[]): boolean {
    return files.some((file) => `${file.group}:file:${file.path}` === this.follow?.from);
  }

  /** Git wrote these files. */
  private wrote(files: readonly ChosenFile[]): void {
    if (!this.follow || !this.awaited(files)) return;
    this.follow.written = true;
    this.follow.answered = this.begun();
    this.followLeft(this.rows());
  }

  /** Git refused to write these files. A file that left all the same was not taken by this write, so the cursor does not go on. */
  private stayed(files: readonly ChosenFile[]): void {
    const follow = this.follow;
    if (!follow || !this.awaited(files)) return;
    if (this.fileKeys().has(follow.from)) {
      this.follow = null;
      return;
    }
    this.follow = null;
    this.lose(follow.from, follow.group, follow.order);
  }

  private leaving(action: FileWriteAction, files: readonly ChosenFile[]): void {
    const rows = this.rows();
    const row = rows[this.cursor()];
    // A cursor that nobody put anywhere is not moved: a write of the file it rests on by default opens no other file then. Nor is one
    // that no row shows.
    const cursor = this.cursorKey();
    if (row?.type !== "file" || (cursor === null ? !this.isChosen(row) : cursor !== row.key)) return;
    const leaving = new Set(files.map((file) => `${file.group}:file:${file.path}`));
    if (!leaving.has(row.key)) return;
    clearTimeout(this.showing);
    this.cursorKey.set(row.key);
    const destination = action === "stage" ? "staged" : action === "unstage" ? "unstaged" : null;
    this.follow = { from: row.key, group: row.group, destination, order: this.orderOf(rows, row.group), leaving, since: this.begun(), answered: 0, written: false };
  }

  /** The files of a group in the order of its rows. */
  private orderOf(rows: readonly ListRow[], group: FileGroupId): string[] {
    return rows.filter((row) => row.type === "file" && row.group === group).map((row) => row.key);
  }

  /** The row that a changed file had when the list was last looked at, if it was the same list. */
  private wasListed(key: string): FileRow | null {
    if (this.before?.scope !== this.scope()) return null;
    const row = this.before.rows.find((candidate) => candidate.key === key);
    return row?.type === "file" && row.file ? row : null;
  }

  /** The cursor's file left its group with no write of it under way: another program committed or reverted it, for example. */
  private noticeGone(rows: readonly ListRow[]): void {
    const key = this.cursorKey();
    if (key === null || this.follow?.from === key || this.fileKeys().has(key) || rows.some((row) => row.key === key)) return;
    const row = this.wasListed(key);
    if (row) this.lose(key, row.group, this.orderOf(this.before!.rows, row.group));
  }

  /** The cursor stays where its file was: no row is drawn as the cursor, and no file is opened. */
  private lose(key: string, group: FileGroupId, order: readonly string[]): void {
    clearTimeout(this.showing);
    this.gone.set({ key, group, order });
  }

  /**
   * The row that an arrow goes to from where the gone file was: down to the file that followed it in its group, up to the one before
   * it, at an end to the nearest one. When the group is empty, to the other group, as the list stands around the place.
   */
  private besideGone(rows: readonly ListRow[], step: 1 | -1): number {
    const gone = this.gone()!;
    const at = gone.order.indexOf(gone.key);
    const after = gone.order.slice(at + 1);
    const before = gone.order.slice(0, at).reverse();
    for (const key of step === 1 ? [...after, ...before] : [...before, ...after]) {
      const next = rows.findIndex((row) => row.key === key);
      if (next >= 0) return next;
    }
    const within = this.firstIn(rows, gone.group);
    if (within >= 0) return within;
    if (gone.group !== "staged") return this.firstIn(rows, "staged");
    for (let next = rows.length - 1; next >= 0; next--) if (rows[next].type === "file") return next;
    return -1;
  }

  /** The first file of a group, or, where its files lie in closed folders, its first folder. */
  private firstIn(rows: readonly ListRow[], group: FileGroupId): number {
    const file = rows.findIndex((row) => row.type === "file" && row.group === group);
    return file >= 0 ? file : rows.findIndex((row) => row.type === "folder" && row.group === group);
  }

  /**
   * For a file that has left its group after the list's write of it: moves the cursor on and shows the file it reaches, the entry that
   * followed it, else the one before, and, when the group is empty, the first one of the other group. A cursor that the user moved
   * meanwhile stays.
   */
  private followLeft(rows: readonly ListRow[]): void {
    const follow = this.follow;
    if (!follow) return;
    if (this.cursorKey() !== follow.from) {
      this.follow = null;
      return;
    }
    const present = this.fileKeys();
    if (present.has(follow.from)) {
      // A file that stays in its group after the write, as a submodule with changes inside does. Only a read that began after git
      // answered says so for certain.
      if (follow.written && this.read() > follow.answered) this.follow = null;
      return;
    }
    // Whether the lists show what was written: a read that began before the write was asked says nothing about it.
    const readAgain = follow.written && this.read() > follow.since;
    const stays = (key: string) => present.has(key) && !follow.leaving.has(key);
    const at = follow.order.indexOf(follow.from);
    let key = follow.order.slice(at + 1).find(stays) ?? follow.order.slice(0, at).reverse().find(stays);
    let next = rows.findIndex((row) => row.key === key);
    // What is left of the group can lie in folders that are closed.
    if (next < 0) next = this.firstIn(rows, follow.group);
    if (next < 0) {
      // The two lists are read apart: the other one is complete once it holds what was moved to it.
      const moved = [...follow.leaving].map((leaving) => `${follow.destination}${leaving.slice(leaving.indexOf(":"))}`);
      if (follow.destination && !readAgain && !moved.some((candidate) => present.has(candidate))) return;
      const other: FileGroupId = follow.group === "staged" ? "unstaged" : "staged";
      next = rows.findIndex((row) => row.type === "file" && row.group === other);
    }
    this.follow = null;
    if (next < 0) return;
    const row = rows[next];
    key = row.key;
    this.marked.set([]);
    this.markAnchor = key;
    this.cursorKey.set(key);
    requestAnimationFrame(() => this.revealCursor());
    if (row.type === "file" && !row.inert) this.show(row);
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

  /** The group header that stays at the top covers the first row of the view, so a row above that must scroll in below it. */
  private cover(): number {
    return this.hasGroups() ? FILE_ROW_HEIGHT : 0;
  }

  /** Whether a row is whole in a view of this height, below the pinned header. A scaled screen can leave a part of a pixel over. */
  private inView(at: number, height: number): boolean {
    const viewport = this.viewport();
    if (!viewport || at < 0) return false;
    const top = at * FILE_ROW_HEIGHT - viewport.measureScrollOffset();
    return top > this.cover() - 1 && top + FILE_ROW_HEIGHT < height + 1;
  }

  private reveal(at: number): void {
    const viewport = this.viewport();
    if (!viewport) return;
    const top = at * FILE_ROW_HEIGHT;
    const cover = this.cover();
    const offset = viewport.measureScrollOffset();
    const size = viewport.getViewportSize();
    if (top < offset + cover) viewport.scrollToOffset(Math.max(0, top - cover));
    else if (top + FILE_ROW_HEIGHT > offset + size) viewport.scrollToOffset(top + FILE_ROW_HEIGHT - size);
  }
}
