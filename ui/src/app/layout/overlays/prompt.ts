import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, output, signal, untracked, viewChild } from "@angular/core";
import { groupCompletion, withGroup } from "./branch-groups";
import { Mascot } from "../mascot/mascot";
import { AppStore } from "../../state/app.store";
import type { Prompt as PromptSpec, PromptResult } from "../../state/with-overlay";
import { NameAnswer, nameState } from "./prompt-validation";
import { DialogKeys } from "../keyboard/dialog-keys";
import { KeyWords } from "../keyboard/keycaps";

/** How long the typing has to pause before the name is sent to the backend. */
export const NAME_CHECK_DELAY_MS = 200;

/**
 * The content of a prompt (design decision 6). The overlay host owns the dialog, its focus rules and its Escape; this part owns the
 * fields. A checked name goes to the backend after a short pause in the typing, and only the newest text counts.
 */
@Component({
  selector: "app-prompt",
  imports: [Mascot, DialogKeys, KeyWords],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: "./prompt.html",
  styleUrl: "./prompt.scss",
})
export class Prompt {
  private readonly store = inject(AppStore);
  readonly prompt = input.required<PromptSpec>();
  readonly confirmed = output<PromptResult>();
  readonly cancelled = output<void>();

  protected readonly name = signal("");
  protected readonly message = signal("");
  protected readonly checked = signal(false);
  protected readonly remote = signal<string | null>(null);
  private readonly answer = signal<NameAnswer | null>(null);
  /** The text that Enter confirmed while its check was still running: the confirmation follows the answer, if the text still stands. */
  private readonly wanted = signal<string | null>(null);

  protected readonly state = computed(() => {
    const spec = this.prompt();
    const field = spec.name;
    if (!field) return { state: "valid" } as const;
    return nameState(this.name(), { checked: !!field.check, optional: !!field.optional, unchanged: field.unchanged }, this.answer());
  });
  protected readonly canConfirm = computed(() => this.state().state === "valid" && (this.prompt().remotes ? this.remote() !== null : true) && !this.drafting());

  // The message draft of a stash prompt: the tab it is for, whether it runs, and why it cannot start.
  private readonly draftTab = computed(() => this.prompt().draft?.id ?? null);
  protected readonly drafting = computed(() => {
    const id = this.draftTab();
    return !!id && this.store.draftRuns()[id]?.kind === "stash";
  });
  protected readonly cancelling = computed(() => !!this.store.draftRuns()[this.draftTab() ?? ""]?.cancelling);
  protected readonly draftReason = this.store.activeStashDraftReason;
  protected readonly clientName = this.store.draftClientName;
  /** The client's sentence about a failed or refused draft; the field stays as it was. */
  protected readonly draftFailure = computed(() => {
    const id = this.draftTab();
    return id ? this.store.stashDraftMessage(id) : null;
  });
  /** The question that comes before a draft replaces typed text. */
  protected readonly replacing = signal(false);
  /** Why the confirmed text was refused, until it is typed over. */
  private readonly refusal = signal("");
  private accepting = false;
  private gone = false;
  /** The sentence under the field: why a name cannot be used. */
  protected readonly problem = computed(() => {
    const state = this.state();
    return state.state === "invalid" || state.state === "unchanged" ? state.message : this.refusal();
  });

  constructor() {
    // A draft that is still running when the prompt goes away is cancelled, and nothing it made is kept for the next prompt.
    inject(DestroyRef).onDestroy(() => {
      this.gone = true;
      const id = this.draftTab();
      if (id) this.store.endStashDraft(id);
    });
    // The message of a ready draft goes in the field; a failed one leaves the field as it was.
    effect(() => {
      const id = this.draftTab();
      if (!id || this.store.stashDrafts()[id] === undefined) return;
      untracked(() => {
        const text = this.store.takeStashDraft(id);
        if (text === null) return;
        this.name.set(text);
        // The field was read-only while the draft ran: the user goes on in it, so Enter stashes with the drafted line.
        const input = this.field()?.nativeElement;
        if (!input) return;
        input.value = text;
        input.focus();
        input.setSelectionRange(text.length, text.length);
      });
    });
    // A new prompt starts from its own values.
    effect(() => {
      const spec = this.prompt();
      untracked(() => {
        this.replacing.set(false);
        if (spec.draft) {
          this.store.endStashDraft(spec.draft.id);
          if (!this.store.draftClients()) void this.store.loadDraftClients();
        }
        this.name.set(spec.name?.value ?? "");
        this.message.set("");
        this.checked.set(spec.checkbox?.checked ?? false);
        this.remote.set(spec.remotes?.selected ?? null);
        this.answer.set(null);
        this.wanted.set(null);
        this.refusal.set("");
      });
    });
    // Enter before the answer: confirm when the name proves valid, and drop the wish when it is typed over or found invalid.
    effect(() => {
      const wanted = this.wanted();
      if (wanted === null) return;
      const state = this.state().state;
      untracked(() => {
        if (this.name() !== wanted || state === "invalid" || state === "empty" || state === "unchanged") this.wanted.set(null);
        else if (state === "valid") {
          this.wanted.set(null);
          this.submit();
        }
      });
    });
    // The name is checked when the typing pauses. The check of an older text is dropped when a newer one starts.
    effect((cleanup) => {
      const check = this.prompt().name?.check;
      const value = this.name();
      if (!check || value.length === 0 || value === this.prompt().name?.unchanged) return;
      const abort = new AbortController();
      const timer = setTimeout(async () => {
        const result = await this.store.checkRefName(check.id, check.kind, value, abort.signal);
        if (!abort.signal.aborted) this.answer.set({ value, check: result });
      }, NAME_CHECK_DELAY_MS);
      cleanup(() => {
        clearTimeout(timer);
        abort.abort();
      });
    });
  }

  private readonly field = viewChild<ElementRef<HTMLInputElement>>("nameField");

  protected readonly groups = computed(() => this.prompt().name?.groups ?? []);
  /** The rest of the first group that starts with the typed text, shown after it; Tab or Right accepts it. */
  protected readonly completion = computed(() => groupCompletion(this.name(), this.groups()));

  protected type(event: Event): void {
    this.refusal.set("");
    this.name.set((event.target as HTMLInputElement).value);
  }

  /** A click on a group chip puts the group at the start of the name, and the typing goes on after it. */
  protected insertGroup(group: string): void {
    this.name.set(withGroup(this.name(), group, this.groups()));
    const input = this.field()?.nativeElement;
    if (!input) return;
    input.value = this.name();
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }

  /** Tab, or Right at the end of the text, takes the completion. Any other key, or no completion, goes its way. */
  protected complete(event: KeyboardEvent): void {
    const rest = this.completion();
    const input = event.target as HTMLInputElement;
    if (!rest || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    if (event.key === "Tab" || (event.key === "ArrowRight" && input.selectionStart === input.value.length && input.selectionEnd === input.value.length)) {
      event.preventDefault();
      this.name.set(this.name() + rest);
      input.value = this.name();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  }

  /** Draft asks first when the field holds text; Keep leaves the text and the question goes away. */
  protected draft(): void {
    const id = this.draftTab();
    if (!id || this.drafting() || this.draftReason()) return;
    if (this.name().trim()) this.replacing.set(true);
    else void this.store.startStashDraft(id);
  }

  protected replace(): void {
    const id = this.draftTab();
    this.replacing.set(false);
    if (id && !this.drafting() && !this.draftReason()) void this.store.startStashDraft(id);
  }

  protected cancelDraft(): void {
    const id = this.draftTab();
    if (id) void this.store.cancelDraft(id);
  }

  protected typeMessage(event: Event): void {
    this.message.set((event.target as HTMLTextAreaElement).value);
  }

  protected check(event: Event): void {
    this.checked.set((event.target as HTMLInputElement).checked);
  }

  protected choose(event: Event): void {
    this.remote.set((event.target as HTMLSelectElement).value);
  }

  protected submit(event?: Event): void {
    event?.preventDefault();
    if (this.state().state === "checking") {
      this.wanted.set(this.name());
      return;
    }
    if (!this.canConfirm() || this.accepting) return;
    const result = { name: this.name(), message: this.message(), checked: this.checked(), remote: this.remote() };
    const accept = this.prompt().accept;
    if (accept) void this.accept(accept, result);
    else this.confirmed.emit(result);
  }

  private async accept(accept: NonNullable<PromptSpec["accept"]>, result: PromptResult): Promise<void> {
    this.accepting = true;
    const refused = await accept(result);
    this.accepting = false;
    // Cancelled meanwhile: there is nothing left to close.
    if (this.gone) return;
    if (refused === null) this.confirmed.emit(result);
    else this.refusal.set(refused);
  }
}
