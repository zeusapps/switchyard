/** For specs: the keys that an element shows, in words, one text for all of its keycap groups. */
export function keysIn(element: Element): string {
  return Array.from(element.querySelectorAll("app-keys")).map((keys) => keys.getAttribute("aria-label")).join(" ");
}

/** The buttons of a dialog that show a hint of Escape or Enter, each as its name and its hints. */
export function dialogKeysOf(element: Element): string[] {
  return Array.from(element.querySelectorAll("button")).flatMap((button) => {
    const shown = Array.from(button.querySelectorAll("app-dialog-keys:not([hidden]) app-keys:not(.off)")).map((keys) => keys.getAttribute("aria-label"));
    return shown.length ? [`${button.textContent!.trim()}: ${shown.join(" ")}`] : [];
  });
}
