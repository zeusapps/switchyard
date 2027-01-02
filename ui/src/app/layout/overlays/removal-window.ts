import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, afterRenderEffect, computed, effect, inject, input, output, signal } from "@angular/core";
import { workingLine } from "../../core/agent-sessions";
import type { RemovalQuestion, RemovalResult } from "../../core/repository-types";
import { samePath } from "../../core/same-path";
import { AppStore } from "../../state/app.store";
import { errorText } from "../../state/notice";
import { Actions } from "./actions";
import { RemovalLoss } from "./removal-loss";
import { RemovalResultLines } from "./removal-results";
import { confirmWords, folderName } from "./removal-words";
import { hasRepositoryTab, repositoryTab } from "./repository-tab";
import { DialogKeys } from "../keyboard/dialog-keys";

/** How long the window waits for the tab of a removed worktree to leave the list before it closes all the same. */
const TAB_GRACE_MS = 1500;

type Phase =
  | { kind: "reading" }
  /** `again` says why the user is asked a second time. */
  | { kind: "question"; question: RemovalQuestion; again: string | null }
  | { kind: "removing" }
  | { kind: "result"; result: RemovalResult }
  | { kind: "error"; title: string; message: string; retry: boolean }
  /** Removed: the window goes when the worktree's tab is gone. */
  | { kind: "done" };

/**
 * The removal of one worktree: the question, which names what is lost and what stays, and then how it ended. The focus starts on
 * the button that changes nothing. When work would be lost, Enter does not remove.
 */
@Component({
  selector: "app-removal-window",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RemovalLoss, RemovalResultLines, DialogKeys],
  templateUrl: "./removal-window.html",
  styleUrl: "./removal.scss",
})
export class RemovalWindow implements OnInit {
  readonly tabId = input.required<string>();
  readonly path = input.required<string>();
  /** Says whether the tab that the window was opened over is gone, so that the focus needs another place. */
  readonly closed = output<boolean>();
  private readonly store = inject(AppStore);
  private readonly actions = inject(Actions);

  protected readonly phase = signal<Phase>({ kind: "reading" });
  protected readonly deleteBranch = signal(false);
  /** A removal runs: the window does not close, so that its end is not lost. */
  readonly busy = computed(() => this.phase().kind === "removing");
  protected readonly name = computed(() => folderName(this.path()));
  protected readonly confirmWords = confirmWords;
  private alive = true;
  private repository = "";
  /** The tab that was active when the window opened. */
  private opened: string | null = null;
  /** False when no tab of the repository is open any more, so that git cannot be asked. */
  protected readonly reachable = computed(() => hasRepositoryTab(this.store.tabs(), this.tabId(), this.repository));
  /** The question that was confirmed last, for Try again. */
  private asked: RemovalQuestion | null = null;

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef);
    afterRenderEffect(() => {
      this.phase();
      element.nativeElement.querySelector<HTMLElement>("[autofocus]")?.focus();
    });
    effect(() => {
      if (this.phase().kind === "done" && !this.store.tabs().some((tab) => samePath(tab.path, this.path()))) this.close();
    });
    inject(DestroyRef).onDestroy(() => (this.alive = false));
  }

  ngOnInit(): void {
    const tabs = this.store.tabs();
    this.opened = this.store.activeId();
    this.repository = tabs.find((tab) => tab.id === this.tabId())?.mainPath ?? "";
    // Beside the question, which does not wait for it: the line comes when the list does.
    void this.store.loadAgents();
    void this.read();
  }

  /** Says that an agent works in the worktree, or null. It changes no choice. */
  protected readonly agentLine = computed(() => workingLine(this.store.agentsAt(this.path())));

  protected close(): void {
    this.closed.emit(!this.store.tabs().some((tab) => tab.id === this.opened));
  }

  /** A tab of the repository to send the request with, as the tabs are now. */
  private requestTab(): string {
    return repositoryTab(this.store.tabs(), this.tabId(), this.repository, [this.path()]);
  }

  protected async read(): Promise<void> {
    this.phase.set({ kind: "reading" });
    try {
      const question = await this.store.readRemovalQuestion(this.requestTab(), this.path());
      if (this.alive) this.ask(question, null);
    } catch (error) {
      console.error(error);
      if (this.alive) this.phase.set({ kind: "error", title: "What would be lost could not be read", message: errorText(error), retry: true });
    }
  }

  private ask(question: RemovalQuestion, again: string | null): void {
    this.deleteBranch.set(false);
    this.phase.set({ kind: "question", question, again });
  }

  protected chooseBranch(event: Event): void {
    this.deleteBranch.set((event.target as HTMLInputElement).checked);
  }

  /** Enter must not remove work. Space and a click do. */
  protected keepFromEnter(event: KeyboardEvent, question: RemovalQuestion): void {
    // Every Enter, also with a modifier, which `keydown.enter` would not match.
    if (event.key === "Enter" && question.losesWork) event.preventDefault();
  }

  protected async remove(question: RemovalQuestion): Promise<void> {
    const items = [{ path: question.path, token: question.token, deleteBranch: this.deleteBranch() }];
    this.phase.set({ kind: "removing" });
    try {
      const [result] = await this.store.removeWorktrees(this.requestTab(), items);
      this.ended(result, question);
    } catch (error) {
      this.noAnswer(error);
    }
  }

  private noAnswer(error: unknown): void {
    console.error(error);
    this.phase.set({ kind: "error", title: `No answer for ${this.name()}`, message: `${errorText(error)} Look at the sidebar to see whether the worktree is still there.`, retry: false });
  }

  private ended(result: RemovalResult, question: RemovalQuestion | null): void {
    if (result.outcome === "changed" && result.question) {
      this.ask(result.question, `${result.message ?? ""} Nothing was removed. Look again.`.trim());
    } else if (result.outcome === "removed" && !result.branchMessage) {
      const branch = result.branchDeleted && question?.branchChoice ? ` The branch ${question.branchChoice.name} was deleted.` : "";
      this.actions.say(question?.folderGone ? `Worktree ${this.name()} was forgotten.${branch}` : `Worktree ${this.name()} was removed.${branch}`);
      this.phase.set({ kind: "done" });
      setTimeout(() => this.alive && this.close(), TAB_GRACE_MS);
    } else {
      this.phase.set({ kind: "result", result });
    }
  }

  protected title(result: RemovalResult): string {
    if (result.outcome === "removed") return `Worktree ${this.name()} was removed`;
    if (result.outcome === "filesLeft") return `Worktree ${this.name()} was removed, but files are left`;
    return `Worktree ${this.name()} was not removed`;
  }

  /** Try again: the same removal for files in use, or the files that a removal left. */
  protected async retry(result: RemovalResult): Promise<void> {
    const asked = this.asked;
    if (result.outcome === "inUse" && asked) {
      await this.remove(asked);
      return;
    }
    if (!result.left) return;
    this.phase.set({ kind: "removing" });
    try {
      const again = await this.store.deleteLeftover(result.left.id);
      if (again.outcome === "removed") {
        this.actions.say("The files that were left are deleted.");
        this.phase.set({ kind: "done" });
        this.close();
      } else {
        // The files are still where they were.
        this.phase.set({ kind: "result", result: { ...result, message: again.message, files: again.files } });
      }
    } catch (error) {
      this.noAnswer(error);
    }
  }

  protected confirm(question: RemovalQuestion): void {
    this.asked = question;
    void this.remove(question);
  }
}
