import { CdkVirtualScrollViewport, ScrollingModule } from "@angular/cdk/scrolling";
import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal, untracked, viewChild } from "@angular/core";
import { FileListMode } from "../../core/api-client";
import { ChangeStatus, ChangedFile, ChangeTarget } from "../../core/repository-types";
import { ChosenFile, FileGroup } from "../../state/with-changes";
import { FILE_ROW_HEIGHT, FileRow, ListRow, listRows } from "./file-rows";

const STATUS_LABEL: Record<ChangeStatus, { letter: string; name: string }> = {
  added: { letter: "A", name: "added" },
  modified: { letter: "M", name: "modified" },
  deleted: { letter: "D", name: "deleted" },
  renamed: { letter: "R", name: "renamed" },
  copied: { letter: "C", name: "copied" },
  typeChanged: { letter: "T", name: "type changed" },
};

/**
 * The files of one or more groups, as a path list or a folder tree. A virtual list with fixed rows, so thousands of files cost no
 * more than the rows in view. It only takes inputs and gives outputs; the details panel connects it to the store.
 */
@Component({
  selector: "app-file-list",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ScrollingModule],
  templateUrl: "./file-list.html",
  styleUrl: "./file-list.scss",
})
export class FileList {
  readonly groups = input.required<FileGroup[]>();
  readonly mode = input<FileListMode>("path");
  readonly chosen = input<ChosenFile | null>(null);
  /** Keys of the folders that are collapsed. */
  readonly collapsed = input<string[]>([]);

  readonly choose = output<ChosenFile>();
  readonly folderToggle = output<{ key: string; collapsed: boolean }>();

  private readonly viewport = viewChild(CdkVirtualScrollViewport);
  protected readonly rowHeight = FILE_ROW_HEIGHT;
  protected readonly rows = computed(() => listRows(this.groups(), this.mode(), this.collapsed()));

  /** The key of the row that the keyboard is on. It is kept by key, so it survives a folder that is collapsed above it. */
  private readonly cursorKey = signal<string | null>(null);
  protected readonly cursor = computed(() => {
    const rows = this.rows();
    const key = this.cursorKey();
    const at = key === null ? -1 : rows.findIndex((row) => row.key === key);
    if (at >= 0) return at;
    const chosen = this.chosen();
    const chosenAt = chosen ? rows.findIndex((row) => row.type === "file" && row.group === chosen.group && row.file.path === chosen.path) : -1;
    return chosenAt >= 0 ? chosenAt : rows.findIndex((row) => row.type !== "group");
  });

  constructor() {
    // A different list, or a mode switch, starts again at the top.
    effect(() => {
      this.groups();
      this.mode();
      untracked(() => {
        this.cursorKey.set(null);
        this.viewport()?.scrollToOffset(0);
      });
    });
  }

  protected trackRow(_: number, row: ListRow): string {
    return row.key;
  }

  protected isChosen(row: ListRow): boolean {
    const chosen = this.chosen();
    return row.type === "file" && !!chosen && chosen.group === row.group && chosen.path === row.file.path;
  }

  protected status(file: ChangedFile) {
    return STATUS_LABEL[file.status];
  }

  protected rowLabel(row: FileRow): string {
    const file = row.file;
    const parts = [file.path, STATUS_LABEL[file.status].name];
    if (file.oldPath) parts.push(`from ${file.oldPath}`);
    if (file.untracked) parts.push("untracked");
    if (file.conflicted) parts.push("conflicted");
    if (file.isBinary) parts.push("binary");
    else if (file.added !== null && file.removed !== null) parts.push(`${file.added} added, ${file.removed} removed`);
    return parts.join(", ");
  }

  protected pick(row: ListRow): void {
    this.cursorKey.set(row.key);
    if (row.type === "file") this.choose.emit(this.chosenOf(row));
    else if (row.type === "folder") this.folderToggle.emit({ key: row.key, collapsed: !row.collapsed });
  }

  private chosenOf(row: FileRow): ChosenFile {
    return { group: row.group, target: row.target as ChangeTarget, path: row.file.path, oldPath: row.file.oldPath };
  }

  protected activeId(): string | null {
    const row = this.rows()[this.cursor()];
    return row ? this.idOf(row) : null;
  }

  protected idOf(row: ListRow): string {
    return `file-row-${row.key}`;
  }

  protected keydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const rows = this.rows();
    const at = this.cursor();
    if (at < 0) return;
    const row = rows[at];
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
        break;
      case "ArrowUp":
        move(at - 1, -1);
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
        if (this.mode() !== "tree" || row.type !== "folder") return;
        if (row.collapsed) this.folderToggle.emit({ key: row.key, collapsed: false });
        else move(at + 1, 1);
        break;
      case "ArrowLeft": {
        if (this.mode() !== "tree") return;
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

  /** The nearest row from `from` in a direction that the keyboard can stand on: not a group header. */
  private selectable(rows: readonly ListRow[], from: number, step: 1 | -1): number {
    for (let at = from; at >= 0 && at < rows.length; at += step) if (rows[at].type !== "group") return at;
    return -1;
  }

  private reveal(at: number): void {
    const viewport = this.viewport();
    if (!viewport) return;
    const top = at * FILE_ROW_HEIGHT;
    const offset = viewport.measureScrollOffset();
    const size = viewport.getViewportSize();
    if (top < offset) viewport.scrollToOffset(top);
    else if (top + FILE_ROW_HEIGHT > offset + size) viewport.scrollToOffset(top + FILE_ROW_HEIGHT - size);
  }
}
