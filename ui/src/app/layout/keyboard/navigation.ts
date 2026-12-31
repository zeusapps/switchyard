import { DOCUMENT } from "@angular/common";
import { ApplicationRef, Injectable, inject } from "@angular/core";
import { AppStore } from "../../state/app.store";
import { ChosenFile, FileGroupId, groupsOf } from "../../state/with-changes";
import { FileRow, listRows } from "../file-list/file-rows";
import { PanelId, Panels, focusShown } from "./panels";
import { SidePanels } from "./side-panels";

/** How often a place that is still being read is looked for, and for how long. */
const EVERY = 20;
const TRIES = 500;

/** The first unstaged file is reviewed first; the staged ones when nothing is unstaged (design decision 8). */
const REVIEW_ORDER: readonly FileGroupId[] = ["unstaged", "staged", "conflicted"];

/** Go in, go back and go to the uncommitted changes (design decisions 7 and 8). */
@Injectable({ providedIn: "root" })
export class Navigation {
  private readonly store = inject(AppStore);
  private readonly panels = inject(Panels);
  private readonly sides = inject(SidePanels);
  private readonly document = inject(DOCUMENT);
  private readonly app = inject(ApplicationRef);
  private wait = 0;
  /** Takes away the listeners of the move that waits. */
  private stopWaiting = (): void => undefined;

  canGoIn(from: PanelId | null): boolean {
    if (from === "files") {
      const list = this.panels.list();
      return !!(list?.own ? list.own() : list?.cursorFile());
    }
    if (this.store.activeDiff()) return false;
    return !!(this.store.activeSelection() || this.store.activeWorkingTreeSelected());
  }

  /** From a commit to its changed files, from a file into its diff. */
  goIn(from: PanelId | null, byKey = false): void {
    const id = this.store.activeId();
    if (!id) return;
    if (from === "files") {
      const list = this.panels.list();
      if (list?.own) {
        const open = list.own();
        if (!open) return;
        open();
      } else {
        const file = list?.cursorFile();
        if (!file) return;
        this.show(id, file);
      }
      // The diff is focused once it is read: before that there is nothing in it. The view then takes the focus to its content and
      // puts its cursor on a change.
      this.when(
        () => (this.store.activeDiff() && this.store.activeDiff()!.status !== "loading" ? this.panels.entry("main") : null),
        (diff) => {
          focusShown(diff);
          diff.dispatchEvent(new Event("diffenter", { bubbles: true }));
        },
        byKey,
      );
      return;
    }
    this.sides.open("details");
    this.when(
      () => {
        // The list of the commit selected before can still be there while the files of this one are read.
        if (this.store.activeChanges()?.parts.some((part) => part.status === "loading")) return null;
        return this.panels.entry("files") ?? (this.document.querySelector('[data-testid="changes-empty"]') ? this.document.body : null);
      },
      (list) => {
        if (list === this.document.body) return;
        this.panels.list()?.toFile();
        focusShown(list);
        const file = this.panels.list()?.cursorFile();
        if (file) this.show(id, file);
      },
      byKey,
    );
  }

  canGoBack(from: PanelId | null): boolean {
    return from === "files" || (from === "main" && !!this.store.activeDiff());
  }

  /** From a diff to the file it came from, from the files to the commit. */
  goBack(from: PanelId | null, byKey = false): void {
    const id = this.store.activeId();
    if (!id) return;
    const list = this.panels.entry("files", true);
    if (from === "main" && this.store.activeDiff() && list) {
      this.wait++;
      this.sides.open("details");
      this.panels.list()?.toFile();
      focusShown(list);
      return;
    }
    this.toGraph(id, byKey);
  }

  goUncommitted(say: (message: string) => void, byKey = false): void {
    const id = this.store.activeId();
    if (!id) return;
    const status = this.store.activeStatus();
    if (!status) return say("The repository is still being read.");
    if (!status.hasChanges) {
      say("There are no changes.");
      this.toGraph(id, byKey);
      return;
    }
    this.store.selectWorkingTree(id);
    this.sides.open("details");
    this.leaveOpenSpec();
    this.when(
      () => {
        const data = this.store.activeChanges();
        const read = this.store.activeWorkingTreeSelected() && data?.parts[0]?.target.kind === "unstaged" && data.parts.every((part) => part.status !== "loading");
        return read ? this.panels.entry("files") : null;
      },
      (list) => {
        const file = this.firstToReview();
        if (file) {
          this.open(id, file);
          // Drawn first, then the cursor goes to the file: also when it was open already, so that nothing else would move the cursor.
          this.app.tick();
          this.panels.list()?.toFile();
          focusShown(list);
        }
      },
      byKey,
    );
  }

  /** To the commit message, selecting the uncommitted changes when needed (design decision 14). */
  goMessage(say: (message: string) => void, byKey = false): void {
    const id = this.store.activeId();
    if (!id) return;
    if (!this.store.activeWorkingTreeSelected()) {
      if (!this.store.activeStatus()?.hasChanges) return say("There are no changes.");
      this.store.selectWorkingTree(id);
    }
    this.sides.open("details");
    this.when(() => (this.store.activeWorkingTreeSelected() ? this.panels.entry("message") : null), focusShown, byKey);
  }

  /**
   * After a commit: to the changes that are left, else to the history, which shows the new commit. This move is the app's own, so
   * it opens no collapsed panel: with the details panel collapsed it goes to the history.
   */
  afterCommit(id: string): void {
    if (this.store.activeId() !== id) return;
    if (this.store.activeStatus()?.hasChanges && !this.sides.collapsed("details")) this.goUncommitted(() => undefined);
    else this.toGraph(id);
  }

  /** After a discard that can have taken the last change: to the history once the working tree is read as clean. */
  afterDiscard(id: string): void {
    if (this.store.activeId() !== id) return;
    this.when(
      () => (this.store.activeStatus()?.hasChanges === false ? this.document.body : null),
      () => this.toGraph(id),
    );
  }

  /**
   * The OpenSpec list shows no changed files, so the way to them goes to the tree, as a choice of the user does (design decision
   * D16). The window is drawn at once: the move must meet the changed files list, never the one that goes away.
   */
  private leaveOpenSpec(): void {
    if (this.store.shownFileListMode() !== "openspec") return;
    this.store.setFileListMode("tree");
    this.app.tick();
  }

  /** Shows a file's diff unless it is the one that is open. */
  private show(id: string, file: ChosenFile): void {
    const chosen = this.store.activeChosen();
    if (!this.store.activeDiff() || chosen?.path !== file.path || chosen.group !== file.group) this.open(id, file);
  }

  private firstToReview(): ChosenFile | null {
    const rows = listRows(groupsOf(this.store.activeChanges()), this.store.fileListMode(), []).filter((row): row is FileRow => row.type === "file" && row.file !== null);
    const row = REVIEW_ORDER.map((group) => rows.find((candidate) => candidate.group === group)).find((found) => !!found);
    return row ? { ...row.file!, group: row.group, target: row.target } : null;
  }

  /** Opens a file's diff and the folders of the tree on the way to it. */
  private open(id: string, file: ChosenFile): void {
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

  /** Closes the diff, which lies over the graph, and puts the focus into the history. */
  toGraph(id: string, byKey = false, enter: (graph: HTMLElement) => void = focusShown): void {
    this.store.chooseFile(id, null);
    this.store.closeDiff(id);
    this.when(() => this.document.querySelector<HTMLElement>('app-graph-view:not(.hidden) .list:not(.hidden) [data-testid="graph"]'), enter, byKey);
  }

  /**
   * Looks for a place until it is there, and then goes to it: the files of a commit and a diff are read first. The way is given up
   * when the user presses a key or clicks, or goes to another tab. It starts after this turn, so that a command panel that closes
   * has given the focus back. By a key the window is drawn at once, and a place that needs no read is gone to before the next key.
   * The window is drawn again after the move, so that the next key finds what the focus stands on, such as the cursor of the list.
   */
  private when(find: () => HTMLElement | null, then: (place: HTMLElement) => void, byKey = false): void {
    // A new move ends the one that waits. The key that asked for the new one would else end it too, as the next key.
    this.stopWaiting();
    const run = ++this.wait;
    const go = (place: HTMLElement) => {
      then(place);
      this.app.tick();
    };
    if (byKey) {
      this.app.tick();
      const place = find();
      if (place) return go(place);
    }
    const id = this.store.activeId();
    let tries = 0;
    const stop = () => {
      this.document.removeEventListener("keydown", user, true);
      this.document.removeEventListener("mousedown", user, true);
    };
    const user = (event: Event) => {
      if (event instanceof KeyboardEvent && (event.repeat || ["Shift", "Control", "Alt", "Meta"].includes(event.key))) return;
      this.wait++;
      stop();
    };
    this.document.addEventListener("keydown", user, true);
    this.document.addEventListener("mousedown", user, true);
    this.stopWaiting = stop;
    const look = () => {
      if (run !== this.wait || this.store.activeId() !== id) return stop();
      const place = find();
      if (!place) {
        if (tries++ < TRIES) setTimeout(look, EVERY);
        else stop();
        return;
      }
      stop();
      go(place);
    };
    setTimeout(look);
  }
}
