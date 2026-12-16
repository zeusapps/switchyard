// Marks a finished interface build. MSBuild compares the stamp with the sources to decide whether to rebuild.
import { readFile, writeFile } from "node:fs/promises";
import { bundledThemesInfo } from "shiki/themes";
import { mapTheme } from "../dist/ui/mapping/theme-mapping.js";

// Only the page colors are needed before the interface starts. Use the same mapping and default tokens as the window.
const tokens = await readFile(new URL("../src/styles/_tokens.scss", import.meta.url), "utf8");
const pages = {};
for (const kind of ["light", "dark"]) {
  const block = tokens.split(`@mixin ${kind}-tokens`)[1].split("}")[0];
  pages[`${kind}/switchyard`] = /--page:\s*(#[\da-f]{6})/i.exec(block)[1];
}
for (const theme of bundledThemesInfo) {
  pages[`${theme.type}/${theme.id}`] = mapTheme((await theme.import()).default, theme.type).colors.page;
}
await writeFile(new URL("../dist/ui/pages.json", import.meta.url), JSON.stringify(pages));
await writeFile(new URL("../dist/ui/build.stamp", import.meta.url), new Date().toISOString());
