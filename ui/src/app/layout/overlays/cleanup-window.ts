import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, afterRenderEffect, computed, inject, input, output, signal } from "@angular/core";
import type { FinishedWorktree, RemovalItem, RemovalQuestion, RemovalResult } from "../../core/repository-types";
import { tabName } from "../../core/tab-name";
import { samePath } from "../../core/same-path";
import { AppStore } from "../../state/app.store";
import { errorText } from "../../state/notice";
import { RemovalLoss } from "./removal-loss";
import { RemovalResultLines } from "./removal-results";
import { FINISHED_MARKS, FINISHED_REASONS, branchPlan, cleanupWords, folderName } from "./removal-words";
import { hasRepositoryTab, repositoryTab } from "./repository-tab";
import { DialogKeys } from "../keyboard/dialog-keys";

type Phase =
  | { kind: "reading" }
  | { kind: "list"; worktrees: FinishedWorktree[] }
  | { kind: "removing" }
  | { kind: "results"; results: RemovalResult[] }
  | { kind: "error"; message: string };

/**
 * Clean up worktrees: the ones that look finished, each with its reason and what it would lose. Only those with nothing to lose are
 * chosen at first. The button is the one confirmation; then the window says what was removed and what was not. Branches stay
 * unless the user chooses to delete the merged ones.
 */
@Component({
  selector: "app-cleanup-window",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RemovalLoss, RemovalResultLines, DialogKeys],
  templateUrl: "./cleanup-window.html",
  styleUrl: "./removal.scss",
})
export class CleanupWindow implements OnInit {
  readonly tabId = input.required<string>();
  /** Says whether the tab that the window was opened over is gone, so that the focus needs another place. */
  readonly closed = output<boolean>();
  private readonly store = inject(AppStore);

  protected readonly phase = signal<Phase>({ kind: "reading" });
  /** The paths that are chosen. */
  protected readonly chosen = signal<ReadonlySet<string>>(new Set());
  protected readonly project = signal("");
  /** False when the removal closed the last tab of the repository: nothing that needs git can be asked any more. */
  protected readonly reachable = computed(() => hasRepositoryTab(this.store.tabs(), this.tabId(), this.repository));
  private readonly retrying = signal(false);
  readonly busy = computed(() => this.phase().kind === "removing" || this.retrying());
  protected readonly working = this.retrying.asReadonly();
  protected readonly marks = FINISHED_MARKS;
  protected readonly reasons = FINISHED_REASONS;
  protected readonly name = folderName;

  private readonly questions = computed(() => {
    const now = this.phase();
    return now.kind === "list" ? now.worktrees.filter((tree) => this.chosen().has(tree.path)).map((tree) => tree.question) : [];
  });
  /** "Also delete their merged branches", off at first. Reading the list again keeps it. */
  private readonly alsoBranches = signal(false);
  protected readonly plan = computed(() => branchPlan(this.questions()));
  protected readonly deletesBranches = computed(() => this.alsoBranches() && this.plan().going.length > 0);
  protected readonly confirmWords = computed(() => cleanupWords(this.questions(), this.deletesBranches() ? this.plan().going.length : 0));
  protected readonly losesWork = computed(() => this.questions().some((question) => question.losesWork));
  protected readonly count = computed(() => this.questions().length);
  private repository = "";
  private opened: string | null = null;
  /** What was listed, for Try again. */
  private listed: FinishedWorktree[] = [];
  private alive = true;

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef);
    afterRenderEffect(() => {
      this.phase();
      element.nativeElement.querySelector<HTMLElement>("[autofocus]")?.focus();
    });
    inject(DestroyRef).onDestroy(() => (this.alive = false));
  }

  ngOnInit(): void {
    const tab = this.store.tabs().find((candidate) => candidate.id === this.tabId());
    this.opened = this.store.activeId();
    this.repository = tab?.mainPath ?? "";
    this.project.set(tab ? (tab.groupName ?? tabName(tab)) : "");
    void this.read();
  }

  protected close(): void {
    this.closed.emit(!this.store.tabs().some((tab) => tab.id === this.opened));
  }

  private requestTab(goes: readonly string[]): string {
    return repositoryTab(this.store.tabs(), this.tabId(), this.repository, goes);
  }

  protected async read(): Promise<void> {
    this.phase.set({ kind: "reading" });
    try {
      this.listed = await this.store.readFinishedWorktrees(this.requestTab([]));
      if (!this.alive) return;
      this.chosen.set(new Set(this.listed.filter((tree) => !tree.question.losesWork && !tree.question.refusal).map((tree) => tree.path)));
      this.phase.set({ kind: "list", worktrees: this.listed });
    } catch (error) {
      console.error(error);
      if (this.alive) this.phase.set({ kind: "error", message: `The finished worktrees could not be read. ${errorText(error)}` });
    }
  }

  protected toggle(path: string): void {
    const next = new Set(this.chosen());
    if (!next.delete(path)) next.add(path);
    this.chosen.set(next);
  }

  protected chooseBranches(event: Event): void {
    this.alsoBranches.set((event.target as HTMLInputElement).checked);
  }

  /** A branch goes only when the question of its own worktree allows it. */
  private item({ path, token, branchChoice }: RemovalQuestion): RemovalItem {
    return { path, token, deleteBranch: this.alsoBranches() && !!branchChoice?.canDelete };
  }

  protected branchOf(path: string): string | null {
    return this.listed.find((tree) => samePath(tree.path, path))?.question.branchChoice?.name ?? null;
  }

  protected keepFromEnter(event: KeyboardEvent): void {
    // Every Enter, also with a modifier, which `keydown.enter` would not match.
    if (event.key === "Enter" && this.losesWork()) event.preventDefault();
  }

  protected async remove(): Promise<void> {
    const items = this.questions().map((question) => this.item(question));
    if (items.length === 0) return;
    this.phase.set({ kind: "removing" });
    try {
      const results = await this.store.removeWorktrees(this.requestTab(items.map((item) => item.path)), items);
      this.phase.set({ kind: "results", results });
    } catch (error) {
      console.error(error);
      this.phase.set({ kind: "error", message: `No answer. ${errorText(error)} Look at the sidebar to see which worktrees are still there.` });
    }
  }

  protected async retry(result: RemovalResult): Promise<void> {
    const asked = this.listed.find((tree) => samePath(tree.path, result.path))?.question;
    if (this.retrying() || (result.outcome === "inUse" && !asked)) return;
    this.retrying.set(true);
    try {
      let next: RemovalResult;
      if (result.outcome === "inUse") {
        [next] = await this.store.removeWorktrees(this.requestTab([result.path]), [this.item(asked!)]);
      } else {
        const again = await this.store.deleteLeftover(result.left!.id);
        // Deleting the files that were left says nothing about the branch, which the removal dealt with already.
        next = again.outcome === "removed"
          ? { ...again, path: result.path, branchDeleted: result.branchDeleted, branchMessage: result.branchMessage }
          : { ...result, message: again.message, files: again.files };
      }
      this.replace(result, next);
    } catch (error) {
      console.error(error);
      this.replace(result, { ...result, message: `No answer. ${errorText(error)}` });
    } finally {
      this.retrying.set(false);
    }
  }

  private replace(old: RemovalResult, next: RemovalResult): void {
    const now = this.phase();
    if (now.kind === "results") this.phase.set({ kind: "results", results: now.results.map((result) => (result === old ? next : result)) });
  }

  protected removed(results: RemovalResult[]): RemovalResult[] {
    return results.filter((result) => result.outcome === "removed");
  }

  protected rest(results: RemovalResult[]): RemovalResult[] {
    return results.filter((result) => result.outcome !== "removed");
  }

  protected words(result: RemovalResult): string {
    if (result.outcome === "filesLeft") return "removed, but files are left";
    return "not removed";
  }

  protected needsTab(results: RemovalResult[]): boolean {
    return results.some((result) => result.outcome === "inUse" || result.outcome === "changed");
  }

  protected somethingAdded(results: RemovalResult[]): boolean {
    return results.some((result) => result.outcome === "changed");
  }
}
