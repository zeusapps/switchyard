import { ALL_PROPERTIES } from "./color-pairs";
import type { MappedColors } from "./theme-mapping";

const block = (theme: MappedColors): string =>
  `color-scheme: ${theme.kind};` + ALL_PROPERTIES.map((property) => `--${property}: ${theme.colors[property]};`).join("");

/**
 * The style sheet of the chosen color themes, with the same selectors as `styles.scss`: dark is the base, "system" follows the
 * operating system, and light and dark set `data-theme`. It comes after the built-in sheet, so it wins where it has a block, and a
 * mode without a block keeps Switchyard's colors. Switching with the system therefore needs no code.
 */
export function themeSheet(light: MappedColors | null, dark: MappedColors | null): string {
  const rules: string[] = [];
  if (dark) rules.push(`:root{${block(dark)}}`);
  if (light) rules.push(`@media (prefers-color-scheme: light){:root:not([data-theme]){${block(light)}}}`);
  if (dark) rules.push(`:root[data-theme="dark"]{${block(dark)}}`);
  if (light) rules.push(`:root[data-theme="light"]{${block(light)}}`);
  return rules.join("\n");
}
