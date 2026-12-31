import { Injectable, signal } from "@angular/core";
import { isMac } from "../../shared/platform";
import { canonical, strokeOf } from "../overlays/keymap";

/** The modifiers of a stroke that the key map wrote, such as "Mod+Shift". */
const modifiersOf = (stroke: string): string => stroke.split("+").slice(0, -1).filter(Boolean).join("+");

/**
 * The modifiers that are held now, as the key map writes them, so that the key hints of buttons that start with exactly these light
 * up (design decision 5). `Keys`, which listens to the window, sets them from every key event. Empty when nothing lights up: with
 * nothing held, and with Shift alone or AltGr, which are both held while the user types.
 */
@Injectable({ providedIn: "root" })
export class HeldModifiers {
  private readonly held = signal("");

  read(event: KeyboardEvent): void {
    // AltGr on Windows arrives as Ctrl with Alt.
    const altGr = event.key === "AltGraph" || !!event.getModifierState?.("AltGraph");
    const held = altGr ? "" : modifiersOf(strokeOf(event));
    this.held.set(held === "Shift" ? "" : held);
  }

  clear(): void {
    this.held.set("");
  }

  /** Whether the first stroke of a key uses exactly the held modifiers. */
  matches(key: string): boolean {
    const held = this.held();
    return !!held && modifiersOf(canonical(key, isMac()).split(" ")[0]) === held;
  }
}
