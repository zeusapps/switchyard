import { CdkVirtualScrollViewport, ScrollingModule } from "@angular/cdk/scrolling";
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked, viewChild } from "@angular/core";
import { DiffLayout } from "../../core/api-client";
import { HighlightToken } from "../../core/highlighting";
import { ChangeStatus, FileDiff, FileDiffKind } from "../../core/repository-types";
import { AppStore } from "../../state/app.store";
import { ChosenFile, groupsOf, targetKey } from "../../state/with-changes";
import { Cell, DiffLine, FoldRow, SideBySideRow, UnifiedRow, numberLines, sideBySideRows, unifiedRows } from "./diff-rows";
import { Span, wordMarksByLine } from "./changed-words";
import { listRows } from "../file-list/file-rows";

export const DIFF_ROW_HEIGHT = 26;

interface ColoredPart {
  text: string;
  light: string | null;
  dark: string | null;
  marked: boolean;
}

const STATUS_LABEL: Record<ChangeStatus, string> = {
  added: "Added",
  modified: "Modified",
  deleted: "Deleted",
  renamed: "Renamed",
  copied: "Copied",
  typeChanged: "Type changed",
};

/** The main reading view for one file. It renders text as bound text nodes and keeps only nearby rows in the DOM. */
@Component({
  selector: "app-diff-view",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ScrollingModule],
  templateUrl: "./diff-view.html",
  styleUrl: "./diff-view.scss",
  host: { "(document:keydown.escape)": "escape($event)" },
})
export class DiffView {
  protected readonly store = inject(AppStore);
  private readonly viewport = viewChild(CdkVirtualScrollViewport);
  protected readonly rowHeight = DIFF_ROW_HEIGHT;
  protected readonly open = computed(() => this.store.activeDiff());
  protected readonly diff = computed(() => this.open()?.diff ?? null);
  protected readonly lines = computed(() => {
    const diff = this.diff();
    return diff?.kind === "text" ? numberLines(diff.kinds, diff.lines) : [];
  });
  protected readonly oldLineCount = computed(() => this.lines().reduce((count, line) => count + (line.kind === "added" ? 0 : 1), 0));
  protected readonly newLineCount = computed(() => this.lines().reduce((count, line) => count + (line.kind === "removed" ? 0 : 1), 0));
  protected readonly wordMarks = computed(() => wordMarksByLine(this.lines()));
  protected readonly rows = computed<readonly (UnifiedRow | SideBySideRow)[]>(() => {
    const open = this.open();
    if (!open || this.diff()?.kind !== "text") return [];
    const options = { wholeFile: open.wholeFile, folds: open.folds };
    return this.store.diffLayout() === "sideBySide" ? sideBySideRows(this.lines(), options) : unifiedRows(this.lines(), options);
  });
  protected readonly horizontalExtent = computed(() => {
    const longest = this.lines().reduce((length, line) => Math.max(length, line.text.length), 0);
    return `${Math.max(1, longest * 7 + 88 + window.innerWidth / 2)}px`;
  });
  protected readonly horizontalOffset = signal(0);
  protected readonly previousAndNext = computed(() => {
    const open = this.open();
    const data = this.store.activeChanges();
    if (!open || !data) return { previous: null, next: null };
    const groups = groupsOf(data);
    const fileRows = listRows(groups, this.store.fileListMode(), []).filter((row) => row.type === "file");
    const chosen = this.store.activeChosen();
    const targetKeyOfOpen = targetKey([open.target]);
    const at = fileRows.findIndex((row) => row.type === "file" && row.group === (chosen?.group ?? null) && row.file.path === open.file.path);
    const byPath = at < 0 ? fileRows.findIndex((row) => row.type === "file" && row.file.path === open.file.path && targetKey([row.target]) === targetKeyOfOpen) : at;
    const index = at >= 0 ? at : byPath;
    const chosenOf = (row: (typeof fileRows)[number]): ChosenFile | null => row.type === "file" ? { group: row.group, target: row.target, path: row.file.path, oldPath: row.file.oldPath } : null;
    return {
      previous: index > 0 ? chosenOf(fileRows[index - 1]) : null,
      next: index >= 0 && index < fileRows.length - 1 ? chosenOf(fileRows[index + 1]) : null,
    };
  });
  protected readonly targetDescription = computed(() => {
    const target = this.open()?.target;
    if (!target) return "";
    switch (target.kind) {
      case "commit": {
        const summary = this.store.activeSummary();
        if (summary?.hash === target.hash && summary.summary) {
          return summary.summary.parents[0]
            ? `Commit ${target.hash.slice(0, 7)} against parent ${summary.summary.parents[0].slice(0, 7)}`
            : `Commit ${target.hash.slice(0, 7)} against the empty tree`;
        }
        return `Commit ${target.hash.slice(0, 7)} against its first parent`;
      }
      case "stash": return `Stash ${target.hash.slice(0, 7)} against its base`;
      case "unstaged": return "Working tree against the index";
      case "staged": return "Index against HEAD";
      case "compare": return `${target.base.slice(0, 7)} against ${target.other.slice(0, 7)}${target.sinceSplit ? " since the split" : ""}`;
    }
  });
  protected readonly fileKind = computed(() => {
    const diff = this.diff();
    return diff ? STATUS_LABEL[diff.status] : "";
  });
  protected readonly sizes = computed(() => {
    const diff = this.diff();
    return diff ? `${this.formatSize(diff.oldSize)} → ${this.formatSize(diff.newSize)}` : "";
  });

  private anchorKey: string | null = null;
  private previousDiff: FileDiff | null = null;
  private anchorNewLine: number | null = null;
  private restoreGeneration = 0;
  private copyTimer: ReturnType<typeof setTimeout> | undefined;
  protected readonly copied = signal(false);

  constructor() {
    effect((onCleanup) => {
      const viewport = this.viewport();
      if (!viewport) return;
      const subscription = viewport.elementScrolled().subscribe(() => untracked(() => this.rememberTopLine()));
      onCleanup(() => subscription.unsubscribe());
    });

    effect(() => {
      const open = this.open();
      const fileKey = open ? `${targetKey([open.target])}|${this.store.activeChosen()?.group ?? ""}|${open.file.path}` : null;
      const diff = open?.diff ?? null;
      if (fileKey !== this.anchorKey) {
        this.anchorKey = fileKey;
        this.anchorNewLine = null;
        this.previousDiff = diff;
        return;
      }
      if (!diff || diff === this.previousDiff) return;
      this.previousDiff = diff;
      if (this.anchorNewLine === null) return;
      const generation = ++this.restoreGeneration;
      const wanted = this.anchorNewLine;
      requestAnimationFrame(() => {
        if (generation !== this.restoreGeneration) return;
        const index = this.rowForNewLine(wanted);
        this.viewport()?.scrollToIndex(index, "auto");
        requestAnimationFrame(() => this.rememberTopLine());
      });
    });
  }

  protected trackRow(index: number, row: UnifiedRow | SideBySideRow): string {
    return row.type === "fold" ? `fold-${row.id}` : `line-${"index" in row ? row.index : `${row.left?.index ?? "x"}-${row.right?.index ?? "x"}`}`;
  }

  protected layout(): DiffLayout {
    return this.store.diffLayout();
  }

  protected async setLayout(layout: DiffLayout): Promise<void> {
    this.store.setDiffLayout(layout);
  }

  protected syncHorizontalScroll(event: Event): void {
    this.horizontalOffset.set((event.target as HTMLElement).scrollLeft);
  }

  protected async setIgnoreWhitespace(event: Event): Promise<void> {
    const id = this.store.activeId();
    if (!id) return;
    const ignore = (event.target as HTMLInputElement).checked;
    this.store.setIgnoreWhitespace(ignore);
    await this.store.rereadDiff(id, ignore);
  }

  protected wholeFile(event: Event): void {
    const id = this.store.activeId();
    if (id) this.store.setWholeFile(id, (event.target as HTMLInputElement).checked);
  }

  protected expandFold(fold: FoldRow, direction: "above" | "below" | "all"): void {
    const id = this.store.activeId();
    if (id) this.store.expandFold(id, fold.id, direction);
  }

  protected showAnyway(): void {
    const id = this.store.activeId();
    if (id) void this.store.showAnyway(id, this.store.ignoreWhitespace());
  }

  protected navigate(file: ChosenFile | null): void {
    const id = this.store.activeId();
    if (!id || !file) return;
    if (this.store.fileListMode() === "tree") {
      let folder = "";
      for (const part of file.path.split("/").slice(0, -1)) {
        folder = folder ? `${folder}/${part}` : part;
        const key = `${file.group}:${folder}`;
        if (this.store.activeCollapsedFolders().includes(key)) this.store.setFolderCollapsed(id, key, false);
      }
    }
    void this.store.openChosenFile(id, file);
  }

  protected close(): void {
    const id = this.store.activeId();
    if (!id) return;
    this.restoreGeneration++;
    this.store.chooseFile(id, null);
    this.store.closeDiff(id);
    requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-testid="graph"]')?.focus());
  }

  protected escape(event: Event): void {
    if (!this.open()) return;
    event.preventDefault();
    event.stopPropagation();
    this.close();
  }

  protected async copyPath(): Promise<void> {
    const path = this.diff()?.path ?? this.open()?.file.path;
    if (!path) return;
    try {
      await navigator.clipboard.writeText(path);
    } catch (error) {
      console.error(error);
      return;
    }
    this.copied.set(true);
    clearTimeout(this.copyTimer);
    this.copyTimer = setTimeout(() => this.copied.set(false), 1500);
  }

  protected parts(line: DiffLine, index: number, side: "old" | "new"): ColoredPart[] {
    const open = this.open();
    const marks = this.wordMarks().get(index) ?? [];
    const tokens = side === "old"
      ? open?.tokens?.oldLines[(line.oldNumber ?? 0) - 1]
      : open?.tokens?.newLines[(line.newNumber ?? 0) - 1];
    return colorParts(line.text, tokens ?? [], marks);
  }

  protected cellParts(cell: Cell): ColoredPart[] {
    const line = this.lines()[cell.index];
    return line ? this.parts(line, cell.index, cell.kind === "removed" ? "old" : "new") : [{ text: cell.text, light: null, dark: null, marked: false }];
  }

  protected isFold(row: UnifiedRow | SideBySideRow): row is FoldRow {
    return row.type === "fold";
  }

  protected isPair(row: UnifiedRow | SideBySideRow): row is SideBySideRow & { type: "pair" } {
    return row.type === "pair";
  }

  protected noFinalNewline(line: DiffLine, side: "old" | "new"): boolean {
    const diff = this.diff();
    if (!diff) return false;
    return side === "old" ? line.oldNumber === this.oldLineCount() && diff.oldNoFinalNewline : line.newNumber === this.newLineCount() && diff.newNoFinalNewline;
  }

  protected specialName(kind: FileDiffKind): string {
    switch (kind) {
      case "binary": return "Binary file";
      case "modeOnly": return "File mode changed";
      case "symbolicLink": return "Symbolic link target changed";
      case "submodule": return "Submodule commit changed";
      case "lineEndingsOnly": return "Only line endings changed";
      case "emptyAdded": return "An empty file was added";
      case "emptyDeleted": return "An empty file was deleted";
      case "whitespaceOnly": return "Only whitespace changed";
      case "unchanged": return "This file has no changes any more.";
      case "tooLarge": return "This diff is too large to open automatically.";
      case "text": return "";
    }
  }

  protected formatSize(size: number | null): string {
    if (size === null) return "not present";
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  }

  private rememberTopLine(): void {
    if (!this.diff() || this.diff()?.kind !== "text") return;
    const at = Math.floor((this.viewport()?.measureScrollOffset() ?? 0) / DIFF_ROW_HEIGHT);
    const rows = this.rows();
    for (let index = at; index < rows.length; index++) {
      const line = this.newLineForRow(rows[index]);
      if (line !== null) {
        this.anchorNewLine = line;
        return;
      }
    }
    for (let index = at - 1; index >= 0; index--) {
      const line = this.newLineForRow(rows[index]);
      if (line !== null) {
        this.anchorNewLine = line;
        return;
      }
    }
  }

  private rowForNewLine(number: number): number {
    const rows = this.rows();
    let before = 0;
    for (let index = 0; index < rows.length; index++) {
      const row = rows[index];
      if (row.type === "fold") {
        const range = this.foldNewRange(row);
        if (range && number >= range[0] && number <= range[1]) return index;
        if (range && range[0] < number) before = index;
        continue;
      }
      const line = this.newLineForRow(row);
      if (line === number) return index;
      if (line !== null && line < number) before = index;
      if (line !== null && line > number) return before;
    }
    return Math.max(0, Math.min(before, rows.length - 1));
  }

  private newLineForRow(row: UnifiedRow | SideBySideRow): number | null {
    if (row.type === "fold") return null;
    if (row.type === "line") return row.line.newNumber;
    return row.right?.number ?? null;
  }

  private foldNewRange(row: FoldRow): [number, number] | null {
    const lines = this.lines();
    let first: number | null = null;
    let last: number | null = null;
    for (let index = row.start; index < row.end; index++) {
      const number = lines[index]?.newNumber;
      if (number === null || number === undefined) continue;
      first ??= number;
      last = number;
    }
    return first === null || last === null ? null : [first, last];
  }
}

function colorParts(text: string, tokens: readonly HighlightToken[], marks: readonly Span[]): ColoredPart[] {
  const usable = tokens.length > 0 && tokens.map((token) => token.text).join("") === text ? tokens : [{ text, light: null, dark: null }];
  const parts: ColoredPart[] = [];
  let offset = 0;
  for (const token of usable) {
    const tokenEnd = offset + token.text.length;
    const cuts = new Set([0, token.text.length]);
    for (const mark of marks) {
      if (mark.start > offset && mark.start < tokenEnd) cuts.add(mark.start - offset);
      if (mark.end > offset && mark.end < tokenEnd) cuts.add(mark.end - offset);
    }
    const edges = [...cuts].sort((a, b) => a - b);
    for (let index = 0; index < edges.length - 1; index++) {
      const start = edges[index];
      const end = edges[index + 1];
      const absolute = offset + start;
      parts.push({
        text: token.text.slice(start, end),
        light: token.light,
        dark: token.dark,
        marked: marks.some((mark) => absolute < mark.end && absolute + (end - start) > mark.start),
      });
    }
    offset = tokenEnd;
  }
  return parts.length > 0 ? parts : [{ text, light: null, dark: null, marked: false }];
}
