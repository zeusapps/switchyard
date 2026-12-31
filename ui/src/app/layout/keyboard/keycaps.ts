import { ChangeDetectionStrategy, Component, Pipe, PipeTransform, booleanAttribute, computed, inject, input } from "@angular/core";
import { isMac } from "../../shared/platform";
import { keyParts, keyText } from "../overlays/keymap";
import { HeldModifiers } from "./held";

/**
 * A key as keycaps, one for each key of a stroke, with the strokes of a series set apart (design decision 4). Every place that shows
 * a key draws it with this. A screen reader gets the words of the keys and not their signs. The keycaps are drawn from attributes,
 * so that the text of a button or a menu entry stays its name alone. The size and the color are those of the place that holds it.
 */
@Component({
  selector: "app-keys",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (stroke of strokes(); track $index) {<span class="stroke">@for (cap of stroke; track $index) {<span class="cap" [class.sign]="cap.sign !== cap.word" [attr.data-cap]="cap.sign"></span>}</span>}`,
  host: { role: "img", "[attr.aria-label]": "words()", "[class.lit]": "lit()" },
  styles: `
    :host { display: inline-flex; flex: none; gap: 5px; vertical-align: middle; font-weight: 400; line-height: 12px; white-space: nowrap; }
    .stroke { display: inline-flex; gap: 1px; }
    .cap {
      box-sizing: border-box;
      min-width: 12px;
      padding: 0 2px;
      border: 1px solid color-mix(in srgb, currentColor 35%, transparent);
      border-radius: var(--radius-sm);
      text-align: center;
    }
    .cap::after { content: attr(data-cap); }
    /* A sign is drawn smaller than a letter of the same size, so it gets a larger one. */
    .sign::after { font-size: 1.2em; }
    /* A hint of a button whose modifiers are held: by color only, so that nothing moves. */
    :host(.lit) .cap { border-color: var(--accent); background: var(--accent); color: var(--surface); }
  `,
})
export class Keycaps {
  /** The key as the key map writes it, such as "Mod+G P". */
  readonly key = input.required<string>();
  /** This is the hint of a button: it lights up while the modifiers of its key are held. A menu or a list of keys does not. */
  readonly hint = input(false, { transform: booleanAttribute });
  private readonly held = inject(HeldModifiers);
  protected readonly lit = computed(() => this.hint() && this.held.matches(this.key()));
  protected readonly strokes = computed(() => keyParts(this.key(), isMac()));
  protected readonly words = computed(() => keyText(this.key(), isMac()));
}

/** A key of the key map in words, for an attribute of the element that shows its keycaps. */
@Pipe({ name: "keyWords" })
export class KeyWords implements PipeTransform {
  transform(key: string): string {
    return keyText(key, isMac());
  }
}
