import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, untracked, viewChild } from "@angular/core";
import { Actions } from "../overlays/actions";
import { Navigation } from "../keyboard/navigation";
import { Keycaps } from "../keyboard/keycaps";
import { KeyMap } from "../overlays/keymap";
import { focusIsFree } from "../../shared/focus-free";
import { isMac } from "../../shared/platform";
import { AppStore } from "../../state/app.store";
import { emptyDraft, messageOf, splitMessage } from "../../state/with-writes";

/** The sentence that says why Commit is unavailable, or null when it is available. */
export function commitReason(input: { summary: string; staged: number; amend: boolean; inProgress: string | null }): string | null {
  // A merge or rebase ends with Continue in the operation bar, never with a plain commit.
  if (input.inProgress === "merge" || input.inProgress === "rebase") return `Finish the ${input.inProgress} with Continue in the bar at the top.`;
  if (input.inProgress) return `Finishing a ${input.inProgress} comes in a later version.`;
  if (!input.summary.trim()) return "Write a summary to commit.";
  if (input.staged === 0 && !input.amend) return "Stage changes to commit.";
  return null;
}

/** The commit message box at the bottom of the details panel in the working tree view: summary, description, Amend, Draft and Commit. */
@Component({
  selector: "app-commit-box",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Keycaps],
  templateUrl: "./commit-box.html",
  styleUrl: "./commit-box.scss",
})
export class CommitBox {
  protected readonly store = inject(AppStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly summary = viewChild<ElementRef<HTMLInputElement>>("summary");
  private readonly descriptionField = viewChild<ElementRef<HTMLTextAreaElement>>("description");
  protected readonly draft = computed(() => this.store.drafts()[this.store.activeId() ?? ""] ?? emptyDraft);
  protected readonly state = computed(() => this.store.commitStates()[this.store.activeId() ?? ""] ?? null);
  protected readonly write = computed(() => this.store.writes()[this.store.activeId() ?? ""] ?? null);
  protected readonly working = computed(() => !!this.write()?.pending.includes("commit"));
  protected readonly failure = computed(() => (this.write()?.message?.group === "commit" ? this.write()!.message!.text : null));
  /** The staged files that Commit would make a commit of. */
  protected readonly staged = computed(() => {
    const files = this.store.activeChanges()?.parts.find((part) => part.target.kind === "staged")?.list?.files ?? [];
    return files.length;
  });
  protected readonly reason = computed(() =>
    commitReason({ summary: this.draft().summary, staged: this.staged(), amend: this.draft().amend, inProgress: this.state()?.inProgress ?? null }),
  );
  protected readonly amendReason = computed(() => {
    const state = this.state();
    if (!state) return "Reading the repository.";
    if (!state.hasCommit) return "There is no commit to amend yet.";
    if (state.detached) return "A commit cannot be amended while HEAD is detached.";
    return null;
  });
  /** A draft of a commit message runs. A stash message draft belongs to the stash prompt. */
  protected readonly drafting = computed(() => this.store.draftRuns()[this.store.activeId() ?? ""]?.kind === "commit");
  protected readonly cancelling = computed(() => !!this.store.draftRuns()[this.store.activeId() ?? ""]?.cancelling);
  protected readonly draftReason = this.store.activeDraftReason;
  /** The reason is shown as a line of its own, except when nothing is staged: the commit's own line says so already. */
  protected readonly draftReasonShown = computed(() => !!this.draftReason() && (this.staged() > 0 || this.draft().amend));
  protected readonly draftFailure = computed(() => this.store.draftMessages()[this.store.activeId() ?? ""] ?? null);
  private readonly keys = inject(KeyMap);
  private readonly navigation = inject(Navigation);
  /** Nothing is written, so the commit key has nothing to commit and drafts instead. */
  private readonly emptyBox = computed(() => !messageOf(this.draft()));
  /** Whether Draft can start now: it is available, no draft runs and no commit is being made. */
  private readonly canDraft = computed(() => !this.draftReason() && !this.drafting() && !this.working());
  private readonly enterDrafts = computed(() => this.emptyBox() && this.canDraft());
  /** The key that Draft shows: the commit key when the box is empty, because then it is the one that drafts. */
  protected readonly draftKey = computed(() => this.keys.key(this.enterDrafts() ? "commit" : "draft"));
  /** The key that Commit shows, hidden while that key drafts. */
  protected readonly commitKey = computed(() => (this.enterDrafts() ? undefined : this.keys.key("commit")));
  /** The keys as aria-keyshortcuts writes them, for the narrow box that leaves the badges out. */
  protected readonly draftAria = computed(() => this.aria(this.enterDrafts() ? "commit" : "draft"));
  protected readonly commitAria = computed(() => this.aria("commit"));
  protected readonly label = computed(() => {
    const count = this.staged();
    return count === 0 ? "Commit" : `Commit ${count} ${count === 1 ? "file" : "files"}`;
  });

  constructor() {
    inject(DestroyRef).onDestroy(inject(Actions).registerCommit({
      reason: () => (this.working() ? "Git is committing." : this.reason()),
      drafts: () => this.enterDrafts(),
      // On an empty box the commit command drafts. One press does one of the two, so a draft is never committed by the press that made it.
      commit: () => {
        if (!this.emptyBox()) void this.commit();
        else if (this.canDraft()) this.makeDraft();
      },
      draft: () => {
        if (this.canDraft()) this.makeDraft();
      },
    }));
    // The description grows with its text, also when a draft fills it, and again when the panel is resized and the lines wrap differently.
    afterRenderEffect(() => {
      this.draft().description;
      this.fitDescription();
    });
    if (typeof ResizeObserver !== "undefined") {
      let width = 0;
      const observer = new ResizeObserver(() => {
        const next = this.descriptionField()?.nativeElement.clientWidth ?? 0;
        if (next !== width) {
          width = next;
          this.fitDescription();
        }
      });
      effect(() => {
        const field = this.descriptionField()?.nativeElement;
        if (field) observer.observe(field);
      });
      inject(DestroyRef).onDestroy(() => observer.disconnect());
    }

    // The state of the repository is read when the box appears; every completed refresh of the working tree reads it again.
    effect(() => {
      const id = this.store.activeId();
      untracked(() => {
        if (id) void this.store.loadCommitState(id);
        // Which AI clients are there is read when the box first appears; a failed draft reads it again.
        if (!this.store.draftClients()) void this.store.loadDraftClients();
      });
    });
  }

  private aria(command: string): string | null {
    const key = this.keys.key(command);
    return key ? key.replace("Mod", isMac() ? "Meta" : "Control").replace("Ctrl", "Control") : null;
  }

  protected typeSummary(event: Event): void {
    this.set({ summary: (event.target as HTMLInputElement).value });
  }

  protected typeDescription(event: Event): void {
    this.set({ description: (event.target as HTMLTextAreaElement).value });
  }

  /** Choosing Amend fills an empty box with the last commit's message. */
  protected toggleAmend(event: Event): void {
    const amend = (event.target as HTMLInputElement).checked;
    const draft = this.draft();
    const last = this.state()?.lastMessage;
    if (amend && last && !draft.summary.trim() && !draft.description.trim()) this.set({ amend, ...splitMessage(last) });
    else this.set({ amend });
  }

  /** Sizes the description to its text. The CSS gives the largest height; past it the field scrolls. */
  private fitDescription(): void {
    const field = this.descriptionField()?.nativeElement;
    if (!field) return;
    field.style.height = "auto";
    // scrollHeight leaves out the border (the split line), which border-box counts, so without it a scrollbar shows.
    field.style.height = `${field.scrollHeight + field.offsetHeight - field.clientHeight}px`;
  }

  protected async commit(): Promise<void> {
    const id = this.store.activeId();
    if (!id || this.reason() || this.working()) return;
    const draft = this.draft();
    if (draft.amend) {
      const branches = await this.store.readPushed(id);
      if (branches === null) return;
      if (branches.length > 0) {
        this.store.askConfirmation({
          title: "Amend a commit that was already pushed?",
          lines: [
            `The last commit was already pushed: ${branches.join(", ")} contains it.`,
            "Amending it rewrites history, and the branch on the remote will no longer match.",
          ],
          items: [],
          confirm: "Amend",
          run: () => void this.finish(id, messageOf(draft), true),
        });
        return;
      }
    }
    await this.finish(id, messageOf(draft), draft.amend);
  }

  /**
   * Commits. The keyboard then goes to the changes that are left, else to the new commit; after a refusal it goes back to the summary,
   * so that the commit key works again. Unless the user moved on meanwhile.
   */
  private async finish(id: string, message: string, amend: boolean): Promise<void> {
    const committed = await this.store.commitStaged(id, message, amend);
    if (!focusIsFree(this.host.nativeElement)) return;
    // Who has begun the next message while the commit ended stays in it: on the list the text would run commands.
    if (committed && this.begun(id)) return;
    if (committed) this.navigation.afterCommit(id);
    else this.summary()?.nativeElement.focus({ preventScroll: true });
  }

  /** Whether the box of a tab holds text of the user. A message that git prepared, such as that of a merge, is not such text. */
  private begun(id: string): boolean {
    const draft = this.store.drafts()[id] ?? emptyDraft;
    const start = draft.prepared ? splitMessage(draft.prepared) : emptyDraft;
    return draft.summary !== start.summary || draft.description !== start.description;
  }

  /** Drafts a message for the staged changes. It asks first when the box holds text. */
  protected makeDraft(): void {
    const id = this.store.activeId();
    if (id) this.store.requestDraft(id);
  }

  protected cancelDraft(): void {
    const id = this.store.activeId();
    if (id) void this.store.cancelDraft(id);
  }

  protected dismissDraftMessage(): void {
    const id = this.store.activeId();
    if (id) this.store.dismissDraftMessage(id);
  }

  protected openSettings(): void {
    this.store.showDraftSettings("client");
  }

  protected dismiss(): void {
    const id = this.store.activeId();
    if (id) this.store.dismissWriteMessage(id);
  }

  private set(change: Partial<typeof emptyDraft>): void {
    const id = this.store.activeId();
    if (id) this.store.setDraft(id, change);
  }
}
