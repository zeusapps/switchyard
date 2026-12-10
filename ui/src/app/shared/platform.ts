/** True on macOS, where the command key replaces Ctrl in shortcuts. */
export function isMac(): boolean {
  return /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
}

/** The text of the open shortcut for this system. */
export function openShortcutText(): string {
  return isMac() ? "Cmd+O" : "Ctrl+O";
}

/**
 * The letter of a Ctrl/Cmd shortcut, lower case. The typed character when it is a Latin letter, so that a layout that moves letters
 * keeps the shortcuts where its labels say; otherwise the physical key, so that a layout without Latin letters still has them.
 */
export function shortcutLetter(event: Pick<KeyboardEvent, "key" | "code">): string {
  if (/^[a-z]$/i.test(event.key)) return event.key.toLowerCase();
  return event.code.startsWith("Key") ? event.code.slice(3).toLowerCase() : event.key.toLowerCase();
}
