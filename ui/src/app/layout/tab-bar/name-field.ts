import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterEveryRender, afterNextRender, inject, input, viewChild } from "@angular/core";
import { isMac, shortcutLetter } from "../../shared/platform";
import { AppStore } from "../../state/app.store";

/**
 * The text field in which a tab's or a project's name is typed. Enter and leaving it (a click elsewhere or Tab) save; Escape does not.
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
  /** Read once: nothing that happens to the tabs changes what the user typed. */
  protected readonly text = this.store.renaming()?.text ?? "";
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>("field");
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  /** Where the focus was when the typing began; null for a field that was made anew. */
  private before: HTMLElement | null = null;

  constructor() {
    const outside = (event: PointerEvent) => {
      if (!this.host.contains(event.target as Node)) void this.store.commitRename();
    };
    document.addEventListener("pointerdown", outside, true);
    inject(DestroyRef).onDestroy(() => document.removeEventListener("pointerdown", outside, true));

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

  /** The focus went to another element. A field that is moved or removed has no such element and saves nothing. */
  protected left(event: FocusEvent): void {
    if (event.relatedTarget) void this.store.commitRename();
  }

  /** No key of the field reaches the app's shortcuts. */
  protected key(event: KeyboardEvent): void {
    event.stopPropagation();
    // While an input method composes, Enter and Escape are its own.
    if (event.isComposing || event.keyCode === 229) return;
    const modifier = isMac() ? event.metaKey : event.ctrlKey;
    if (event.key === "Enter" || event.key === "Escape") {
      event.preventDefault();
      const back = this.before?.isConnected ? this.before : this.tabButton();
      if (event.key === "Enter") void this.store.commitRename();
      else this.store.cancelRename();
      back?.focus({ preventScroll: true });
    } else if (event.key === "Tab" && !event.ctrlKey) {
      // The browser moves the focus on after this.
      void this.store.commitRename();
    } else if ((modifier && ["f", "o", "p", "w"].includes(shortcutLetter(event))) || (event.ctrlKey && ["Tab", "PageUp", "PageDown"].includes(event.key))) {
      event.preventDefault();
    }
  }

  /** The button of the field's own tab, or of the active one for a project's name. */
  private tabButton(): HTMLElement | null {
    return this.host.closest("app-tab")?.querySelector<HTMLElement>("[role=tab]") ?? document.querySelector<HTMLElement>('app-tab-bar [role=tab][aria-selected="true"]');
  }
}
