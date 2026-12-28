import { ChangeDetectionStrategy, Component, computed, inject, input } from "@angular/core";
import { AppStore } from "../../state/app.store";
import { Actions } from "../overlays/actions";

/**
 * The badge of a button: the key of its command, from the key map (design decision 4). It is drawn from an attribute and hidden from
 * screen readers, so that the button keeps its name. It takes no room when the command has no key, is not there yet, or the badges
 * are turned off.
 */
@Component({
  selector: "app-key-hint",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: "",
  host: { "aria-hidden": "true", "[attr.data-command]": "command()", "[attr.data-key]": "key()", "[hidden]": "!key()" },
  styles: `
    :host {
      flex: none;
      padding: 0 3px;
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      color: var(--muted);
      font-size: 10px;
      font-weight: 400;
      line-height: 12px;
      white-space: nowrap;
    }
    :host([hidden]) { display: none; }
    :host::after { content: attr(data-key); }
  `,
})
export class KeyHint {
  readonly command = input.required<string>();
  private readonly store = inject(AppStore);
  private readonly actions = inject(Actions);
  protected readonly key = computed(() => (this.store.keyHints() ? (this.actions.keyOf(this.command()) ?? null) : null));
}
