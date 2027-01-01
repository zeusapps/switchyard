import { DOCUMENT } from "@angular/common";
import { ChangeDetectionStrategy, Component, ElementRef, Injectable, afterEveryRender, booleanAttribute, computed, effect, inject, input, signal } from "@angular/core";
import { AppStore } from "../../state/app.store";
import { Keycaps } from "./keycaps";

/** The fields from which Enter submits their form. */
const SUBMITTING = "input:not([type=button]):not([type=submit]),select";

/**
 * While the mouse is down on the text or an empty part of a dialog, the focus is on the dialog itself. This names the control that gets
 * it back at the release: the hints stay as they are for it.
 */
@Injectable({ providedIn: "root" })
export class DialogPress {
  readonly held = signal<HTMLElement | null>(null);
}

/**
 * The key hints of a button of a dialog (design decision 6). Escape and Enter there are the dialog's own keys and no entries of the
 * key map, so the hints are drawn from what the keys do: `escape` marks the button that cancels or closes, and Enter stands on the
 * button that it would press now, which is the focused one, or the submit button while the focus is in a field of its form. A button
 * that keeps Enter from itself `refuses` it. No room is kept for a hint that is not shown, so a button is as wide as what it shows; a
 * small button, such as a chip, has its hint `floating` over its corner instead. Hidden from screen readers, so that the button keeps
 * its name.
 */
@Component({
  selector: "app-dialog-keys",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Keycaps],
  template: `
    @if (hints()) {
      @if (escape()) {<app-keys key="Escape" />}
      @if (entered()) {<app-keys class="enter" key="Enter" />}
    }
  `,
  host: {
    "aria-hidden": "true",
    "[class.floating]": "floating()",
    "[hidden]": "!hints() || (!escape() && !entered())",
    "(document:focusin)": "look()",
    "(document:focusout)": "look()",
  },
  styles: `
    /*
     * A press moves the focus, and the Enter hint with it, before the release. What the pressed button gains beside its Escape hint
     * (the gap in here and the cap) has to equal what the other button loses with its only hint (the button's gap, this margin and the
     * cap), or the pressed button moves under the pointer and gets no click.
     */
    :host { --lead: 2px; display: inline-flex; flex: none; gap: calc(var(--space-1) + var(--lead)); margin-inline-start: var(--lead); color: var(--muted); font-size: 10px; line-height: 12px; }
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
  private readonly press = inject(DialogPress);
  private readonly enter = signal(false);
  protected readonly entered = computed(() => this.enter() && !this.refuses());

  constructor() {
    // A button can become disabled, or a field's form can appear, without the focus moving.
    afterEveryRender(() => this.look());
    // The press can end with no move of the focus: a field waits while text of the dialog is selected.
    effect(() => this.look());
  }

  protected look(): void {
    this.enter.set(this.pressed());
  }

  /** Whether Enter would press the button now. */
  private pressed(): boolean {
    const button = this.host.nativeElement.closest("button");
    if (!button || button.disabled) return false;
    const held = this.press.held();
    const focused = this.document.activeElement;
    const active = held && focused?.nodeName === "DIALOG" ? held : focused;
    if (active === button) return true;
    return button.type === "submit" && !!button.form && !!active?.matches(SUBMITTING) && (active as HTMLInputElement).form === button.form;
  }
}
