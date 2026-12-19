// Writes the icon rules and the notice into the build output, next to the icons that angular.json copies to file-icons/.
// rules.json keeps only icon names (the file name without .svg) with lower-case keys, so the interface can choose an icon
// without the 455 kB original or its paths. The icon set is Material Icon Theme (MIT), pinned in package.json.
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";

// Extensions that VS Code's built-in languages declare (the `contributes.languages` entries of microsoft/vscode, MIT, checked
// against the main branch in December 2026) and that the icon set has no rule for, although it has an icon for the language.
// Only gaps are listed: an extension that the icon set already knows needs no entry. Values are language IDs of the icon set.
export const languageExtensions = {
  mpp: "cpp",
  mxx: "cpp",
  jslintrc: "jsonc",
  jsfmtrc: "jsonc",
  brs: "vb",
  "yaml-tmlanguage": "yaml",
};

const sections = ["fileNames", "fileExtensions", "languageIds", "folderNames", "folderNamesExpanded"];

/**
 * Builds the compact rules from the icon set's material-icons.json. Throws when a section that the rules need is missing, when the language
 * table names a language ID that the rules lack, and, with `hasIcon`, when a rule names an icon that has no SVG file.
 */
export function buildRules(source, languages = languageExtensions, hasIcon = () => true) {
  for (const [where, table] of [["", source], ["light.", source.light ?? {}]]) {
    for (const name of sections) {
      if (typeof table[name] !== "object" || table[name] === null || Object.keys(table[name]).length === 0) throw new Error(`The icon set's rules have no section "${where}${name}".`);
    }
  }
  const iconName = (id) => {
    const definition = source.iconDefinitions[id];
    if (!definition) throw new Error(`The icon set has no definition for "${id}".`);
    const name = basename(definition.iconPath, ".svg");
    if (!hasIcon(name)) throw new Error(`The icon set has no SVG file for the icon "${name}" (rule "${id}").`);
    return name;
  };
  const convert = (table) => {
    const result = {};
    for (const [key, id] of Object.entries(table ?? {})) {
      const name = iconName(id);
      const lower = key.toLowerCase();
      if (result[lower] !== undefined && result[lower] !== name) throw new Error(`Two rules differ only in case: "${key}".`);
      result[lower] = name;
    }
    return result;
  };
  const section = (rules) => ({
    fileNames: convert(rules.fileNames),
    fileExtensions: convert(rules.fileExtensions),
    languageIds: convert(rules.languageIds),
    folderNames: convert(rules.folderNames),
    folderNamesOpen: convert(rules.folderNamesExpanded),
  });

  const rules = {
    file: iconName(source.file),
    folder: iconName(source.folder),
    folderOpen: iconName(source.folderExpanded),
    ...section(source),
    languages: {},
    light: section(source.light ?? {}),
  };
  for (const [extension, language] of Object.entries(languages)) {
    if (rules.languageIds[language] === undefined) throw new Error(`The language table names "${language}" (.${extension}), which the icon rules do not have.`);
    rules.languages[extension.toLowerCase()] = language;
  }
  return rules;
}

async function main() {
  const packageRoot = new URL("../node_modules/material-icon-theme/", import.meta.url);
  const source = JSON.parse(await readFile(new URL("dist/material-icons.json", packageRoot), "utf8"));
  const { version } = JSON.parse(await readFile(new URL("package.json", packageRoot), "utf8"));
  const icons = new Set((await readdir(new URL("icons/", packageRoot))).filter((file) => file.endsWith(".svg")).map((file) => file.slice(0, -4)));
  const output = new URL("../dist/ui/browser/file-icons/", import.meta.url);
  await mkdir(output, { recursive: true });
  await writeFile(new URL("rules.json", output), JSON.stringify(buildRules(source, languageExtensions, (name) => icons.has(name))));
  await writeFile(
    new URL("NOTICE.txt", output),
    `The file and folder icons in this folder are from Material Icon Theme ${version}\n` +
      `(https://github.com/material-extensions/vscode-material-icon-theme), used under the MIT license in LICENSE.\n`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
