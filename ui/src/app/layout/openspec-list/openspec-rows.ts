import { ChangeStatus, ChangedFile, OpenSpecChange, OpenSpecEntry, OpenSpecFolder } from "../../core/repository-types";
import type { FileIconFor } from "../../state/with-file-icons";
import type { OpenSpecMarks, OpenSpecRead } from "../../state/with-openspec";

/** The row that folds the other open changes. It is no folder, so nothing is read for it. */
const OTHER_CHANGES = "others";

/**
 * A row of the OpenSpec list. `key` names the row. `fold` is what a row that folds is folded by: a path below the OpenSpec folder, or
 * the row of the other changes.
 */
export type OpenSpecRow =
  | { type: "change"; key: string; fold: string; depth: number; open: boolean; change: OpenSpecChange }
  /** The line of a change's ledger. */
  | { type: "status"; key: string; depth: number; text: string }
  | { type: "others"; key: string; fold: string; depth: number; open: boolean; count: number }
  /** The specs or the archive. One that holds nothing does not open. */
  | { type: "section"; key: string; fold: string; depth: number; open: boolean; title: string; count: number }
  | { type: "folder"; key: string; fold: string; depth: number; open: boolean; name: string; path: string }
  /** A file, or a link, which has its target and does not open as a folder. */
  | { type: "file"; key: string; depth: number; name: string; path: string; target: string | null; link: boolean }
  | { type: "note"; key: string; depth: number; state: "loading" | "failed" | "empty"; message: string };

/** The set's icon for each main document of a change. */
const DOCUMENT_ICONS: Readonly<Record<string, string>> = { "proposal.md": "document", "design.md": "architecture", "tasks.md": "todo" };
/** A main document: directly in the folder of a change, open or archived. */
const MAIN_DOCUMENT = /^changes\/(?:archive\/[^/]+|(?!archive\/)[^/]+)\/(proposal\.md|design\.md|tasks\.md)$/;
const ARCHIVED_CHANGE = /^changes\/archive\/[^/]+$/;
/** A name that no folder rule has, so that the icon rules give the plain folder. */
const PLAIN_FOLDER = "";

/**
 * The icon of a row, or null for a row without one and while the icon rules are not loaded. A change has the plain folder, so that its
 * name chooses no icon; the other rows that stand for a folder look as a folder of that name does.
 */
export function rowIcon(row: OpenSpecRow, iconFor: FileIconFor): string | null {
  const folder = (path: string, open: boolean) => iconFor(path, open ? "folder-open" : "folder");
  switch (row.type) {
    case "change":
      return folder(PLAIN_FOLDER, row.open);
    case "others":
      return folder("changes", row.open);
    case "section":
      return folder(row.fold.slice(row.fold.lastIndexOf("/") + 1), row.open);
    case "folder":
      return folder(ARCHIVED_CHANGE.test(row.path) ? PLAIN_FOLDER : row.path, row.open);
    case "file": {
      const own = iconFor(row.path, "file");
      const document = MAIN_DOCUMENT.exec(row.path)?.[1];
      return own !== null && document ? DOCUMENT_ICONS[document] : own;
    }
    default:
      return null;
  }
}

/** The rows of the mode, in the order of the spec. */
export function openSpecRows(folder: OpenSpecFolder, reads: Readonly<Record<string, OpenSpecRead>>, folds: Readonly<Record<string, boolean>>): OpenSpecRow[] {
  const rows: OpenSpecRow[] = [];
  const contents = (path: string, depth: number): void => {
    const read = reads[path];
    if (!read || read.status === "loading") rows.push({ type: "note", key: `note:${path}`, depth, state: "loading", message: "Reading the folder" });
    else if (read.status === "failed") rows.push({ type: "note", key: `note:${path}`, depth, state: "failed", message: read.error ?? "The folder could not be read." });
    else for (const entry of read.entries) entryRow(entry, depth);
  };
  const entryRow = (entry: OpenSpecEntry, depth: number): void => {
    if (entry.type !== "folder") {
      rows.push({ type: "file", key: `file:${entry.path}`, depth, name: entry.name, path: entry.path, target: entry.target, link: entry.type === "symbolicLink" });
      return;
    }
    const open = folds[entry.path] === true;
    rows.push({ type: "folder", key: `folder:${entry.path}`, fold: entry.path, depth, open, name: entry.name, path: entry.path });
    if (open) contents(entry.path, depth + 1);
  };
  const changeRows = (change: OpenSpecChange, depth: number, openAtFirst: boolean): void => {
    const open = folds[change.path] ?? openAtFirst;
    rows.push({ type: "change", key: `change:${change.path}`, fold: change.path, depth, open, change });
    const status = [change.stage, change.waiting && `Waiting for you: ${change.waiting}`].filter(Boolean).join(" · ");
    if (status) rows.push({ type: "status", key: `status:${change.path}`, depth: depth + 1, text: status });
    if (open) contents(change.path, depth + 1);
  };

  const own = folder.changes.find((change) => change.name === folder.worktreeChange);
  const others = folder.changes.filter((change) => change !== own);
  if (own) {
    changeRows(own, 0, true);
    if (others.length > 0) {
      const open = folds[OTHER_CHANGES] === true;
      rows.push({ type: "others", key: OTHER_CHANGES, fold: OTHER_CHANGES, depth: 0, open, count: others.length });
      if (open) for (const change of others) changeRows(change, 1, false);
    }
  } else if (others.length > 0) {
    for (const change of others) changeRows(change, 0, false);
  } else {
    rows.push({ type: "note", key: "note:no-change", depth: 0, state: "empty", message: "There is no open change." });
  }
  for (const [title, path, count] of [["Specs", "specs", folder.specs], ["Archive", "changes/archive", folder.archived]] as const) {
    const open = count > 0 && folds[path] === true;
    rows.push({ type: "section", key: `section:${path}`, fold: path, depth: 0, open, title, count });
    if (open) contents(path, 1);
  }
  return rows;
}

/**
 * The file before or after a file among the rows of its folder, by its path below the OpenSpec folder. Folders and links are passed
 * over. Null at the ends, and when the rows do not show the file, as while its folder is folded or not read.
 */
export function openSpecFileBeside(rows: readonly OpenSpecRow[], path: string, step: 1 | -1): string | null {
  const folderOf = (file: string) => file.slice(0, Math.max(0, file.lastIndexOf("/")));
  const files = rows.flatMap((row) => (row.type === "file" && folderOf(row.path) === folderOf(path) ? [row] : []));
  const at = files.findIndex((row) => row.path === path);
  if (at < 0) return null;
  for (let index = at + step; index >= 0 && index < files.length; index += step) {
    if (!files[index].link) return files[index].path;
  }
  return null;
}

/** The folders whose contents a row shows now, by the paths that they are folded by. */
export function shownFolders(rows: readonly OpenSpecRow[]): string[] {
  return rows.flatMap((row) => ((row.type === "change" || row.type === "section" || row.type === "folder") && row.open ? [row.fold] : []));
}

/**
 * The badge of each file with an uncommitted change, by its path from the top of the checkout. A file with changes on both sides of
 * the index shows what the working folder changed, except that a file which is new to the commit stays new.
 */
export function openSpecMarks(lists: OpenSpecMarks | undefined): ReadonlyMap<string, ChangeStatus> {
  const marks = new Map<string, ChangeStatus>();
  const staged = lists?.staged ?? [];
  const add = (files: readonly ChangedFile[]) => {
    for (const file of files) marks.set(file.path, file.status);
  };
  add(staged);
  add(lists?.unstaged ?? []);
  add(staged.filter((file) => file.status === "added" || file.status === "renamed" || file.status === "copied"));
  return marks;
}
