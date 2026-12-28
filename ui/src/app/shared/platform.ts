/** True on macOS, where the command key is the main modifier in place of Ctrl. */
export function isMac(): boolean {
  return /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
}

/** Whether the main modifier of the system is held: Ctrl on Windows, Cmd on a Mac. The other system's modifier does not count. */
export function mainModifier(event: { ctrlKey: boolean; metaKey: boolean }, mac = isMac()): boolean {
  return mac ? event.metaKey : event.ctrlKey;
}

const NAMED = new Map(Object.entries({ " ": "Space", ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right", ContextMenu: "Menu" }));

/** The punctuation keys by their place on the keyboard, named as a US keyboard prints them. */
const PLACED = new Map(Object.entries({
  Backquote: "`", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Backslash: "\\", Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/",
}));

/**
 * The name of the pressed key as the key map writes it. A letter, a digit and a punctuation key are named by the
 * physical key, so that the keys work with any keyboard layout; every other key by what the browser calls it. An event without a
 * physical key, as a virtual keyboard can send, is named by its character.
 */
export function keyName(event: Pick<KeyboardEvent, "key" | "code"> & { altKey?: boolean }): string {
  const code = event.code ?? "";
  // Alt with the digits of the number pad types a character by its number on Windows: no key of the app, so it has its own name.
  if (event.altKey && /^Numpad[0-9]$/.test(code)) return code;
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  return PLACED.get(code) ?? NAMED.get(event.key) ?? (event.key.length === 1 ? event.key.toUpperCase() : event.key);
}
