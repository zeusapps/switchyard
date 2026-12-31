import { DOCUMENT } from "@angular/common";
import { ChangeDetectionStrategy, Component, ElementRef, afterEveryRender, booleanAttribute, computed, inject, input, signal } from "@angular/core";
import { AppStore } from "../../state/app.store";
import { Keycaps } from "./keycaps";

/** The fields from which Enter submits their form. */
const SUBMITTING = "input:not([type=button]):not([type=submit]),select";

/**
 * The key hints of a button of a dialog (design decision 6). Escape and Enter there are the dialog's own keys and no entries of the
 * key map, so the hints are drawn from what the keys do: `escape` marks the button that cancels or closes, and Enter stands on the
 * button that it would press now, which is the focused one, or the submit button while the focus is in a field of its form. A button
 * that keeps Enter from itself `refuses` it. The room of the hint is kept, so that nothing moves with the focus; a small button, such
 * as a chip, has it `floating` over its corner instead. Hidden from screen readers, so that the button keeps its name.
 */
@Component({
  selector: "app-dialog-keys",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Keycaps],
  template: `
    @if (hints()) {
      @if (escape()) {<app-keys key="Escape" />}
      @if (!refuses()) {<app-keys class="enter" key="Enter" [class.off]="!enter()" />}
    }
  `,
  host: {
    "aria-hidden": "true",
    "[class.floating]": "floating()",
    "[hidden]": "!hints() || (refuses() && !escape()) || (floating() && !enter())",
    "(document:focusin)": "look()",
    "(document:focusout)": "look()",
  },
  styles: `
    :host { display: inline-flex; flex: none; gap: 3px; margin-inline-start: 2px; color: var(--muted); font-size: 10px; line-height: 12px; }
    :host([hidden]) { display: none; }
    :host(.floating) {
      position: absolute;
      inset-block-start: -7px;
      inset-inline-end: -5px;
      margin: 0;
      border-radius: var(--radius-sm);
      background: var(--surface);
      pointer-events: none;
    }
    app-keys { line-height: inherit; }
    .off { visibility: hidden; }
  `,
})
export class DialogKeys {
  readonly escape = input(false, { transform: booleanAttribute });
  readonly floating = input(false, { transform: booleanAttribute });
  readonly refuses = input(false);
  private readonly store = inject(AppStore);
  /** The setting that hides the hints of buttons hides these too. */
  protected readonly hints = computed(() => !!this.store.keyHints?.());
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly document = inject(DOCUMENT);
  protected readonly enter = signal(false);

  constructor() {
    // A button can become disabled, or a field's form can appear, without the focus moving.
    afterEveryRender(() => this.look());
  }

  protected look(): void {
    this.enter.set(this.pressed());
  }

  /** Whether Enter would press the button now. */
  private pressed(): boolean {
    const button = this.host.nativeElement.closest("button");
    if (!button || button.disabled) return false;
    const active = this.document.activeElement;
    if (active === button) return true;
    return button.type === "submit" && !!button.form && !!active?.matches(SUBMITTING) && (active as HTMLInputElement).form === button.form;
  }
}
