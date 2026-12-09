/** True on macOS, where the command key replaces Ctrl in shortcuts. */
export function isMac(): boolean {
  return /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
}

/** The text of the open shortcut for this system. */
export function openShortcutText(): string {
  return isMac() ? "Cmd+O" : "Ctrl+O";
}
