/**
 * True when a returning focus may move: it is on the page body, nowhere, or inside the given element. A slow write can end after the user
 * went somewhere else, and then the focus stays where the user put it.
 */
export function focusIsFree(host: HTMLElement): boolean {
  const focused = document.activeElement;
  return !focused || focused === document.body || host.contains(focused);
}
