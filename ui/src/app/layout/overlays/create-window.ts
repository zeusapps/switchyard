import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, afterNextRender, afterRenderEffect, computed, effect, inject, input, output, signal, untracked, viewChild, Injector } from "@angular/core";
import type { CreatedWorktree, NewWorktree, OfferedLink, WorktreeName, WorktreeStart } from "../../core/repository-types";
import { AppStore } from "../../state/app.store";
import { errorText } from "../../state/notice";
import { Actions } from "./actions";
import { branchGroups, groupCompletion, withGroup } from "./branch-groups";
import { NAME_CHECK_DELAY_MS } from "./prompt";
import { folderName } from "./removal-words";
import { hasRepositoryTab, repositoryTab } from "./repository-tab";
import { DialogKeys } from "../keyboard/dialog-keys";
import { KeyWords } from "../keyboard/keycaps";

type Phase =
  | { kind: "reading" }
  | { kind: "form" }
  | { kind: "creating" }
  | { kind: "result"; result: CreatedWorktree }
  | { kind: "error"; title: string; message: string; retry: boolean };

/** `failed`: the user decides whether to go on; `old`: they did. */
type Fetch = { kind: "none" } | { kind: "running" } | { kind: "failed"; message: string } | { kind: "old" } | { kind: "done" };

/**
 * New worktree: a name, the start, the folder and the links, and then how it ended. The name has the first focus, Enter creates and
 * Escape cancels. The links are read while the user types, and where the start is on a remote, it is fetched; Create waits for
 * both.
 */
@Component({
  selector: "app-create-window",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogKeys, KeyWords],
  templateUrl: "./create-window.html",
  styleUrls: ["./removal.scss", "./create-window.scss"],
})
export class CreateWindow implements OnInit {
  readonly tabId = input.required<string>();
  readonly start = input.required<WorktreeStart>();
  /** Says whether the tab that the window was opened over is no longer the one to give the focus back to. */
  readonly closed = output<boolean>();
  private readonly store = inject(AppStore);
  private readonly actions = inject(Actions);
  private readonly injector = inject(Injector);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly field = viewChild<ElementRef<HTMLInputElement>>("nameField");

  protected readonly phase = signal<Phase>({ kind: "reading" });
  protected readonly read = signal<NewWorktree | null>(null);
  /** The links on offer; null while they are read. */
  protected readonly links = signal<OfferedLink[] | null>(null);
  protected readonly name = signal("");
  /** The folder that the user typed; null for the usual one. */
  protected readonly typedFolder = signal<string | null>(null);
  protected readonly chosen = signal<ReadonlySet<string>>(new Set());
  protected readonly fetching = signal<Fetch>({ kind: "none" });
  /** The answer of the last check, with what was asked. */
  private readonly answer = signal<{ key: string; check: WorktreeName } | null>(null);
  protected readonly checkFailure = signal<string | null>(null);
  /** Why the last creation was refused; it stays until the user types. */
  protected readonly refusal = signal<string | null>(null);
  /** Grows when the repository may have changed, so that the name is checked again. */
  private readonly epoch = signal(0);
  /** Enter was pressed before the answers were there. */
  protected readonly wanted = signal(false);
  /** A creation runs: the window does not close, so that its end is not lost. */
  readonly busy = computed(() => this.phase().kind === "creating");

  private readonly key = computed(() => JSON.stringify([this.name(), this.typedFolder(), this.epoch()]));
  /** The check of exactly what the fields hold now. */
  protected readonly check = computed(() => (this.answer()?.key === this.key() ? this.answer()!.check : null));
  /** The last check that fits the name, shown while a newer one runs, so that the lines do not blink. */
  protected readonly shown = computed(() => (this.name() ? (this.answer()?.check ?? null) : null));
  protected readonly folder = computed(() => this.typedFolder() ?? this.shown()?.folder ?? "");
  protected readonly project = computed(() => folderName(this.repository()));
  protected readonly groups = computed(() => {
    const refs = this.store.references()[this.tabId()];
    return refs ? branchGroups(refs) : [];
  });
  protected readonly completion = computed(() => groupCompletion(this.name(), this.groups()));
  /** A fetch could change what the name does, unless it opens a branch that is here. */
  private readonly needsFetch = computed(() => {
    const action = this.check()?.action;
    return action !== "local" && action !== "held";
  });
  protected readonly waiting = computed(() => this.wanted() && this.fetching().kind === "running");
  protected readonly canCreate = computed(() => {
    const check = this.check();
    if (!check || check.problem || check.folderProblem || !check.commit) return false;
    if (check.action === "held" || check.action === "none") return false;
    // The links of the last choice are chosen when they arrive: a creation without them would forget them.
    if (this.links() === null) return false;
    const fetch = this.fetching().kind;
    return !this.needsFetch() || (fetch !== "running" && fetch !== "failed");
  });
  /** The button is off only when Enter could not lead anywhere. */
  protected readonly blocked = computed(() => {
    const check = this.check();
    if (!this.name()) return true;
    if (this.fetching().kind === "failed" && this.needsFetch()) return true;
    return !!check && (!!check.problem || !!check.folderProblem || check.action === "held");
  });

  private readonly repository = signal("");
  /** The tab that was active when the window opened. */
  private opened: string | null = null;
  /** The tab that the fetch of the start was sent with. */
  private fetchTab = "";
  private alive = true;

  constructor() {
    afterRenderEffect(() => {
      const phase = this.phase().kind;
      if (phase === "form") return;
      this.element.nativeElement.querySelector<HTMLElement>("[autofocus]")?.focus();
    });
    // The name and the folder are checked when the typing pauses. The check of an older text is dropped when a newer one starts.
    effect((cleanup) => {
      const key = this.key();
      const name = this.name();
      if (!this.read() || !name) return;
      const folder = this.typedFolder();
      const abort = new AbortController();
      const timer = setTimeout(async () => {
        try {
          const check = await this.store.readWorktreeName(this.requestTab(), untracked(this.start), name, folder, abort.signal);
          if (abort.signal.aborted) return;
          this.checkFailure.set(null);
          this.answer.set({ key, check });
        } catch (error) {
          if (abort.signal.aborted) return;
          console.error(error);
          this.wanted.set(false);
          this.checkFailure.set(errorText(error));
        }
      }, NAME_CHECK_DELAY_MS);
      cleanup(() => {
        clearTimeout(timer);
        abort.abort();
      });
    });
    // Enter before the answers: create when they are there, and drop the wish when they say no.
    effect(() => {
      if (!this.wanted()) return;
      const check = this.check();
      const fetch = this.fetching().kind;
      this.links();
      untracked(() => {
        if (check && (check.problem || check.folderProblem || check.action === "held" || (fetch === "failed" && this.needsFetch()))) this.wanted.set(false);
        else if (this.canCreate()) void this.create();
      });
    });
    inject(DestroyRef).onDestroy(() => (this.alive = false));
  }

  ngOnInit(): void {
    this.opened = this.store.activeId();
    this.repository.set(this.store.tabs().find((tab) => tab.id === this.tabId())?.mainPath ?? "");
    if (!this.store.references()[this.tabId()]) void this.store.loadReferences(this.tabId());
    void this.open();
  }

  protected close(): void {
    this.closed.emit(this.store.activeId() !== this.opened || !this.store.tabs().some((tab) => tab.id === this.opened));
  }

  /** A tab of the repository to send the request with, as the tabs are now. */
  private requestTab(): string {
    return repositoryTab(this.store.tabs(), this.tabId(), untracked(this.repository), []);
  }

  protected async open(): Promise<void> {
    this.phase.set({ kind: "reading" });
    this.links.set(null);
    try {
      const read = await this.store.readNewWorktree(this.requestTab(), this.start());
      if (!this.alive) return;
      this.read.set(read);
      this.name.set(read.name);
      this.phase.set({ kind: "form" });
      afterNextRender(() => this.focusName(true), { injector: this.injector });
      void this.readLinks();
      if (read.start.fetchRemote) void this.fetchStart();
    } catch (error) {
      this.cannot(error);
    }
  }

  /** The links take longer than the start, so the name does not wait for them. A fetch changes none, so they are read once. */
  private async readLinks(): Promise<void> {
    try {
      const links = await this.store.readNewWorktreeLinks(this.requestTab());
      if (!this.alive) return;
      this.chosen.set(new Set(links.filter((link) => link.selected).map((link) => link.id)));
      this.links.set(links);
    } catch (error) {
      this.cannot(error);
    }
  }

  private cannot(error: unknown): void {
    console.error(error);
    if (!this.alive) return;
    this.wanted.set(false);
    this.phase.set({ kind: "error", title: "A new worktree cannot be made", message: errorText(error), retry: true });
  }

  protected async fetchStart(): Promise<void> {
    const remote = this.read()?.start.fetchRemote;
    if (!remote || !hasRepositoryTab(this.store.tabs(), this.tabId(), this.repository())) return;
    this.fetching.set({ kind: "running" });
    this.fetchTab = this.requestTab();
    const failure = await this.store.fetchAndWait(this.fetchTab, remote, () => this.fetching().kind === "old");
    // The user went on with the last known state meanwhile: the end of the fetch changes nothing.
    if (!this.alive || this.fetching().kind !== "running") return;
    if (failure !== null) {
      // An Enter from before does not count: going on without the fetch is the user's choice to make now.
      if (this.needsFetch()) this.wanted.set(false);
      this.fetching.set({ kind: "failed", message: failure });
      return;
    }
    await this.readStart();
    if (this.alive && this.fetching().kind === "running") this.fetching.set({ kind: "done" });
  }

  /** The start as it is now. What the user typed and chose stays. */
  private async readStart(): Promise<void> {
    try {
      const read = await this.store.readNewWorktree(this.requestTab(), this.start());
      if (!this.alive || this.fetching().kind === "old") return;
      this.read.set(read);
      this.epoch.update((value) => value + 1);
    } catch (error) {
      console.error(error);
      if (this.alive) this.checkFailure.set(errorText(error));
    }
  }

  protected goOnOld(): void {
    const running = this.fetching().kind === "running";
    this.wanted.set(false);
    this.fetching.set({ kind: "old" });
    // The fetch holds the repository's write queue: a creation would wait for a remote that may never answer.
    if (running) void this.store.cancelStartFetch(this.fetchTab);
    this.focusName();
  }

  private focusName(select = false): void {
    const input = this.field()?.nativeElement;
    if (!input) return;
    input.value = this.name();
    input.focus();
    if (select) input.select();
    else input.setSelectionRange(input.value.length, input.value.length);
  }

  /** The user changed what would be created: a waiting Enter and the last refusal do not count for it. */
  private edited(): void {
    this.wanted.set(false);
    this.refusal.set(null);
  }

  protected type(event: Event): void {
    this.edited();
    this.name.set((event.target as HTMLInputElement).value);
  }

  protected typeFolder(event: Event): void {
    this.edited();
    this.typedFolder.set((event.target as HTMLInputElement).value || null);
  }

  protected insertGroup(group: string): void {
    this.edited();
    this.name.set(withGroup(this.name(), group, this.groups()));
    this.focusName();
  }

  /** Tab, or Right at the end of the text, takes the completion. */
  protected complete(event: KeyboardEvent): void {
    const rest = this.completion();
    const input = event.target as HTMLInputElement;
    if (!rest || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    if (event.key === "Tab" || (event.key === "ArrowRight" && input.selectionStart === input.value.length && input.selectionEnd === input.value.length)) {
      event.preventDefault();
      this.edited();
      this.name.set(this.name() + rest);
      input.value = this.name();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  }

  /** One target for each path: choosing one lets the other of the same path go. */
  protected toggle(link: OfferedLink, event: Event): void {
    const next = new Set(this.chosen());
    if ((event.target as HTMLInputElement).checked) {
      for (const other of this.links() ?? []) if (other.path === link.path) next.delete(other.id);
      next.add(link.id);
    } else next.delete(link.id);
    this.chosen.set(next);
  }

  protected submit(event: Event): void {
    event.preventDefault();
    if (this.phase().kind !== "form" || !this.name()) return;
    if (this.canCreate()) void this.create();
    else if (!this.blocked()) this.wanted.set(true);
  }

  private async create(): Promise<void> {
    const check = this.check()!;
    const start = this.start();
    this.edited();
    this.phase.set({ kind: "creating" });
    let result: CreatedWorktree;
    try {
      result = await this.store.createWorktree(this.requestTab(), {
        kind: start.kind,
        value: start.value,
        name: this.name(),
        folder: this.typedFolder(),
        action: check.action,
        // A new branch starts at the commit that the window shows, also when the start moved after it was read.
        commit: check.action === "new" ? this.read()!.start.commit! : check.commit!,
        links: [...this.chosen()],
      });
    } catch (error) {
      console.error(error);
      if (this.alive) this.phase.set({ kind: "error", title: `No answer for ${this.name()}`, message: `${errorText(error)} Look at the sidebar to see whether the worktree is there.`, retry: false });
      return;
    }
    if (result.outcome === "changed") {
      this.phase.set({ kind: "form" });
      this.refusal.set(result.message);
      this.epoch.update((value) => value + 1);
      afterNextRender(() => this.focusName(), { injector: this.injector });
      return;
    }
    if (result.outcome === "created" && result.tabId) await this.store.showWorktree({ path: result.path, tabId: result.tabId });
    if (result.outcome === "created" && !result.message && result.linksNotMade.length === 0) {
      this.actions.say(`Worktree ${folderName(result.path)} was created.`);
      // No longer busy, so that the window can close.
      this.phase.set({ kind: "result", result });
      this.close();
    } else this.phase.set({ kind: "result", result });
  }

  protected async openHolder(holder: NonNullable<WorktreeName["holder"]>): Promise<void> {
    await this.store.showWorktree({ path: holder.path, tabId: holder.tabId });
    this.close();
  }

  protected back(): void {
    this.phase.set({ kind: "form" });
    this.epoch.update((value) => value + 1);
    afterNextRender(() => this.focusName(), { injector: this.injector });
  }

  protected title(result: CreatedWorktree): string {
    const name = folderName(result.path);
    return result.outcome === "created" ? `Worktree ${name} was created` : `Worktree ${name} was not created`;
  }

  protected short(commit: string | null | undefined): string {
    return commit?.slice(0, 7) ?? "";
  }

  protected from(read: NewWorktree): string {
    return read.start.label === "commit" ? `commit ${this.short(read.start.commit)}` : `${read.start.label} at ${this.short(read.start.commit)}`;
  }

  /** `New branch ABC-123 from origin/main at 1a2b3c4`. */
  protected action(read: NewWorktree, check: WorktreeName): string {
    switch (check.action) {
      case "new":
        return `New branch ${this.name()} from ${this.from(read)}`;
      case "local":
        return `Opens the branch ${this.name()}`;
      case "track":
        return `New branch ${this.name()} that tracks ${check.source} at ${this.short(check.commit)}`;
      case "held":
        return check.holder?.missing
          ? `${this.name()} is checked out in the worktree ${check.holder.name}, whose folder is gone. Use Forget on it in the Worktrees section of the sidebar first.`
          : `${this.name()} is checked out in the worktree ${check.holder?.name}.`;
      default:
        return "";
    }
  }
}
