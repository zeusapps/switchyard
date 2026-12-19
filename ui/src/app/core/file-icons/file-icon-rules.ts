/** The rules file that the build writes to file-icons/rules.json (ui/scripts/file-icons.mjs): icon names with lower-case keys. */
export interface IconTables {
  fileNames: Record<string, string>;
  fileExtensions: Record<string, string>;
  languageIds: Record<string, string>;
  folderNames: Record<string, string>;
  folderNamesOpen: Record<string, string>;
}

export interface IconRules extends IconTables {
  file: string;
  folder: string;
  folderOpen: string;
  /** The language ID that VS Code gives to an extension that the icon set has no rule for. */
  languages: Record<string, string>;
  /** Replacements in light mode. */
  light: IconTables;
}

export type IconKind = "file" | "folder" | "folder-open";
export type ColorMode = "light" | "dark";

function find(table: Record<string, string>, key: string): string | undefined {
  return Object.hasOwn(table, key) ? table[key] : undefined;
}

/**
 * The icon name for the path of a file or folder, or null until the rules have loaded. The path is compared without regard to case.
 * A file tries its parent folder with its name (`.devcontainer/devcontainer.json`), then its exact name, then each extension from the longest compound one (`a.b.ts` tries `b.ts`, then `ts`), then the
 * language of the last extension, and otherwise the generic icon. In light mode a light rule wins over the regular rule at the same step.
 */
export function iconFor(path: string, kind: IconKind, mode: ColorMode, rules: IconRules | null): string | null {
  if (!rules) return null;
  const full = path.toLowerCase().replace(/\/+$/, "");
  const last = full.lastIndexOf("/");
  const lower = full.slice(last + 1);
  // The rules of the icon set may name the parent folder as well; such a rule wins over a rule for the name alone.
  const parentStart = last > 0 ? full.lastIndexOf("/", last - 1) + 1 : 0;
  const withParent = last > 0 ? full.slice(parentStart) : null;
  const tables = mode === "light" ? [rules.light, rules] : [rules];
  const lookup = (pick: (tables: IconTables) => Record<string, string>, key: string): string | undefined => {
    for (const table of tables) {
      const found = find(pick(table), key);
      if (found !== undefined) return found;
    }
    return undefined;
  };

  if (kind !== "file") {
    const open = kind === "folder-open";
    const folders = (table: IconTables) => (open ? table.folderNamesOpen : table.folderNames);
    return (withParent !== null ? lookup(folders, withParent) : undefined) ?? lookup(folders, lower) ?? (open ? rules.folderOpen : rules.folder);
  }

  const exact = (withParent !== null ? lookup((table) => table.fileNames, withParent) : undefined) ?? lookup((table) => table.fileNames, lower);
  if (exact !== undefined) return exact;
  for (let dot = lower.indexOf("."); dot >= 0; dot = lower.indexOf(".", dot + 1)) {
    const extension = lower.slice(dot + 1);
    const found = extension.length > 0 ? lookup((table) => table.fileExtensions, extension) : undefined;
    if (found !== undefined) return found;
  }
  const language = find(rules.languages, lower.slice(lower.lastIndexOf(".") + 1));
  const byLanguage = language !== undefined && lower.includes(".") ? lookup((table) => table.languageIds, language) : undefined;
  return byLanguage ?? rules.file;
}
