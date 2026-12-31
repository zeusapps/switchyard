import { CdkVirtualScrollViewport, ScrollingModule } from "@angular/cdk/scrolling";
import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, Injector, signal, untracked, viewChild } from "@angular/core";
import { DiffLayout } from "../../core/api-client";
import { codeColor } from "../../core/themes/color";
import { CodeThemes, HighlightToken } from "../../core/highlighting";
import { ChangedFile, FileDiff, FileDiffKind, FileWriteAction } from "../../core/repository-types";
import { AppStore } from "../../state/app.store";
import type { OpenDiff } from "../../state/with-diff";
import { ChosenFile, groupsOf, targetKey } from "../../state/with-changes";
import { Cell, DiffLine, FoldRow, Hunk, HunkRow, SideBySideRow, UnifiedRow, hunksOf, numberLines, sideBySideRows, sidesOf, unifiedRows, withHunkRows } from "./diff-rows";
import { LineChoice, LineChoiceState, lineChoiceOf } from "./line-choice";
import { Span, wordMarksByLine } from "./changed-words";
import { Actions, DiffKeyAction } from "../overlays/actions";
import { Panels } from "../keyboard/panels";
import { Navigation } from "../keyboard/navigation";
import { FileRow, listRows } from "../file-list/file-rows";
import { focusIsFree } from "../../shared/focus-free";
import { isMac } from "../../shared/platform";
import { FileIcon } from "../file-icon/file-icon";
import { CHANGE_STATUS, FileStatusBadge } from "../file-status-badge/file-status-badge";
import { MarkdownBlockView } from "./markdown-block-view";
import type { MarkdownPreview } from "./markdown-preview";
import { openSpecFileBeside, openSpecRows } from "../openspec-list/openspec-rows";
import { mainModifier } from "../../shared/platform";
import { Keycaps } from "../keyboard/keycaps";
import { KeyHint } from "../keyboard/key-hint";
import { KeyMap, keyText } from "../overlays/keymap";
import { RasterView } from "./raster-view";
import { PictureZoom } from "./picture-zoom";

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

/** The file before or after the open one: one of the changed files, or a file of the OpenSpec folder by its path below it. */
type Neighbor = ChosenFile | { openSpecPath: string };

/** A move to another file, or into the diff, that is carried out once the file is read. */
interface Arrival {
  /** The view that was left: the move waits for another one. Null for the view that is open. */
  from: string | null;
  /** Where the cursor goes: the first or the last change of the file, or the first one in view. */
  land: "first" | "last" | "here";
  /** The diff takes the focus. */
  focus: boolean;
}

/** Where a line written by a key or a button was, on the side that the write does not change. */
interface WrittenAt {
  side: "old" | "new";
  number: number;
}

interface SourceAnchor {
  line: number;
  side: "old" | "new";
}

/** The main reading view for one file. It renders text as bound text nodes and keeps only nearby rows in the DOM. */
@Component({
  selector: "app-diff-view",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ScrollingModule, FileStatusBadge, FileIcon, MarkdownBlockView, KeyHint, Keycaps, RasterView],
  templateUrl: "./diff-view.html",
  styleUrl: "./diff-view.scss",
  host: { "(diffenter)": "enter()" },
})
export class DiffView {
  protected readonly store = inject(AppStore);
  private readonly keys = inject(KeyMap);
  protected readonly closeKey = computed(() => this.keys.text("close-diff"));
  private readonly panels = inject(Panels);
  private readonly navigation = inject(Navigation);
  private readonly actions = inject(Actions);
  private readonly arriving = signal<Arrival | null>(null);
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
  private readonly raster = viewChild(RasterView);
  private readonly pictureZoom = inject(PictureZoom);
  /** The pictures in view, which the zoom commands run on; null while none is shown. */
  private readonly pictureControls = computed(() => {
    const raster = this.raster();
    return raster?.shown() ? raster : null;
  });
  /** What the zoom of a picture belongs to: the tab, the comparison and the file. */
  protected readonly pictureKey = computed(() => {
    const open = this.open();
    return open ? `${this.store.activeId()}|${open.file.openSpec !== undefined ? "disk" : targetKey([open.target])}|${open.file.path}` : "";
  });
  private readonly viewportWidth = signal(0);
  private readonly viewportHeight = signal(0);
  /** Where the code view is scrolled to, as it last said: which buttons of the changes are available depends on what is seen. */
  private readonly scrollOffset = signal(0);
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
  /** The changes of a text diff, which the next and previous change step through, also where nothing can be staged. */
  private readonly stops = computed<Hunk[]>(() => (this.diff()?.kind === "text" ? hunksOf(this.lines()) : []));
  protected readonly hunks = computed<Hunk[]>(() => (this.choosing() ? this.stops() : []));
  /**
   * The buttons and the counter for the changes of a code diff; null where the file has none. The counter names the change of the
   * cursor, and only the number of changes while there is no cursor. A button is available where its key stays in the file.
   */
  protected readonly changeSteps = computed(() => {
    const open = this.open();
    const changes = this.stops();
    if (!open || open.status === "failed" || open.nowChanged || this.unchanged() || changes.length === 0) return null;
    const top = this.scrollOffset();
    // What is seen depends on the height too, which the view's own element gives to `inView`.
    this.viewportHeight();
    const scrolledTo = this.scrolledTo();
    const cursor = this.cursor();
    const at = cursor === null ? -1 : changes.findIndex((hunk) => hunk.changed.includes(cursor));
    return {
      position: at >= 0 ? `${at + 1} of ${changes.length}` : `${changes.length} ${changes.length === 1 ? "change" : "changes"}`,
      previous: !!this.hunkBeside(-1, scrolledTo, top),
      next: !!this.hunkBeside(1, scrolledTo, top),
    };
    // Every scroll asks again: the view is drawn again only when a button or the counter differs.
  }, { equal: (a, b) => a?.position === b?.position && a?.previous === b?.previous && a?.next === b?.next });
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
  /** The row that shows each line, or the fold that hides it. Made once for the rows, as every scroll asks for the rows of many lines. */
  private readonly lineRows = computed(() => {
    const at: number[] = new Array(this.lines().length);
    this.rows().forEach((row, index) => {
      if (row.type === "line") at[row.index] = index;
      else if (row.type === "fold") at.fill(index, row.start, row.end);
      else if (row.type === "pair") {
        if (row.left) at[row.left.index] = index;
        if (row.right) at[row.right.index] = index;
      }
    });
    return at;
  });
  /** The lines that the user chose with the gutter or the keyboard, as indexes into the diff. They belong to one read of the diff. */
  private readonly selection = new LineChoiceState(() => this.changedLines());
  protected readonly chosenLines = this.selection.chosen;
  /** The line that the keyboard is on. */
  protected readonly cursor = this.selection.cursor;
  /**
   * A step was made while the diff did not have the focus, as from the changed files list: the cursor is then marked there too,
   * until the diff takes the focus. Without the mark a step between changes that are all on the screen shows nothing.
   */
  protected readonly stepped = signal(false);
  /** The hunk of the cursor, whose buttons show their keys; none while lines are chosen, as the key then acts on those. */
  protected readonly cursorHunk = computed(() => {
    const cursor = this.cursor();
    return cursor === null || this.chosenLines().size > 0 ? null : this.hunks().find((hunk) => hunk.changed.includes(cursor)) ?? null;
  });
  /** The tooltip of what the choice bar says while no line is chosen, with the keys of the key map. */
  protected readonly hintTitle = computed(() => {
    const mac = isMac();
    const staged = this.open()?.target.kind === "staged";
    const verb = staged ? "unstages" : "stages";
    const change = this.keys.text("stage-change");
    const whole = this.keys.text("stage-cursor");
    const discard = staged ? undefined : this.keys.text("discard-cursor");
    const sentences = [
      `${keyText("Shift+click", mac)} chooses a range and ${keyText("Mod+click", mac)} adds or removes a line.`,
      ...(change ? [`${change} ${verb} the chosen lines, or the change at the cursor.`] : []),
      ...(whole ? [`${whole} ${verb} the whole file.`] : []),
      ...(discard ? [`${discard} discards, after a question.`] : []),
    ];
    return sentences.join(" ");
  });
  /** After a line or hunk action: where it was, for the cursor to go on to the next change once the diff has been read again. */
  private focusAt: WrittenAt | null = null;
  /** Where the last scroll by command left the view: if it is still there at the next step, that one goes on from the cursor, seen or not. */
  private readonly scrolledTo = signal<number | null>(null);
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
  protected readonly previousAndNext = computed((): { previous: Neighbor | null; next: Neighbor | null } => {
    const open = this.open();
    // A file of the OpenSpec folder has no place among the changed files: its neighbours are in its own folder.
    if (open?.file.openSpec !== undefined) return this.besideInFolder(open.file.openSpec);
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
    if (this.open()?.file.openSpec !== undefined) return "On disk now";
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
        case "compareWorking": return "In the working folder";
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
      case "compareWorking": return `${target.base.slice(0, 7)} against the uncommitted changes${target.sinceSplit ? " since the split" : ""}`;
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

  constructor() {
    // Every opened file, also one without a picture: a picture that comes back later starts at its top again.
    effect(() => this.pictureZoom.open(this.pictureKey()));
    inject(DestroyRef).onDestroy(() => this.pictureZoom.open(""));
    // The icon rules load when the first diff header is shown, and not before.
    effect(() => {
      if (this.open()) untracked(() => this.store.loadFileIcons());
    });
    inject(DestroyRef).onDestroy(this.actions.registerDiff({
      markdown: this.markdownPath,
      layout: (layout) => this.setLayout(layout),
      view: (view) => this.setMarkdownView(view),
      back: (byKey) => this.back(byKey),
      letGo: () => {
        const chosen = this.chosenLines().size > 0;
        if (chosen) this.letGoOfLines();
        return chosen;
      },
      hasFile: (step) => !!this.neighbor(step),
      file: (step) => this.goToFile(step, "first"),
      step: (direction) => this.step(direction),
      scroll: (direction) => this.scroll(direction),
      change: (discard) => this.keyChange(discard),
      hasWholeFile: () => this.hasWholeFile(),
      wholeFile: () => this.setWholeFile(!this.open()?.wholeFile),
      keep: () => this.keep(),
      picture: () => this.pictureControls(),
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

    // A move waits for its file to be read, and for the rendered view of a Markdown file.
    effect(() => {
      const wanted = this.arriving();
      const id = this.store.activeId();
      const open = this.open();
      if (!wanted || !id || !open) return;
      const key = this.viewKey(id, open);
      if (key === wanted.from) return;
      const rendered = this.markdownPath() && open.markdownView === "rendered";
      const ready = open.status === "failed" || (open.status === "ready" && (!rendered || !!open.markdownPreview));
      untracked(() => {
        if (!ready) {
          // The old content goes away: the view itself holds the focus until the new one is there.
          if (wanted.focus && focusIsFree(this.host.nativeElement)) this.host.nativeElement.querySelector<HTMLElement>(".viewer")?.focus({ preventScroll: true });
          return;
        }
        this.arriving.set(null);
        requestAnimationFrame(() => requestAnimationFrame(() => this.arrive(wanted, key)));
      });
    });

    effect((onCleanup) => {
      const viewport = this.viewport();
      if (!viewport) return;
      // A new view starts elsewhere than the one before, and says so by no scroll event.
      this.scrollOffset.set(viewport.elementRef.nativeElement.scrollTop);
      const subscription = viewport.elementScrolled().subscribe(() => untracked(() => {
        // Moved since the scroll by command, as by the wheel or the scroll bar: that place counts no more, also when the view comes back to it.
        if (viewport.elementRef.nativeElement.scrollTop !== this.scrolledTo()) this.scrolledTo.set(null);
        if (this.ignoredAnchorScrolls === 0) this.rememberTopLine();
        this.scrollOffset.set(viewport.elementRef.nativeElement.scrollTop);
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
        this.scrolledTo.set(null);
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
    this.keepPlace(() => this.store.setDiffLayout(layout));
  }

  protected async setMarkdownView(view: "rendered" | "source"): Promise<void> {
    const id = this.store.activeId();
    const open = this.open();
    if (!id || !open) return;
    const key = this.viewKey(id, open);
    const generation = ++this.restoreGeneration;
    // The rendered and the source view are different elements: the focus goes on to the one that comes.
    const held = this.host.nativeElement.contains(document.activeElement) && !!document.activeElement?.matches(".diff-viewport, .markdown-document");
    if (held) this.host.nativeElement.querySelector<HTMLElement>(".viewer")?.focus({ preventScroll: true });
    if (view === "source") {
      const change = open.markdownPreview?.changes[open.markdownChangeIndex];
      const side = change?.newStart !== null && change?.newStart !== undefined && change.newEnd !== change.newStart ? "new" : "old";
      const line = side === "new" ? change?.newStart : change?.oldStart;
      if (line !== null && line !== undefined) this.sourceAnchor = { line: line + 1, side };
    } else {
      if (!this.rememberCursorLine() && !this.rememberSelectedSourcePassage(open)) this.rememberTopLine();
    }
    this.store.setMarkdownView(view);
    await this.store.setOpenMarkdownView(id, view, this.store.ignoreWhitespace());
    if (this.currentViewKey() !== key) return;
    if (held) {
      requestAnimationFrame(() => {
        if (this.currentViewKey() === key && focusIsFree(this.host.nativeElement)) this.focusContent();
      });
    }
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
      this.placeAt(this.sourceAnchor);
    }
  }

  /** Puts the cursor on the change at or after a line of one side, so that the keys go on from the passage that was read. */
  private placeAt(anchor: SourceAnchor): void {
    const line = this.changedLines().find((index) => (anchor.side === "new" ? this.lines()[index].newNumber : this.lines()[index].oldNumber) === anchor.line);
    if (line !== undefined) this.selection.place(line);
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
    this.setWholeFile((event.target as HTMLInputElement).checked);
  }

  private setWholeFile(whole: boolean): void {
    const id = this.store.activeId();
    if (id) this.keepPlace(() => this.store.setWholeFile(id, whole));
  }

  private hasWholeFile(): boolean {
    const open = this.open();
    return !this.unchanged() && this.diff()?.kind === "text" && this.lines().length > 0 && !(this.markdownPath() && open?.markdownView === "rendered");
  }

  /** Switches the view with the line that was being read at the same height: the cursor's line, else a change, else the top line. */
  private keepPlace(change: () => void): void {
    const element = this.viewport()?.elementRef.nativeElement;
    const key = this.currentViewKey();
    const cursor = this.cursor();
    const line = !element ? null : cursor !== null && this.inView(cursor) ? cursor : this.changedLines().find((index) => this.inView(index)) ?? this.topLine();
    const offset = line === null ? 0 : this.rowOf(line) * DIFF_ROW_HEIGHT - element!.scrollTop;
    const scrolled = !!element && element.scrollTop === this.scrolledTo();
    change();
    if (line === null) return;
    const generation = ++this.restoreGeneration;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const row = this.rowOf(line);
      if (generation !== this.restoreGeneration || this.currentViewKey() !== key || row < 0) return;
      this.viewport()?.scrollToOffset(Math.max(0, row * DIFF_ROW_HEIGHT - offset));
      if (scrolled) this.scrolledTo.set(this.viewport()?.elementRef.nativeElement.scrollTop ?? null);
    }));
  }

  /** The row that shows a line, or the fold that hides it, or -1. */
  private rowOf(line: number): number {
    return this.lineRows()[line] ?? -1;
  }

  private topLine(): number | null {
    const element = this.viewport()?.elementRef.nativeElement;
    const rows = this.rows();
    // A row that starts up to a pixel above the view counts as its first one.
    for (let at = Math.max(0, Math.ceil(((element?.scrollTop ?? 0) - 1) / DIFF_ROW_HEIGHT)); at < rows.length; at++) {
      const row = rows[at];
      if (row.type === "line") return row.index;
      if (row.type === "pair") return row.right?.index ?? row.left?.index ?? null;
    }
    return null;
  }

  /** Whether a line's row is on the screen. Without a viewport there is nothing to scroll, and every line counts as seen. */
  private inView(line: number, scrollTop?: number): boolean {
    const element = this.viewport()?.elementRef.nativeElement;
    if (!element) return true;
    const top = this.rowOf(line) * DIFF_ROW_HEIGHT;
    const from = scrollTop ?? element.scrollTop;
    return top >= from - 1 && top + DIFF_ROW_HEIGHT <= from + element.clientHeight + 1;
  }

  private rememberCursorLine(): boolean {
    const cursor = this.cursor();
    const line = cursor === null || !this.inView(cursor) ? undefined : this.lines()[cursor];
    if (!line) return false;
    this.sourceAnchor = line.newNumber !== null ? { line: line.newNumber, side: "new" } : { line: line.oldNumber!, side: "old" };
    return true;
  }

  /** The next or the previous change of the shown diff; past the last one, the next file (design decision 10). */
  private step(direction: 1 | -1): void {
    const open = this.open();
    if (!open) return;
    const scrolledTo = this.beginStep();
    // A stroke before the file is read is not lost: the cursor lands on its first or its last change once it is there.
    if (open.status === "loading") return this.arriving.set({ from: null, land: direction > 0 ? "first" : "last", focus: this.arriving()?.focus ?? false });
    if (open.status === "ready" && this.markdownPath() && open.markdownView === "rendered") {
      const preview = open.markdownPreview;
      if (!preview) return;
      const to = open.markdownChangeIndex + direction;
      if (!preview.reason && to >= 0 && to < preview.changes.length) return this.moveMarkdownChange(direction);
    } else if (this.stepInFile(direction, scrolledTo)) return;
    if (!this.neighbor(direction)) return this.actions.say("There are no more changes.");
    this.goToFile(direction, direction > 0 ? "first" : "last");
  }

  /** What a key and a button of a step do first. Returns where a scroll by command left the view, which counts for this step only. */
  private beginStep(): number | null {
    const scrolledTo = this.scrolledTo();
    this.scrolledTo.set(null);
    if (!document.activeElement?.matches(".diff-viewport")) this.stepped.set(true);
    return scrolledTo;
  }

  /** To the change before or after, inside the file. False where the file has none in that direction. */
  private stepInFile(direction: 1 | -1, scrolledTo: number | null): boolean {
    const hunk = this.hunkBeside(direction, scrolledTo);
    if (hunk) this.goTo(hunk);
    return !!hunk;
  }

  /** The button of a step in a code diff: the key's move, which stays in the file. */
  protected moveChange(direction: 1 | -1, event: MouseEvent): void {
    this.stepInFile(direction, this.beginStep());
    // The diff takes the keyboard after a click of the pointer, so that the next Space acts there and does not press the button again;
    // `detail` counts those clicks and is 0 for a press by key, which stays on the button for the next one. A button that has no change
    // left becomes unavailable and would lose the keyboard, with the keys of the diff: the diff takes it then too.
    if (event.detail > 0 || !this.hunkBeside(direction, null)) this.viewport()?.elementRef.nativeElement.focus({ preventScroll: true });
  }

  /** Half of the view up or down, whatever the diff shows. The cursor stays. */
  private scroll(direction: 1 | -1): void {
    const content = this.host.nativeElement.querySelector<HTMLElement>(".diff-viewport, .markdown-document, .special");
    if (!content) return;
    content.scrollTop += direction * Math.floor(content.clientHeight / 2);
    // The rendered view takes this scroll for the app's own, so that the current passage stays where the last step put it.
    if (content.classList.contains("markdown-document")) this.revealedTop = content.scrollTop;
    this.scrolledTo.set(content.scrollTop);
    this.scrollOffset.set(content.scrollTop);
  }

  /**
   * The change before or after the one at the cursor. With the cursor off the screen, unless a scroll by command took it there, the
   * one before or after what is seen.
   */
  private hunkBeside(direction: 1 | -1, scrolledTo: number | null, top = this.viewport()?.elementRef.nativeElement.scrollTop ?? 0): Hunk | null {
    const hunks = this.stops();
    const cursor = this.cursor();
    const kept = cursor !== null && (this.inView(cursor, top) || top === scrolledTo);
    const at = kept ? hunks.findIndex((hunk) => hunk.changed.includes(cursor!)) : -1;
    if (at >= 0) return hunks[at + direction] ?? null;
    const above = (hunk: Hunk) => this.rowOf(hunk.changed[0]) * DIFF_ROW_HEIGHT < top;
    return (direction > 0 ? hunks.find((hunk) => !above(hunk)) : [...hunks].reverse().find(above)) ?? null;
  }

  /** Puts the cursor on a change and shows it in the middle of the view, or from its header when it is taller than the view. */
  private goTo(hunk: Hunk): void {
    this.lineError.set(null);
    this.selection.place(hunk.changed[0]);
    const viewport = this.viewport();
    if (!viewport) return;
    // Side by side a removed and an added line share a row, so the first and the last row are not those of the first and last line.
    const from = hunk.changed[0], to = hunk.changed[hunk.changed.length - 1];
    const within = (index: number | undefined) => index !== undefined && index >= from && index <= to;
    let first = -1, last = -1;
    this.rows().forEach((row, at) => {
      if (row.type === "line" ? within(row.index) : row.type === "pair" && (within(row.left?.index) || within(row.right?.index))) {
        if (first < 0) first = at;
        last = at;
      }
    });
    const height = viewport.elementRef.nativeElement.clientHeight;
    const size = (last - first + 1) * DIFF_ROW_HEIGHT;
    // The header row, where there is one, stands before the first line of the hunk.
    const top = size > height ? (this.rowOf(hunk.start) - (this.choosing() ? 1 : 0)) * DIFF_ROW_HEIGHT : first * DIFF_ROW_HEIGHT - (height - size) / 2;
    viewport.scrollToOffset(Math.max(0, Math.round(top)));
    // The buttons of the changes need not wait for the scroll event.
    this.scrollOffset.set(viewport.elementRef.nativeElement.scrollTop);
  }

  /** Puts the cursor on the first change in view, else the first one below, else the first. */
  private placeCursor(): void {
    const changed = this.changedLines();
    const top = this.viewport()?.elementRef.nativeElement.scrollTop ?? 0;
    const line = changed.find((index) => this.inView(index)) ?? changed.find((index) => this.rowOf(index) * DIFF_ROW_HEIGHT >= top) ?? changed[0];
    if (line === undefined) return;
    this.selection.place(line);
    this.revealLine(line);
  }

  /** To the file before or after, with the cursor on one of its changes. A button passes `focus`: the click asks for the diff. */
  protected goToFile(step: 1 | -1, land: Arrival["land"], focus = this.holdsFocus()): void {
    const file = this.neighbor(step);
    if (!file) return;
    this.arriving.set({ from: this.currentViewKey(), land, focus });
    if (focus) this.host.nativeElement.querySelector<HTMLElement>(".viewer")?.focus({ preventScroll: true });
    this.navigate(file);
  }

  /** The diff has the keyboard, also while the command panel has taken the focus from it. */
  private holdsFocus(): boolean {
    return this.host.nativeElement.contains(document.activeElement) || this.panels.current() === "main";
  }

  private keep(): void {
    this.arriving.set({ from: this.currentViewKey(), land: "first", focus: this.holdsFocus() });
  }

  /** Go in: the content of the diff takes the focus, and the cursor stands on a change. */
  protected enter(): void {
    this.arriving.set({ from: null, land: "here", focus: true });
  }

  private arrive(wanted: Arrival, key: string): void {
    const id = this.store.activeId();
    const open = this.open();
    if (!id || !open || this.currentViewKey() !== key) return;
    if (wanted.focus && focusIsFree(this.host.nativeElement)) this.focusContent();
    if (this.markdownPath() && open.markdownView === "rendered") {
      const count = open.markdownPreview?.changes.length ?? 0;
      if (wanted.land !== "last" || count === 0) return;
      this.store.setMarkdownChangeIndex(id, count - 1);
      requestAnimationFrame(() => this.scrollToActiveMarkdownChange());
      return;
    }
    if (wanted.land === "here") {
      if (this.cursor() === null) this.placeCursor();
      return;
    }
    const hunks = this.stops();
    const hunk = wanted.land === "first" ? hunks[0] : hunks[hunks.length - 1];
    if (hunk) this.goTo(hunk);
  }

  /** The content of the diff: its lines, its rendered document, or what it shows in their place. */
  private focusContent(): void {
    const host = this.host.nativeElement;
    const content = host.querySelector<HTMLElement>(".diff-viewport, .markdown-document, .special") ?? host.querySelector<HTMLElement>(".viewer");
    content?.focus({ preventScroll: true, focusVisible: true } as FocusOptions);
  }

  /** What Shift+Space or Delete does in the diff: the reason is the one that the choice bar gives. */
  private keyChange(discard: boolean): DiffKeyAction {
    const open = this.open();
    const verb = discard ? "discard" : "stage";
    if (!open) return { reason: "Open a diff first." };
    const kind = open.target.kind;
    if (kind !== "unstaged" && kind !== "staged") return { reason: `Open the uncommitted changes to ${verb}.` };
    // While the file is read there is nothing to act on, and nothing to say about it.
    if (open.status === "loading" && !open.diff) return { run: () => undefined };
    const choice = this.choice();
    if (!choice || choice.reason) return { reason: choice?.reason ?? `There is nothing to ${verb} here.` };
    if (discard && kind === "staged") return { reason: "Unstage the file to discard its changes." };
    const action: FileWriteAction = discard ? "discard" : kind === "staged" ? "unstage" : "stage";
    return { run: () => this.actAtCursor(action) };
  }

  /** Acts on the chosen lines, else on the change at the cursor. What is not on the screen is shown first and not written. */
  private actAtCursor(action: FileWriteAction): void {
    // Until the diff is read again after a write, its line numbers are old. A write of the whole file counts as one of its lines does.
    const file = this.store.activeChosen();
    if (this.linesWorking() || this.focusAt !== null || (file && this.actions.writing(file))) return;
    const chosen = [...this.chosenLines()].sort((a, b) => a - b);
    if (chosen.length > 0) {
      if (chosen.some((line) => this.inView(line))) this.act(action, chosen, true);
      else this.revealLine(chosen[0]);
      return;
    }
    const cursor = this.cursor();
    const hunk = cursor === null || !this.inView(cursor) ? undefined : this.hunks().find((candidate) => candidate.changed.includes(cursor));
    if (hunk) this.act(action, hunk.changed, true);
    else this.placeCursor();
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

  /** The neighbours of a file of the OpenSpec folder, from the rows that the list of the mode has. */
  private besideInFolder(path: string): { previous: Neighbor | null; next: Neighbor | null } {
    const id = this.store.activeId();
    const folder = id ? this.store.openSpecs()[id]?.folder : null;
    if (!id || !folder) return { previous: null, next: null };
    const rows = openSpecRows(folder, this.store.openSpecReads()[id] ?? {}, this.store.openSpecFolds()[id] ?? {});
    const beside = (step: 1 | -1) => {
      const to = openSpecFileBeside(rows, path, step);
      return to === null ? null : { openSpecPath: to };
    };
    return { previous: beside(-1), next: beside(1) };
  }

  private navigate(file: Neighbor): void {
    const id = this.store.activeId();
    if (!id) return;
    if ("openSpecPath" in file) {
      void this.store.openOpenSpecFile(id, file.openSpecPath);
      return;
    }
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

  /** By its button or by a key the focus is in the history before the next key; from the command panel once the panel is gone. */
  protected close(now = true): void {
    const id = this.store.activeId();
    if (!id) return;
    this.restoreGeneration++;
    this.navigation.toGraph(id, now, (graph) => graph.focus());
  }

  /** The close command: it first lets go of the chosen lines, then closes the diff. */
  private back(byKey = false): void {
    if (!this.open()) return;
    if (this.chosenLines().size > 0) this.letGoOfLines();
    else this.close(byKey);
  }

  private neighbor(step: 1 | -1): Neighbor | null {
    return step > 0 ? this.previousAndNext().next : this.previousAndNext().previous;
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
    this.selection.click(index, { shift: event.shiftKey, toggle: mainModifier(event) });
  }

  protected clearChoice(withMessage = true): void {
    this.selection.clear();
    if (withMessage) this.lineError.set(null);
  }

  /** Escape: the chosen lines go, and the cursor stays where the user is. */
  private letGoOfLines(): void {
    this.selection.clearChosen();
    this.lineError.set(null);
  }

  /** The command that chooses the line at the cursor. */
  protected toggleLine(): void {
    if (!this.choosing() || this.cursor() === null) return;
    this.lineError.set(null);
    this.selection.space();
  }

  /** The keyboard's way to choose: arrows move between the changed lines (Shift extends). A key of the key map chooses the line. */
  protected choiceKey(event: KeyboardEvent): void {
    // A key on a button inside the diff, such as Stage hunk or Show more, belongs to the button.
    if (event.target !== event.currentTarget) return;
    if (!this.choosing() || event.altKey || event.ctrlKey || event.metaKey) return;
    if (this.changedLines().length === 0) return;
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
  private act(action: FileWriteAction, lines: number[], byKey = false): void {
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
    // A key that takes the last lines of the file moves on to the next file, as staging in the list does.
    const all = byKey && lines.length === this.changedLines().length;
    const run = () => void this.write(id, action, request, file, all);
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

  private async write(id: string, action: FileWriteAction, request: { path: string; oldPath: string | null; hash: string; lines: number[] }, file: string, all: boolean): Promise<void> {
    this.focusAt = this.writtenAt(action, request.lines[0]);
    const chosen = all ? this.store.activeChosen() : null;
    const groups = all && action === "discard" ? groupsOf(this.store.activeChanges()) : [];
    const last = groups.length === 1 && groups[0].files.length === 1;
    if (chosen) {
      this.panels.list()?.toFile();
      this.keep();
      this.panels.list()?.leaving(action, [chosen]);
    }
    const message = await this.store.writeLines(id, action, request);
    if (message !== null && chosen) {
      this.arriving.set(null);
      this.panels.list()?.stayed([chosen]);
    } else if (chosen) this.panels.list()?.wrote([chosen]);
    if (message === null && last) this.actions.discardedLast(id);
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

  /** Where a line is on the side that a write leaves as it was: the working file for a stage, the other side for the others. */
  private writtenAt(action: FileWriteAction, index: number): WrittenAt {
    const side = action === "stage" ? "new" : "old";
    return { side, number: this.position(index, side) };
  }

  /** The line's number on a side, or that of the next line that side has. */
  private position(index: number, side: WrittenAt["side"]): number {
    const lines = this.lines();
    for (let at = index; at < lines.length; at++) {
      const number = side === "new" ? lines[at].newNumber : lines[at].oldNumber;
      if (number !== null) return number;
    }
    return Number.MAX_SAFE_INTEGER;
  }

  /** Gives the keyboard back to the diff after an action removed the button that had it, with the cursor on the next change that is left, or else on the last one. */
  private returnToDiff(): void {
    const at = this.focusAt;
    this.focusAt = null;
    if (at !== null) {
      const changed = this.changedLines();
      const next = changed.find((index) => this.position(index, at.side) >= at.number) ?? changed[changed.length - 1];
      this.selection.place(next ?? null);
      if (next !== undefined) this.revealLine(next);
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

  protected binarySizes(file: FileDiff): string {
    return this.unchanged() ? `Size: ${this.formatSize(file.newSize)}` : `Old: ${this.formatSize(file.oldSize)} · New: ${this.formatSize(file.newSize)}`;
  }

  /** Moving inside a zoomed picture by the arrows, wherever in the diff the focus is. */
  protected pictureArrows(event: KeyboardEvent): void {
    this.raster()?.arrows(event);
  }

  private rememberTopLine(): void {
    if (!this.diff() || this.diff()?.kind !== "text" || !this.viewport()) return;
    // From the rows and the scroll position, not from the drawn elements: after a jump the rows of the new place are not drawn yet.
    const index = this.topLine();
    const line = index === null ? undefined : this.lines()[index];
    if (!line) return;
    this.sourceAnchor = line.newNumber !== null ? { line: line.newNumber, side: "new" } : { line: line.oldNumber!, side: "old" };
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
    const passage = viewport?.querySelector<HTMLElement>('[aria-current="location"]');
    // In the middle of the view, but a passage that is taller than the view from its top, as a change of lines is.
    if (viewport && passage) passage.scrollIntoView({ block: passage.getBoundingClientRect().height > viewport.clientHeight ? "start" : "center", behavior: "auto" });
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
