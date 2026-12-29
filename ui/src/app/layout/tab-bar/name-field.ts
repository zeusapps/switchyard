import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterEveryRender, afterNextRender, inject, input, viewChild } from "@angular/core";
import { isMac } from "../../shared/platform";
import { KeyMap, kindOf, lookup, strokeOf } from "../overlays/keymap";
import { AppStore } from "../../state/app.store";

/**
 * The text field in which a tab's or a project's name is typed. Enter and leaving it (a click elsewhere or Tab) save; Escape does not.
 * A press outside saves only after it has ended: saving changes the label's width, and the tabs that moved under the pointer would get
 * no click.
 * The store keeps the text, so that a field that is made anew (a single tab became a group) goes on with it. Losing the window's focus
 * changes nothing.
 */
@Component({
  selector: "app-name-field",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<input #field type="text" maxlength="100" spellcheck="false" autocomplete="off" [attr.aria-label]="label()" [value]="text"
    (input)="store.typeName(field.value)" (keydown)="key($event)" (focusout)="left($event)" (auxclick)="$event.stopPropagation()" />`,
  styleUrl: "./name-field.scss",
})
export class NameField {
  readonly label = input.required<string>();
  protected readonly store = inject(AppStore);
  private readonly keys = inject(KeyMap);
  /** Read once: nothing that happens to the tabs changes what the user typed. */
  protected readonly text = this.store.renaming()?.text ?? "";
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>("field");
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  /** A press outside the field that has not ended. */
  private pressed = false;
  /** Where the focus was when the typing began; null for a field that was made anew. */
  private before: HTMLElement | null = null;

  constructor() {
    this.watchPresses();

    afterNextRender(() => {
      const input = this.field().nativeElement;
      const active = document.activeElement;
      this.before = active instanceof HTMLElement && active !== document.body ? active : null;
      input.focus({ preventScroll: true });
      if (this.text === this.store.renaming()?.original) input.select();
      this.host.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
    // The bar can move the field with its tab, which takes the focus away without the user leaving.
    afterEveryRender(() => {
      if (document.activeElement === document.body && this.store.renaming()) this.field().nativeElement.focus({ preventScroll: true });
    });
  }

  /**
   * The focus went to another element. A field that is moved or removed has no such element and saves nothing. The focus that a press
   * moves waits for the end of the press.
   */
  protected left(event: FocusEvent): void {
    if (event.relatedTarget && !this.pressed) void this.store.commitRename();
  }

  /** Ends the typing after a press outside the field, when what the press does has happened. */
  private watchPresses(): void {
    let mouse = false;
    // In a later task, so that the click, which follows the release at once, finds the page as it was at the press.
    const end = () => {
      if (!this.pressed) return;
      setTimeout(() => {
        this.pressed = false;
        void this.store.commitRename();
      });
    };
    const listeners: Partial<Record<keyof DocumentEventMap, (event: Event) => void>> = {
      pointerdown: (event) => {
        this.pressed = !this.host.contains(event.target as Node);
        mouse = (event as PointerEvent).pointerType === "mouse";
      },
      // The click of a finger or a pen can come much later than its release.
      pointerup: () => {
        if (mouse) end();
      },
      click: end,
      auxclick: end,
      // On a Mac the menu opens at the press, and it can keep the release for itself.
      contextmenu: end,
      // The press became a scroll or a drag of the system, which is no click elsewhere: the typing goes on if the field kept the focus.
      pointercancel: () => {
        if (!this.pressed) return;
        this.pressed = false;
        if (document.activeElement !== this.field().nativeElement) void this.store.commitRename();
      },
    };
    // The release does not come when the window loses the focus first, and that alone leaves the field open.
    const lost = () => (this.pressed = false);
    for (const [type, listener] of Object.entries(listeners)) document.addEventListener(type, listener, true);
    window.addEventListener("blur", lost);
    inject(DestroyRef).onDestroy(() => {
      for (const [type, listener] of Object.entries(listeners)) document.removeEventListener(type, listener, true);
      window.removeEventListener("blur", lost);
    });
  }

  /** No key of the field reaches the app's shortcuts. */
  protected key(event: KeyboardEvent): void {
    event.stopPropagation();
    // While an input method composes, Enter and Escape are its own.
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === "Enter" || event.key === "Escape") {
      event.preventDefault();
      const back = this.before?.isConnected ? this.before : this.tabButton();
      if (event.key === "Enter") void this.store.commitRename();
      else this.store.cancelRename();
      back?.focus({ preventScroll: true });
    } else if (event.key === "Tab" && !event.ctrlKey) {
      // The browser moves the focus on after this.
      void this.store.commitRename();
    } else if (kindOf(strokeOf(event)) === "chord" && lookup(this.keys.entries(), strokeOf(event), ["window"], isMac()).length > 0) {
      // The browser does nothing of its own with a chord of the app, such as its search or its print.
      event.preventDefault();
    }
  }

  /** The button of the field's own tab, or of the active one for a project's name. */
  private tabButton(): HTMLElement | null {
    return this.host.closest("app-tab")?.querySelector<HTMLElement>("[role=tab]") ?? document.querySelector<HTMLElement>('app-tab-bar [role=tab][aria-selected="true"]');
  }
}
