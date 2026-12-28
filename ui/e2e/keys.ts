import { DEFAULT_KEYS, keyFor } from "../src/app/layout/overlays/keymap";

/** The keys of the app's own key map, as a spec presses them on the system that it runs on. */
const mac = process.platform === "darwin";

/** How Playwright names the parts of a key that the key map writes in another way. */
const PRESSED: Record<string, string> = { Mod: mac ? "Meta" : "Control", Ctrl: "Control", "`": "Backquote", Up: "ArrowUp", Down: "ArrowDown", Left: "ArrowLeft", Right: "ArrowRight" };

/** The parts of a command's first default key, modifiers first, for a test that holds them down one by one. */
export function keysOf(command: string): string[] {
  const entry = DEFAULT_KEYS.find((candidate) => candidate.command === command);
  if (!entry) throw new Error(`The key map has no key for ${command}.`);
  return keyFor(entry, mac).split("+").map((part) => PRESSED[part] ?? part);
}

/** A command's first default key, for `keyboard.press`. */
export const keyOf = (command: string): string => keysOf(command).join("+");
