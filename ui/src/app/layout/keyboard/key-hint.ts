import { ChangeDetectionStrategy, Component, computed, inject, input } from "@angular/core";
import { AppStore } from "../../state/app.store";
import { Actions } from "../overlays/actions";
import { Keycaps } from "./keycaps";

/**
 * The badge of a button: the keycaps of its command's key, from the key map (design decision 4). It is hidden from
 * screen readers, so that the button keeps its name. It takes no room when the command has no key, is not there yet, or the badges
 * are turned off.
 */
@Component({
  selector: "app-key-hint",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Keycaps],
  template: `@if (key(); as key) {<app-keys hint [key]="key" />}`,
  host: { "aria-hidden": "true", "[attr.data-command]": "command()", "[hidden]": "!key()" },
  styles: `
    :host {
      flex: none;
      color: var(--muted);
      font-size: 10px;
      line-height: 12px;
      white-space: nowrap;
    }
    :host([hidden]) { display: none; }
    app-keys { line-height: inherit; }
  `,
})
export class KeyHint {
  readonly command = input.required<string>();
  private readonly store = inject(AppStore);
  private readonly actions = inject(Actions);
  protected readonly key = computed(() => (this.store.keyHints() ? (this.actions.keyOf(this.command()) ?? null) : null));
}
