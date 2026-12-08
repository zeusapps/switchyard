import { Theme } from "./api-client";

/**
 * Light and dark are set as an attribute that the style sheet reads. With "system" there is no attribute,
 * and the style sheet follows the operating system by itself, so a change of the system theme needs no code here.
 */
export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
  if (theme === "system") {
    root.removeAttribute("data-theme");
  } else {
    root.setAttribute("data-theme", theme);
  }
}
