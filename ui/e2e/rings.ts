import type { Locator } from "@playwright/test";

/** Every focus ring that the user sees in `root`: which element has it and how it looks. */
export const ringsOf = (root: Locator) => root.evaluate((element) => Array.from(element.querySelectorAll("*"), (found) => {
  const style = getComputedStyle(found);
  if (style.outlineStyle === "none") return "";
  return `${found.getAttribute("data-testid") ?? found.tagName} ${style.outlineWidth} ${style.outlineStyle} ${style.outlineColor} ${style.outlineOffset}`;
}).filter(Boolean));
