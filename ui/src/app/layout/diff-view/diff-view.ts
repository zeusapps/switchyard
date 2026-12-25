import { CdkVirtualScrollViewport, ScrollingModule } from "@angular/cdk/scrolling";
import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, Injector, signal, untracked, viewChild } from "@angular/core";
import { DiffLayout } from "../../core/api-client";
import { codeColor } from "../../core/themes/color";
import { CodeThemes, HighlightToken } from "../../core/highlighting";
import { ChangedFile, FileDiff, FileDiffKind, FileWriteAction, RasterPreview } from "../../core/repository-types";
import { AppStore } from "../../state/app.store";
import type { OpenDiff } from "../../state/with-diff";
import { ChosenFile, groupsOf, targetKey } from "../../state/with-changes";
import { Cell, DiffLine, FoldRow, Hunk, HunkRow, SideBySideRow, UnifiedRow, hunksOf, numberLines, sideBySideRows, sidesOf, unifiedRows, withHunkRows } from "./diff-rows";
import { LineChoice, LineChoiceState, lineChoiceOf } from "./line-choice";
import { Span, wordMarksByLine } from "./changed-words";
import { Actions } from "../overlays/actions";
import { FileRow, listRows } from "../file-list/file-rows";
import { focusIsFree } from "../../shared/focus-free";
import { isMac } from "../../shared/platform";
import { FileIcon } from "../file-icon/file-icon";
import { CHANGE_STATUS, FileStatusBadge } from "../file-status-badge/file-status-badge";
import { MarkdownBlockView } from "./markdown-block-view";
import type { MarkdownPreview } from "./markdown-preview";

export const DIFF_ROW_HEIGHT = 20;

/** What a row of the source view can be: a line, a pair of lines, a fold, or the header of a hunk in a working tree diff. */
type ViewRow = UnifiedRow | SideBySideRow | HunkRow;

/** A stand-in for the open unchanged file, which only takes its place among the changed files of a list. It is never drawn. */
function placeholderFile(path: string): ChangedFile {
  return { status: "modified", path, oldPath: null, oldMode: "100644", newMode: "100644", oldBlob: "", newBlob: "", added: null, removed: null, isBinary: false, untracked: false, conflicted: false };
}

interface ColoredPart {
  text: string;
  light: string | null;
  dark: string | null;
  marked: boolean;
}

interface SourceAnchor {
  line: number;
  side: "old" | "new";
}

/** The main reading view for one file. It renders text as bound text nodes and keeps only nearby rows in the DOM. */
@Component({
  selector: "app-diff-view",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ScrollingModule, FileStatusBadge, FileIcon, MarkdownBlockView],
  templateUrl: "./diff-view.html",
  styleUrl: "./diff-view.scss",
  host: { "(document:keydown.escape)": "escape($event)" },
})
export class DiffView {
  protected readonly store = inject(AppStore);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly markdownPath = computed(() => /\.(md|markdown)$/i.test(this.diff()?.path ?? this.open()?.file.path ?? "") && (this.diff()?.kind === "whitespaceOnly" || this.diff()?.kind === "text" && (this.diff()?.lines.length ?? 0) > 0) && !this.diff()?.conflicted);
  protected readonly activeMarkdownChange = computed(() => {
    const open = this.open();
    return open?.markdownPreview?.changes[open.markdownChangeIndex] ?? null;
  });
  protected readonly markdownChangePosition = computed(() => {
    const open = this.open();
    return open?.markdownPreview?.changes.length ? `${open.markdownChangeIndex + 1} of ${open.markdownPreview.changes.length}` : "0 of 0";
  });
  protected readonly markdownCurrentStatus = computed(() => {
    const change = this.activeMarkdownChange();
    return change?.kind === "added" ? "Added" : change?.kind === "removed" ? "Removed" : change ? "Changed" : "No changes";
  });
  protected readonly markdownOverviewMarkers = signal<readonly { id: string; top: number; height: number; kind: string }[]>([]);
  protected readonly markdownFallbackReason = computed(() => this.open()?.markdownPreview?.reason ?? null);
  private readonly viewport = viewChild(CdkVirtualScrollViewport);
  private readonly viewportWidth = signal(0);
  private readonly viewportHeight = signal(0);
  private readonly horizontalRailWidth = signal(0);
  protected readonly rowHeight = DIFF_ROW_HEIGHT;
  protected readonly open = computed(() => this.store.activeDiff());
  /** A file that All files lists without a change: read-only, one column, no marks of a diff. */
  protected readonly unchanged = computed(() => !!this.open()?.file.unchanged);
  protected readonly sideBySide = computed(() => !this.unchanged() && this.store.diffLayout() === "sideBySide");
  protected readonly diff = computed(() => this.open()?.diff ?? null);
  protected readonly fileStatus = computed(() => {
    const status = this.diff()?.status ?? this.open()?.file.status ?? null;
    return status === "unchanged" ? null : status;
  });
  protected readonly fileUntracked = computed(() => this.diff()?.untracked ?? this.open()?.file.untracked ?? false);
  protected readonly fileConflicted = computed(() => this.diff()?.conflicted ?? this.open()?.file.conflicted ?? false);
  protected readonly lines = computed(() => {
    const diff = this.diff();
    return diff?.kind === "text" ? numberLines(diff.kinds, diff.lines) : [];
  });
  protected readonly oldLineCount = computed(() => this.lines().reduce((count, line) => count + (line.kind === "added" ? 0 : 1), 0));
  protected readonly newLineCount = computed(() => this.lines().reduce((count, line) => count + (line.kind === "removed" ? 0 : 1), 0));
  /** Digits of the largest line number, so that the number columns keep room for the no-newline mark beside them. */
  protected readonly numberDigits = computed(() => {
    let largest = 0;
    for (const line of this.lines()) {
      largest = Math.max(largest, line.oldNumber ?? 0, line.newNumber ?? 0);
    }

    return Math.max(3, String(largest).length);
  });
  protected readonly wordMarks = computed(() => wordMarksByLine(this.lines()));
  /** Whether lines and hunks of this working tree diff can be chosen, and the reason when they cannot. Null for any other diff. */
  protected readonly choice = computed<LineChoice | null>(() => {
    const open = this.open();
    if (!open) return null;
    const rendered = this.markdownPath() && open.markdownView === "rendered";
    return lineChoiceOf({ target: open.target, diff: this.diff(), unchanged: this.unchanged(), ignoreWhitespace: this.store.ignoreWhitespace(), renderedMarkdown: rendered });
  });
  protected readonly choosing = computed(() => (this.choice()?.actions.length ?? 0) > 0);
  protected readonly hunks = computed<Hunk[]>(() => (this.choosing() ? hunksOf(this.lines()) : []));
  /** The indexes of the changed lines, in order. */
  private readonly changedLines = computed(() => {
    const indexes: number[] = [];
    this.lines().forEach((line, index) => {
      if (line.kind !== "context") indexes.push(index);
    });
    return indexes;
  });
  protected readonly rows = computed<readonly ViewRow[]>(() => {
    const open = this.open();
    if (!open || this.diff()?.kind !== "text") return [];
    if (this.unchanged()) return unifiedRows(this.lines(), { wholeFile: true, folds: {} });
    const options = { wholeFile: open.wholeFile, folds: open.folds };
    if (this.sideBySide()) {
      const rows = sideBySideRows(this.lines(), options);
      return this.choosing() ? withHunkRows(rows, this.hunks(), (row) => (row.type === "pair" ? [row.left?.index, row.right?.index].filter((index): index is number => index !== undefined) : [])) : rows;
    }
    const rows = unifiedRows(this.lines(), options);
    return this.choosing() ? withHunkRows(rows, this.hunks(), (row) => (row.type === "line" ? [row.index] : [])) : rows;
  });
  /** The lines that the user chose with the gutter or the keyboard, as indexes into the diff. They belong to one read of the diff. */
  private readonly selection = new LineChoiceState(() => this.changedLines());
  protected readonly chosenLines = this.selection.chosen;
  /** The line that the keyboard is on. */
  protected readonly cursor = this.selection.cursor;
  /** After a line or hunk action: the line the cursor goes back to, nearest to it, once the diff has been read again. */
  private focusAt: number | null = null;
  /** The message of the last write that was refused, shown in the bar until the choice changes. */
  protected readonly lineError = signal<string | null>(null);
  protected readonly linesWorking = computed(() => !!this.store.writes()[this.store.activeId() ?? ""]?.pending.includes("lines"));
  protected readonly horizontalExtent = computed(() => {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (context) context.font = '12px ui-monospace, "Cascadia Code", Consolas, monospace';
    const charWidth = context?.measureText("0").width ?? 7.2;
    const glyphWidths = new Map<string, number>();
    let widest = 0;
    for (const line of this.lines()) {
      let columns = 0;
      let pixels = 0;
      for (const character of line.text) {
        if (character === "\t") {
          const spaces = 8 - columns % 8;
          columns += spaces;
          pixels += spaces * charWidth;
        } else {
          columns++;
          if (character.codePointAt(0)! <= 0x7f) pixels += charWidth;
          else {
            let width = glyphWidths.get(character);
            if (width === undefined) {
              width = context?.measureText(character).width ?? charWidth;
              glyphWidths.set(character, width);
            }
            pixels += width;
          }
        }
      }
      widest = Math.max(widest, pixels);
    }
    const viewportWidth = this.viewportWidth();
    // The number columns are as wide as in the stylesheet: max(48px, digits * 1ch + 26px).
    const numberWidth = Math.max(48, this.numberDigits() * charWidth + 26);
    const width = this.sideBySide() ? widest + viewportWidth / 2 + numberWidth + 40 : widest + (this.unchanged() ? numberWidth + 22 : 2 * numberWidth + 40);
    const railWidth = this.horizontalRailWidth();
    const availableRailDifference = Math.max(0, railWidth - viewportWidth);
    return `${Math.max(viewportWidth, width) + availableRailDifference}px`;
  });
  private readonly horizontalRail = viewChild<ElementRef<HTMLElement>>("horizontalRail");
  private readonly markdownViewport = viewChild<ElementRef<HTMLElement>>("markdownViewport");
  private readonly markdownContent = viewChild<ElementRef<HTMLElement>>("markdownContent");
  protected readonly horizontalOffset = signal(0);
  protected readonly windowsScrollbar = !isMac();
  protected readonly horizontalThumb = computed(() => {
    this.horizontalExtent();
    this.viewportWidth();
    const railWidth = this.horizontalRailWidth();
    const rail = this.horizontalRail()?.nativeElement;
    const clientWidth = railWidth || rail?.clientWidth || 0;
    if (!rail || rail.scrollWidth <= clientWidth || clientWidth === 0) return { width: 100, left: 0 };
    const width = Math.max(clientWidth / rail.scrollWidth * 100, Math.min(100, 24 / clientWidth * 100));
    const left = this.horizontalOffset() / (rail.scrollWidth - clientWidth) * (100 - width);
    return { width, left };
  });
  protected readonly overviewMarkers = computed(() => {
    const rows = this.rows();
    const markers: { top: number; height: number; kind: string }[] = [];
    const kindsOf = (row: ViewRow): string[] => {
      if (row.type === "fold" || row.type === "hunk") return [];
      if (row.type === "line") return row.line.kind === "context" ? [] : [row.line.kind];
      return [row.left?.kind, row.right?.kind].filter((kind): kind is "removed" | "added" => kind === "removed" || kind === "added");
    };
    let start = -1;
    let hasAdded = false;
    let hasRemoved = false;
    const flush = (end: number) => {
      if (start < 0) return;
      markers.push({ top: start / rows.length * 100, height: (end - start) / rows.length * 100, kind: hasAdded && hasRemoved ? "replacement" : hasAdded ? "added" : "removed" });
      start = -1;
      hasAdded = false;
      hasRemoved = false;
    };
    rows.forEach((row, index) => {
      const current = kindsOf(row);
      if (current.length === 0) { flush(index); return; }
      if (start < 0) start = index;
      hasRemoved ||= current.includes("removed");
      hasAdded ||= current.includes("added");
    });
    flush(rows.length);
    return markers;
  });
  /** The strip of marks shows in every mode, and only while the rows do not fit the viewport. */
  protected readonly showOverview = computed(() => this.overviewMarkers().length > 0 && this.rows().length * this.rowHeight > this.viewportHeight());
  protected readonly previousAndNext = computed(() => {
    const open = this.open();
    const data = this.store.activeChanges();
    if (!open || !data) return { previous: null, next: null };
    const groups = groupsOf(data);
    const mode = this.store.fileListMode();
    const chosen = this.store.activeChosen();
    const chosenOf = (row: FileRow): ChosenFile => ({ ...row.file!, group: row.group, target: row.target });
    if (open.file.unchanged) {
      // An unchanged file has no place among the changed ones: the neighbours are the changed files before and after it in list order.
      // The open file takes its place in the list as a placeholder, so the one rule of `listRows` decides the order.
      const group = chosen?.group ?? (open.target.kind === "unstaged" ? "unstaged" : "files");
      const placeholder = placeholderFile(open.file.path);
      const withOpen = groupsOf(data, true).map((item) => (item.id === group ? { ...item, files: [...item.files, placeholder] } : item));
      const rows = listRows(withOpen, mode, []).filter((row): row is FileRow => row.type === "file");
      const at = rows.findIndex((row) => row.file === placeholder);
      const near = (step: number): ChosenFile | null => {
        for (let index = at + step; index >= 0 && index < rows.length; index += step) {
          if (rows[index].file) return chosenOf(rows[index]);
        }
        return null;
      };
      return at < 0 ? { previous: null, next: null } : { previous: near(-1), next: near(1) };
    }
    const fileRows = listRows(groups, mode, []).filter((row): row is FileRow => row.type === "file" && row.file !== null);
    const targetKeyOfOpen = targetKey([open.target]);
    const at = fileRows.findIndex((row) => row.group === (chosen?.group ?? null) && row.path === open.file.path);
    const byPath = at < 0 ? fileRows.findIndex((row) => row.path === open.file.path && targetKey([row.target]) === targetKeyOfOpen) : at;
    const index = at >= 0 ? at : byPath;
    return {
      previous: index > 0 ? chosenOf(fileRows[index - 1]) : null,
      next: index >= 0 && index < fileRows.length - 1 ? chosenOf(fileRows[index + 1]) : null,
    };
  });
  protected readonly targetDescription = computed(() => {
    const target = this.open()?.target;
    if (!target) return "";
    // A file behind a link is read from the working folder, also when it was opened from the list of a commit.
    const link = this.open()?.file.link;
    if (link !== undefined) return `In the working folder, behind the link ${link}`;
    if (this.unchanged()) {
      switch (target.kind) {
        case "commit": return `In commit ${target.hash.slice(0, 7)}`;
        case "stash": return `In stash ${target.hash.slice(0, 7)}`;
        case "unstaged": return "In the working folder";
        case "staged": return "In the index";
        case "compare": return `In ${target.other.slice(0, 7)}, the second side of the comparison`;
      }
    }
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
    const status = this.fileStatus();
    return status ? CHANGE_STATUS[status].label : "";
  });
  protected readonly sizes = computed(() => {
    const diff = this.diff();
    return diff ? `${this.formatSize(diff.oldSize)} → ${this.formatSize(diff.newSize)}` : "";
  });

  private choiceFile = "";
  private choiceHash = "";
  /** The path and the old path of the read that `choiceHash` belongs to, so that a line write takes path and hash from the same read. */
  private choiceRead: { path: string; oldPath: string | null } | null = null;
  private anchorKey: string | null = null;
  private previousDiff: FileDiff | null = null;
  private sourceAnchor: SourceAnchor | null = null;
  private initialMarkdownKey: string | null = null;
  private lastMarkdownPreview: MarkdownPreview | null = null;
  private restoreGeneration = 0;
  /** Where the app itself last scrolled the Markdown document; a scroll event that arrives there late must not undo a change selected since. */
  private revealedTop: number | null = null;
  private ignoredAnchorScrolls = 0;
  private copyTimer: ReturnType<typeof setTimeout> | undefined;
  protected readonly copied = signal(false);
  private readonly failedImages = signal<{ before: string | null; after: string | null }>({ before: null, after: null });
  private previousPreviewDiff: FileDiff | null = null;
  private previousPreviewKey: string | null = null;

  constructor() {
    // The icon rules load when the first diff header is shown, and not before.
    effect(() => {
      if (this.open()) untracked(() => this.store.loadFileIcons());
    });
    inject(DestroyRef).onDestroy(inject(Actions).registerDiff({
      markdown: this.markdownPath,
      layout: (layout) => this.setLayout(layout),
      view: (view) => this.setMarkdownView(view),
    }));
    // The numbers of the chosen lines belong to one read of the diff: another file or other lines in the file make them meaningless.
    effect(() => {
      const open = this.open();
      const file = this.fileKey(open);
      const hash = open?.diff?.hash ?? "";
      const read = open?.diff ? { path: open.diff.path, oldPath: open.file.oldPath } : null;
      untracked(() => {
        if (file !== this.choiceFile) {
          this.choiceFile = file;
          this.choiceHash = hash;
          this.choiceRead = read;
          this.focusAt = null;
          this.clearChoice();
        } else if (hash !== this.choiceHash) {
          // The same file was read again with other lines: the chosen numbers are meaningless now, but the message of a refusal stays.
          this.choiceHash = hash;
          this.choiceRead = read;
          this.clearChoice(false);
          this.returnFocusAfterWrite();
        }
      });
    });
    effect(() => {
      const open = this.open();
      const currentDiff = open?.diff ?? null;
      const previewKey = open ? `${targetKey([open.target])}|${open.file.path}` : null;
      if (previewKey !== this.previousPreviewKey || currentDiff !== this.previousPreviewDiff) {
        this.previousPreviewKey = previewKey;
        this.previousPreviewDiff = currentDiff;
        this.failedImages.set({ before: null, after: null });
      }
    });

    // The overview marks follow the rendered geometry: they are measured again after a resize, a rewrap, a refresh or a new file.
    effect((onCleanup) => {
      const viewport = this.markdownViewport()?.nativeElement;
      const content = this.markdownContent()?.nativeElement;
      const preview = this.open()?.markdownPreview;
      if (!viewport || !content || !preview || preview.reason) {
        this.markdownOverviewMarkers.set([]);
        return;
      }
      let frame = 0;
      const measure = () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          const total = viewport.scrollHeight;
          if (total <= 0) { this.markdownOverviewMarkers.set([]); return; }
          const origin = viewport.getBoundingClientRect().top - viewport.scrollTop;
          const spans = new Map<string, { top: number; bottom: number }>();
          content.querySelectorAll<HTMLElement>("[data-change-id]").forEach((element) => {
            const id = element.dataset["changeId"];
            if (!id) return;
            const rect = element.getBoundingClientRect();
            const span = spans.get(id);
            if (span) { span.top = Math.min(span.top, rect.top - origin); span.bottom = Math.max(span.bottom, rect.bottom - origin); }
            else spans.set(id, { top: rect.top - origin, bottom: rect.bottom - origin });
          });
          this.markdownOverviewMarkers.set(preview.changes.flatMap((change) => {
            const span = spans.get(change.id);
            return span ? [{ id: change.id, top: span.top / total * 100, height: (span.bottom - span.top) / total * 100, kind: change.kind === "changed" ? "replacement" : change.kind }] : [];
          }));
        });
      };
      const resize = new ResizeObserver(measure);
      resize.observe(viewport);
      resize.observe(content);
      const mutation = new MutationObserver(measure);
      mutation.observe(content, { childList: true, subtree: true });
      measure();
      onCleanup(() => { mutation.disconnect(); resize.disconnect(); cancelAnimationFrame(frame); });
    });

    effect((onCleanup) => {
      const viewport = this.viewport()?.elementRef.nativeElement;
      const rail = this.horizontalRail()?.nativeElement;
      if (!viewport || !rail) return;
      const measure = () => {
        this.viewportWidth.set(viewport.clientWidth);
        this.viewportHeight.set(viewport.clientHeight);
        this.horizontalRailWidth.set(rail.clientWidth);
      };
      const observer = new ResizeObserver(measure);
      observer.observe(viewport);
      observer.observe(rail);
      measure();
      onCleanup(() => observer.disconnect());
    });

    effect((onCleanup) => {
      const viewport = this.viewport();
      if (!viewport) return;
      const subscription = viewport.elementScrolled().subscribe(() => untracked(() => {
        if (this.ignoredAnchorScrolls === 0) this.rememberTopLine();
      }));
      onCleanup(() => subscription.unsubscribe());
    });

    effect(() => {
      const id = this.store.activeId();
      const open = this.open();
      const fileKey = id && open ? this.viewKey(id, open) : null;
      const diff = open?.diff ?? null;
      if (fileKey !== this.anchorKey) {
        this.anchorKey = fileKey;
        this.restoreGeneration++;
        this.sourceAnchor = null;
        this.previousDiff = diff;
        this.horizontalOffset.set(0);
        queueMicrotask(() => { if (this.horizontalRail()) this.horizontalRail()!.nativeElement.scrollLeft = 0; });
        return;
      }
      if (!diff || diff === this.previousDiff) return;
      this.previousDiff = diff;
      if (!fileKey || this.sourceAnchor === null || (this.markdownPath() && open?.markdownView !== "source")) return;
      const generation = ++this.restoreGeneration;
      const wanted = this.sourceAnchor;
      const key = fileKey;
      requestAnimationFrame(() => {
        if (generation !== this.restoreGeneration || this.currentViewKey() !== key) return;
        this.scrollToSourceAnchor(wanted, key, generation);
      });
    });

    effect(() => {
      const id = this.store.activeId();
      const open = this.open();
      const preview = open?.markdownPreview ?? null;
      if (!id || !open || !preview || open.markdownView !== "rendered") return;
      const key = this.viewKey(id, open);
      const initial = key !== this.initialMarkdownKey;
      const refreshed = !initial && preview !== this.lastMarkdownPreview;
      this.initialMarkdownKey = key;
      this.lastMarkdownPreview = preview;
      if (!initial && !refreshed) return;
      if (initial && this.sourceAnchor) {
        const wanted = this.sourceAnchor.line - 1;
        let nearest = 0, distance = Number.POSITIVE_INFINITY;
        preview.changes.forEach((entry, index) => {
          const candidate = this.sourceAnchor?.side === "old" ? entry.oldStart ?? entry.newStart : entry.newStart ?? entry.oldStart;
          const next = candidate === null ? Number.POSITIVE_INFINITY : Math.abs(candidate - wanted);
          if (next < distance) { nearest = index; distance = next; }
        });
        this.store.setMarkdownChangeIndex(id, nearest);
      }
      const generation = ++this.restoreGeneration;
      requestAnimationFrame(() => {
        if (generation !== this.restoreGeneration || this.currentViewKey() !== key) return;
        this.scrollToActiveMarkdownChange();
      });
    });
  }

  protected trackRow(index: number, row: ViewRow): string {
    if (row.type === "hunk") return `hunk-${row.id}`;
    return row.type === "fold" ? `fold-${row.id}` : `line-${"index" in row ? row.index : `${row.left?.index ?? "x"}-${row.right?.index ?? "x"}`}`;
  }

  protected layout(): DiffLayout {
    return this.store.diffLayout();
  }

  protected async setLayout(layout: DiffLayout): Promise<void> {
    const id = this.store.activeId();
    const open = this.open();
    const key = id && open ? this.viewKey(id, open) : null;
    if (id && open && key && open.markdownView === "source" && this.markdownPath()) {
      if (!this.rememberSelectedSourcePassage(open)) this.rememberTopLine();
      const anchor = this.sourceAnchor;
      const generation = ++this.restoreGeneration;
      this.store.setDiffLayout(layout);
      if (anchor) requestAnimationFrame(() => this.scrollToSourceAnchor(anchor, key, generation));
      return;
    }
    this.store.setDiffLayout(layout);
  }

  protected async setMarkdownView(view: "rendered" | "source"): Promise<void> {
    const id = this.store.activeId();
    const open = this.open();
    if (!id || !open) return;
    const key = this.viewKey(id, open);
    const generation = ++this.restoreGeneration;
    if (view === "source") {
      const change = open.markdownPreview?.changes[open.markdownChangeIndex];
      const side = change?.newStart !== null && change?.newStart !== undefined && change.newEnd !== change.newStart ? "new" : "old";
      const line = side === "new" ? change?.newStart : change?.oldStart;
      if (line !== null && line !== undefined) this.sourceAnchor = { line: line + 1, side };
    } else {
      if (!this.rememberSelectedSourcePassage(open)) this.rememberTopLine();
    }
    this.store.setMarkdownView(view);
    await this.store.setOpenMarkdownView(id, view, this.store.ignoreWhitespace());
    if (this.currentViewKey() !== key) return;
    if (view === "rendered") {
      const current = this.open();
      const changes = current?.markdownPreview?.changes ?? [];
      if (changes.length && this.sourceAnchor !== null) {
        const wanted = this.sourceAnchor.line - 1;
        let nearest = 0, distance = Number.POSITIVE_INFINITY;
        changes.forEach((entry, index) => {
          const candidate = this.sourceAnchor?.side === "old" ? entry.oldStart ?? entry.newStart : entry.newStart ?? entry.oldStart;
          const next = candidate === null ? Number.POSITIVE_INFINITY : Math.abs(candidate - wanted);
          if (next < distance) { nearest = index; distance = next; }
        });
        this.store.setMarkdownChangeIndex(id, nearest);
      }
      const scrollGeneration = ++this.restoreGeneration;
      requestAnimationFrame(() => {
        if (scrollGeneration === this.restoreGeneration && this.currentViewKey() === key) this.scrollToActiveMarkdownChange();
      });
    } else if (generation === this.restoreGeneration && this.sourceAnchor !== null) {
      this.scrollToSourceAnchor(this.sourceAnchor, key, generation);
    }
  }

  protected moveMarkdownChange(direction: -1 | 1): void {
    const id = this.store.activeId();
    const open = this.open();
    const count = open?.markdownPreview?.changes.length ?? 0;
    if (!id || count === 0) return;
    const index = Math.max(0, Math.min(open!.markdownChangeIndex + direction, count - 1));
    const key = this.viewKey(id, open!);
    const generation = ++this.restoreGeneration;
    this.store.setMarkdownChangeIndex(id, index);
    requestAnimationFrame(() => {
      if (generation === this.restoreGeneration && this.currentViewKey() === key && this.open()?.markdownChangeIndex === index) this.scrollToActiveMarkdownChange();
    });
  }

  protected markdownScrolled(event: Event): void {
    const id = this.store.activeId();
    const open = this.open();
    const change = open?.markdownPreview?.changes ?? [];
    if (!id || change.length < 2) return;
    // The current change stays current while any part of it is inside the document's visible area, so a scroll that the app made to
    // reveal it never changes the selection. Only after it has left the view, the change in view that is nearest the side it left by
    // becomes current: the first one in view after it left above, the last one in view after it left below. With none in view it stays.
    const viewport = event.currentTarget as HTMLElement;
    if (this.revealedTop !== null) {
      if (Math.abs(viewport.scrollTop - this.revealedTop) < 1) return;
      this.revealedTop = null;
    }
    const area = viewport.getBoundingClientRect();
    const visible = new Set<string>();
    let currentTop = Number.POSITIVE_INFINITY, currentBottom = Number.NEGATIVE_INFINITY;
    for (const element of Array.from(viewport.querySelectorAll<HTMLElement>("[data-change-id]"))) {
      const changeId = element.dataset["changeId"];
      if (!changeId) continue;
      const rect = element.getBoundingClientRect();
      if (rect.bottom <= area.top || rect.top >= area.bottom) {
        if (changeId === change[open.markdownChangeIndex]?.id) { currentTop = Math.min(currentTop, rect.top); currentBottom = Math.max(currentBottom, rect.bottom); }
        continue;
      }
      visible.add(changeId);
    }
    if (visible.size === 0 || visible.has(change[open.markdownChangeIndex]?.id ?? "")) return;
    const inView = change.map((entry, index) => ({ entry, index })).filter(({ entry }) => visible.has(entry.id));
    const leftAbove = currentBottom <= area.top || currentTop === Number.POSITIVE_INFINITY;
    const target = leftAbove ? inView[0] : inView[inView.length - 1];
    if (target && target.index !== open.markdownChangeIndex) this.store.setMarkdownChangeIndex(id, target.index);
  }

  protected horizontalWheel(event: WheelEvent): void {
    const rail = this.horizontalRail()?.nativeElement;
    if (!rail) return;
    const delta = event.deltaX || (event.shiftKey ? event.deltaY : 0);
    if (delta === 0) return;
    if (event.deltaY !== 0 && !event.shiftKey) {
      const viewport = this.viewport()?.elementRef.nativeElement as HTMLElement | undefined;
      if (viewport) viewport.scrollTop += event.deltaY;
    }
    event.preventDefault();
    rail.scrollLeft += delta;
    this.horizontalOffset.set(rail.scrollLeft);
  }

  protected syncHorizontalScroll(event: Event): void {
    this.horizontalOffset.set((event.target as HTMLElement).scrollLeft);
  }

  private dragStartX = 0;
  private dragStartOffset = 0;

  protected startHorizontalDrag(event: PointerEvent): void {
    const rail = this.horizontalRail()?.nativeElement;
    if (!rail) return;
    event.preventDefault();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.dragStartX = event.clientX;
    this.dragStartOffset = rail.scrollLeft;
  }

  protected moveHorizontalDrag(event: PointerEvent): void {
    if (!(event.buttons & 1)) return;
    const rail = this.horizontalRail()?.nativeElement;
    if (!rail) return;
    const thumb = this.horizontalThumb();
    const thumbWidth = rail.clientWidth * thumb.width / 100;
    const travel = rail.clientWidth - thumbWidth;
    if (travel <= 0) return;
    const maxOffset = rail.scrollWidth - rail.clientWidth;
    rail.scrollLeft = this.dragStartOffset + (event.clientX - this.dragStartX) * maxOffset / travel;
    this.horizontalOffset.set(rail.scrollLeft);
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

  protected expandFold(fold: FoldRow, direction: "above" | "below" | "all", button?: HTMLElement): void {
    const id = this.store.activeId();
    if (!id) return;
    // When the focused button goes away with its row (Show all, or a Show more that empties the run), the focus goes to the first drawn
    // button after the run, so that Tab continues from there. When no button after the run is drawn, it goes to a row at the run's place
    // (the row that now shows the run's first opened line, else the last drawn row), so that Tab still moves forward and not from the top;
    // the diff body takes it only when no row is drawn.
    const hadFocus = !!button && document.activeElement === button;
    // The rows after the run, found again by identity: the position of the buttons on the screen is not settled while the list is redrawn.
    const following: Element[] = [];
    for (let row = hadFocus ? button!.closest(".diff-row")?.nextElementSibling : null; row; row = row.nextElementSibling) following.push(row);
    const place = Math.max(0, this.rows().findIndex((row) => row.type === "fold" && row.id === fold.id));
    const opened = this.open()?.folds[fold.id];
    const originalLength = fold.end - fold.start + (opened?.above ?? 0) + (opened?.below ?? 0);
    this.store.expandFold(id, fold.id, direction, originalLength);
    if (hadFocus) {
      afterNextRender(() => {
        if (button!.isConnected) return;
        const viewport = this.viewport();
        const element = viewport?.elementRef.nativeElement;
        if (!viewport || !element) return;
        const anchor = following.find((row) => row.isConnected);
        const next = anchor
          ? Array.from(element.querySelectorAll<HTMLElement>(".diff-row button:not([disabled])")).find((candidate) => !!(anchor.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_FOLLOWING))
          : undefined;
        if (next) {
          next.focus({ preventScroll: true });
          return;
        }
        const drawn = element.querySelectorAll<HTMLElement>(".diff-row");
        const row = drawn[Math.min(Math.max(place - viewport.getRenderedRange().start, 0), drawn.length - 1)];
        if (!row) {
          element.focus({ preventScroll: true });
          return;
        }
        row.tabIndex = -1;
        // The row is only a place for Tab to start from: it lets go of the focus when the view scrolls, before the list recycles it.
        // The focus then goes to the diff body, as in the no-row case, so the arrow and page keys keep scrolling; a row that lost the
        // focus another way (Tab, a click) has already removed this listener.
        const release = () => {
          const held = document.activeElement === row;
          row.blur();
          if (held) element.focus({ preventScroll: true });
        };
        element.addEventListener("scroll", release, { once: true });
        // WebKit does not always scroll a container from an arrow or page key pressed on a focused row (seen on macOS). While the row holds
        // the focus, these keys hand the focus to the diff body and scroll it by hand, by the distance Chromium uses (40 px, 87.5% of the height).
        const keys = (event: KeyboardEvent) => {
          if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
          const page = element.clientHeight * 0.875;
          const delta = { ArrowUp: -40, ArrowDown: 40, PageUp: -page, PageDown: page }[event.key];
          if (delta === undefined) return;
          if (event.target !== row && event.target !== element) return;
          event.preventDefault();
          if (event.target === row) {
            element.focus({ preventScroll: true });
            // The diff body keeps the keys by hand until it loses the focus: the next key must not wait for the engine to scroll a focused container.
            element.addEventListener("keydown", keys);
            element.addEventListener("blur", () => element.removeEventListener("keydown", keys), { once: true });
          }
          element.scrollTop += delta;
        };
        row.addEventListener("keydown", keys);
        row.addEventListener("blur", () => {
          row.removeAttribute("tabindex");
          row.removeEventListener("keydown", keys);
          element.removeEventListener("scroll", release);
        }, { once: true });
        row.focus({ preventScroll: true });
      }, { injector: this.injector });
    }
  }

  protected showAnyway(): void {
    const id = this.store.activeId();
    if (id) void this.store.showAnyway(id, this.store.ignoreWhitespace());
  }

  protected navigate(file: ChosenFile | null): void {
    const id = this.store.activeId();
    if (!id || !file) return;
    if (this.store.fileListMode() !== "path") {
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
    if (this.store.overlay()) return;
    if (!this.open()) return;
    // Escape first lets go of the chosen lines, then closes the diff.
    if (this.chosenLines().size > 0) {
      event.preventDefault();
      event.stopPropagation();
      this.clearChoice();
      return;
    }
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
    return colorParts(line.text, tokens ?? [], marks, line.kind, this.store.codeThemes());
  }

  protected cellParts(cell: Cell): ColoredPart[] {
    const line = this.lines()[cell.index];
    return line ? this.parts(line, cell.index, cell.kind === "removed" ? "old" : "new") : [{ text: cell.text, light: null, dark: null, marked: false }];
  }

  protected isFold(row: ViewRow): row is FoldRow {
    return row.type === "fold";
  }

  protected isHunk(row: ViewRow): row is HunkRow {
    return row.type === "hunk";
  }

  protected isPair(row: ViewRow): row is SideBySideRow & { type: "pair" } {
    return row.type === "pair";
  }

  protected noFinalNewline(line: DiffLine, side: "old" | "new"): boolean {
    const diff = this.diff();
    if (!diff) return false;
    return side === "old" ? line.oldNumber === this.oldLineCount() && diff.oldNoFinalNewline : line.newNumber === this.newLineCount() && diff.newNoFinalNewline;
  }

  protected specialName(kind: FileDiffKind): string {
    if (this.unchanged()) {
      switch (kind) {
        case "symbolicLink": return "Symbolic link";
        case "submodule": return "Submodule";
        case "tooLarge": return "This file is too large to open automatically.";
        case "text": return "This file is empty.";
      }
    }
    switch (kind) {
      case "binary": return "Binary file";
      case "modeOnly": return "File mode changed";
      case "symbolicLink": return "Symbolic link target changed";
      case "submodule": return "Submodule commit changed";
      case "lineEndingsOnly": return "Only line endings changed";
      case "emptyAdded": return "An empty file was added";
      case "emptyDeleted": return "An empty file was deleted";
      case "whitespaceOnly": return "Only whitespace changed";
      case "statusOnly": return this.diff()?.newMode === "160000" ? "Git lists this submodule as changed" : "Git lists this file as changed, but its content is the same";
      case "unchanged": return "This file has no changes any more.";
      case "tooLarge": return "This diff is too large to open automatically.";
      case "text": return "";
    }
  }

  protected isChosen(index: number | undefined): boolean {
    return index !== undefined && this.chosenLines().has(index);
  }

  /** The gutter of a changed line can be clicked. */
  protected choosable(kind: DiffLine["kind"]): boolean {
    return this.choosing() && kind !== "context";
  }

  protected gutterDown(event: MouseEvent, kind: DiffLine["kind"]): void {
    // Shift+click must not select text, and the click must not leave the diff without the keyboard.
    if (this.choosable(kind)) event.preventDefault();
  }

  /** Click chooses the line, Shift extends from the last chosen line, Ctrl (Cmd on a Mac) toggles it. */
  protected gutter(index: number, event: MouseEvent): void {
    const line = this.lines()[index];
    if (!line || !this.choosable(line.kind)) return;
    this.viewport()?.elementRef.nativeElement.focus({ preventScroll: true });
    this.lineError.set(null);
    this.selection.click(index, { shift: event.shiftKey, toggle: event.ctrlKey || event.metaKey });
  }

  protected clearChoice(withMessage = true): void {
    this.selection.clear();
    if (withMessage) this.lineError.set(null);
  }

  /** The keyboard's way to choose: arrows move between the changed lines (Shift extends), Space chooses the line the cursor is on. */
  protected choiceKey(event: KeyboardEvent): void {
    // A key on a button inside the diff, such as Stage hunk or Show more, belongs to the button.
    if (event.target !== event.currentTarget) return;
    if (!this.choosing() || event.altKey || event.ctrlKey || event.metaKey) return;
    if (this.changedLines().length === 0) return;
    if (event.key === " ") {
      if (this.cursor() === null) return;
      event.preventDefault();
      this.lineError.set(null);
      this.selection.space();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const next = this.selection.arrow(event.key === "ArrowDown" ? "down" : "up", event.shiftKey);
    if (next === null) return;
    this.lineError.set(null);
    this.revealLine(next);
  }

  private revealLine(index: number): void {
    const viewport = this.viewport();
    if (!viewport) return;
    const at = this.rows().findIndex((row) => (row.type === "line" ? row.index === index : row.type === "pair" ? row.left?.index === index || row.right?.index === index : false));
    if (at < 0) return;
    const top = at * DIFF_ROW_HEIGHT;
    const offset = viewport.measureScrollOffset();
    const size = viewport.getViewportSize();
    if (top < offset) viewport.scrollToOffset(top);
    else if (top + DIFF_ROW_HEIGHT > offset + size) viewport.scrollToOffset(top + DIFF_ROW_HEIGHT - size);
  }

  /** Stage, unstage or discard the chosen lines. */
  protected actOnChosen(action: FileWriteAction): void {
    this.act(action, [...this.chosenLines()].sort((a, b) => a - b));
  }

  protected actOnHunk(action: FileWriteAction, hunk: Hunk): void {
    this.act(action, hunk.changed);
  }

  protected actionLabel(action: FileWriteAction): string {
    return action === "stage" ? "Stage" : action === "unstage" ? "Unstage" : "Discard";
  }

  /** Discarding asks first and says how many lines will be lost; the other actions lose nothing. */
  private act(action: FileWriteAction, lines: number[]): void {
    const open = this.open();
    const diff = this.diff();
    const id = this.store.activeId();
    const read = this.choiceRead;
    if (!id || !open || !diff?.hash || !this.choiceHash || !read || lines.length === 0 || this.linesWorking()) return;
    // The numbers, the file and the hash belong to the one read of the diff that the user chose from: the view's `choiceHash` and its
    // path change in the same render as the rows and the choice, while the signal may already hold a newer read. A file that changed
    // since is refused by the server, and not cut at the old numbers.
    const request = { path: read.path, oldPath: read.oldPath, hash: this.choiceHash, lines };
    const file = this.fileKey(open);
    const count = `${lines.length} ${lines.length === 1 ? "line" : "lines"}`;
    const run = () => void this.write(id, action, request, file);
    if (action !== "discard") {
      run();
      return;
    }
    this.store.askConfirmation({
      title: `Discard ${count} of ${diff.path}?`,
      lines: [`${count} will be lost from the working folder. This cannot be undone.`],
      items: [],
      confirm: "Discard",
      run,
    });
  }

  private async write(id: string, action: FileWriteAction, request: { path: string; oldPath: string | null; hash: string; lines: number[] }, file: string): Promise<void> {
    this.focusAt = request.lines[0] ?? null;
    const message = await this.store.writeLines(id, action, request);
    // Another tab or another file may be open now: the answer is not about what the user sees then.
    if (this.store.activeId() !== id || this.fileKey(this.open()) !== file) {
      this.focusAt = null;
      return;
    }
    this.lineError.set(message);
    if (message === null) {
      // The own-write notice reads the diff again; the cursor and the focus follow it (see the effect on the hash).
      this.selection.clearChosen();
      return;
    }
    // A refusal that reached the queue is followed by the same notice as any write, which reads the diff again.
    this.focusAt = null;
    if (focusIsFree(this.host.nativeElement)) this.returnToDiff();
  }

  private fileKey(open: OpenDiff | null | undefined): string {
    return open ? `${targetKey([open.target])}|${open.file.path}` : "";
  }

  /** Returns the keyboard to the diff after a successful write, once, on the first read that follows it. */
  private returnFocusAfterWrite(): void {
    if (this.focusAt === null) return;
    // The first read after the write uses the pending return, whatever it found; later reads must not take the focus again.
    if (focusIsFree(this.host.nativeElement)) this.returnToDiff();
    else this.focusAt = null;
  }

  /** Gives the keyboard back to the diff after an action removed the button that had it, with the cursor on the changed line nearest to the one acted on. */
  private returnToDiff(): void {
    const at = this.focusAt;
    this.focusAt = null;
    if (at !== null) {
      const next = this.selection.moveToNearest(at);
      if (next !== null) this.revealLine(next);
    }
    this.viewport()?.elementRef.nativeElement.focus({ preventScroll: true });
  }

  protected dismissLineError(): void {
    this.lineError.set(null);
  }

  protected formatSize(size: number | null): string {
    if (size === null) return "not present";
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  }

  protected hasRasterCandidate(file: FileDiff): boolean {
    const raster = (path: string | null) => !!path && /\.(png|jpe?g|gif|webp)$/i.test(path);
    return file.oldImage != null || file.newImage != null || raster(file.path) || raster(file.oldPath);
  }

  protected imageSource(image: RasterPreview): string {
    return `data:${image.mediaType};base64,${image.data}`;
  }

  protected imageFailed(side: "before" | "after", source: string): boolean {
    return this.failedImages()[side] === source;
  }

  protected markImageFailed(side: "before" | "after", source: string): void {
    this.failedImages.update((failed) => ({ ...failed, [side]: source }));
  }

  private rememberTopLine(): void {
    if (!this.diff() || this.diff()?.kind !== "text") return;
    const element = this.viewport()?.elementRef.nativeElement;
    if (!element) return;
    const top = element.getBoundingClientRect().top;
    const candidates = Array.from(element.querySelectorAll<HTMLElement>("[data-new-line], [data-old-line]"))
      .map((line) => ({ line, top: line.getBoundingClientRect().top }))
      .filter(({ top: lineTop }) => lineTop >= top - 1)
      .sort((a, b) => a.top - b.top);
    const firstTop = candidates[0]?.top;
    const firstRow = firstTop === undefined ? [] : candidates.filter((candidate) => Math.abs(candidate.top - firstTop) < 1);
    const visible = firstRow.find(({ line }) => line.dataset["newLine"] !== undefined)?.line ?? firstRow[0]?.line;
    if (!visible) return;
    const newLine = Number(visible.dataset["newLine"]);
    if (Number.isFinite(newLine) && newLine > 0) {
      this.sourceAnchor = { line: newLine, side: "new" };
      return;
    }
    const oldLine = Number(visible.dataset["oldLine"]);
    if (Number.isFinite(oldLine) && oldLine > 0) this.sourceAnchor = { line: oldLine, side: "old" };
  }

  private rememberSelectedSourcePassage(open: OpenDiff): boolean {
    const change = open.markdownPreview?.changes[open.markdownChangeIndex];
    const viewport = this.viewport()?.elementRef.nativeElement;
    if (!change || !viewport) return false;
    const side: SourceAnchor["side"] = change.newStart !== null && change.newStart !== change.newEnd ? "new" : "old";
    const line = side === "new" ? change.newStart : change.oldStart;
    if (line === null) return false;
    const lineAttribute = side === "old" ? "oldLine" : "newLine";
    const bounds = viewport.getBoundingClientRect();
    const visible = Array.from(viewport.querySelectorAll<HTMLElement>(`[data-${side}-line]`)).some((element) => {
      const number = Number(element.dataset[lineAttribute]);
      if (number !== line + 1) return false;
      const rect = element.getBoundingClientRect();
      return rect.bottom > bounds.top && rect.top < bounds.bottom;
    });
    if (!visible) return false;
    this.sourceAnchor = { line: line + 1, side };
    return true;
  }

  private rowForLine(number: number, side: SourceAnchor["side"]): { index: number; fold: FoldRow | null } {
    const rows = this.rows();
    let before = 0;
    for (let index = 0; index < rows.length; index++) {
      const row = rows[index];
      if (row.type === "hunk") continue;
      if (row.type === "fold") {
        const range = this.foldRange(row, side);
        if (range && number >= range[0] && number <= range[1]) return { index, fold: row };
        if (range && range[0] < number) before = index;
        continue;
      }
      const line = this.lineForRow(row, side);
      if (line === number) return { index, fold: null };
      if (line !== null && line < number) before = index;
      if (line !== null && line > number) return { index: before, fold: null };
    }
    return { index: Math.max(0, Math.min(before, rows.length - 1)), fold: null };
  }

  private lineForRow(row: ViewRow, side: SourceAnchor["side"]): number | null {
    if (row.type === "fold" || row.type === "hunk") return null;
    if (row.type === "line") return side === "old" ? row.line.oldNumber : row.line.newNumber;
    const cell = side === "old" ? row.left : row.right;
    return cell?.number ?? null;
  }

  private foldRange(row: FoldRow, side: SourceAnchor["side"]): [number, number] | null {
    const lines = this.lines();
    let first: number | null = null;
    let last: number | null = null;
    for (let index = row.start; index < row.end; index++) {
      const number = side === "old" ? lines[index]?.oldNumber : lines[index]?.newNumber;
      if (number === null || number === undefined) continue;
      first ??= number;
      last = number;
    }
    return first === null || last === null ? null : [first, last];
  }

  private scrollToSourceAnchor(anchor: SourceAnchor, key: string, generation: number): void {
    if (generation !== this.restoreGeneration || this.currentViewKey() !== key) return;
    const id = this.store.activeId();
    if (!id) return;
    const target = this.rowForLine(anchor.line, anchor.side);
    if (target.fold) {
      this.store.expandFold(id, target.fold.id, "all");
      requestAnimationFrame(() => {
        if (generation !== this.restoreGeneration || this.currentViewKey() !== key) return;
        this.scrollSourceViewport(this.rowForLine(anchor.line, anchor.side).index);
      });
      return;
    }
    this.scrollSourceViewport(target.index);
  }

  private scrollSourceViewport(index: number): void {
    const viewport = this.viewport();
    if (!viewport) return;
    this.ignoredAnchorScrolls++;
    viewport.scrollToIndex(index, "auto");
    requestAnimationFrame(() => requestAnimationFrame(() => { this.ignoredAnchorScrolls = Math.max(0, this.ignoredAnchorScrolls - 1); }));
  }

  private scrollToActiveMarkdownChange(): void {
    const viewport = this.markdownViewport()?.nativeElement;
    viewport?.querySelector('[aria-current="location"]')?.scrollIntoView({ block: "center", behavior: "auto" });
    this.revealedTop = viewport?.scrollTop ?? null;
  }

  private viewKey(id: string, open: OpenDiff): string {
    return `${id}|${targetKey([open.target])}|${this.store.activeChosen()?.group ?? ""}|${open.file.path}`;
  }

  private currentViewKey(): string | null {
    const id = this.store.activeId();
    const open = this.open();
    return id && open ? this.viewKey(id, open) : null;
  }
}

function colorParts(text: string, tokens: readonly HighlightToken[], marks: readonly Span[], kind: DiffLine["kind"], themes: CodeThemes): ColoredPart[] {
  const background = kind === "added" ? 1 : kind === "removed" ? 2 : 0;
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
      const marked = marks.some((mark) => absolute < mark.end && absolute + (end - start) > mark.start);
      const indexOfFill = marked ? background + 2 : background;
      parts.push({
        text: token.text.slice(start, end),
        light: themes.light && token.light ? codeColor(token.light, themes.light.backgrounds[indexOfFill]) : token.light,
        dark: themes.dark && token.dark ? codeColor(token.dark, themes.dark.backgrounds[indexOfFill]) : token.dark,
        marked,
      });
    }
    offset = tokenEnd;
  }
  return parts.length > 0 ? parts : [{ text, light: null, dark: null, marked: false }];
}
