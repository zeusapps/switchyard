/** For specs: the keys that an element shows, in words, one text for all of its keycap groups. */
export function keysIn(element: Element): string {
  return Array.from(element.querySelectorAll("app-keys")).map((keys) => keys.getAttribute("aria-label")).join(" ");
}
