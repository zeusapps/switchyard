import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, output, signal, untracked, viewChild } from "@angular/core";
import { groupCompletion, withGroup } from "./branch-groups";
import { AppStore } from "../../state/app.store";
import type { Prompt as PromptSpec, PromptResult } from "../../state/with-overlay";
import { NameAnswer, nameState } from "./prompt-validation";

/** How long the typing has to pause before the name is sent to the backend. */
export const NAME_CHECK_DELAY_MS = 200;

/**
 * The content of a prompt (design decision 6). The overlay host owns the dialog, its focus rules and its Escape; this part owns the
 * fields. A checked name goes to the backend after a short pause in the typing, and only the newest text counts.
 */
@Component({
  selector: "app-prompt",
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
  protected readonly canConfirm = computed(() => this.state().state === "valid" && (this.prompt().remotes ? this.remote() !== null : true));
  /** The sentence under the field: why a name cannot be used. */
  protected readonly problem = computed(() => {
    const state = this.state();
    return state.state === "invalid" || state.state === "unchanged" ? state.message : "";
  });

  constructor() {
    // A new prompt starts from its own values.
    effect(() => {
      const spec = this.prompt();
      untracked(() => {
        this.name.set(spec.name?.value ?? "");
        this.message.set("");
        this.checked.set(spec.checkbox?.checked ?? false);
        this.remote.set(spec.remotes?.selected ?? null);
        this.answer.set(null);
        this.wanted.set(null);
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
    if (!this.canConfirm()) return;
    this.confirmed.emit({ name: this.name(), message: this.message(), checked: this.checked(), remote: this.remote() });
  }
}
