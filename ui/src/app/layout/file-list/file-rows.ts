import { ChangeTarget, ChangedFile } from "../../core/repository-types";
import { FileListMode } from "../../core/api-client";
import { FileGroup, FileGroupId } from "../../state/with-changes";

/** The height of every row of a file list, in pixels. The list is virtual, so the height is fixed. */
export const FILE_ROW_HEIGHT = 26;

export interface GroupRow {
  type: "group";
  key: string;
  group: FileGroupId;
  title: string;
  count: number;
  added: number;
  removed: number;
}

export interface FolderRow {
  type: "folder";
  /** `<group>:<path of the deepest folder of the line>`. */
  key: string;
  group: FileGroupId;
  /** The names of a chain of single folders, joined with a slash. */
  name: string;
  depth: number;
  collapsed: boolean;
  /** The files below it, in all its subfolders. */
  count: number;
}

export interface FileRow {
  type: "file";
  key: string;
  group: FileGroupId;
  target: ChangeTarget;
  file: ChangedFile;
  /** The file name; in the tree the last part of the path. */
  name: string;
  /** In the path list the folder part of the path, with a trailing slash; empty in the tree. */
  folder: string;
  depth: number;
}

export type ListRow = GroupRow | FolderRow | FileRow;

/** The rows of a file list: a header for each titled group, then its files as a sorted path list or as a tree. */
export function listRows(groups: readonly FileGroup[], mode: FileListMode, collapsed: readonly string[]): ListRow[] {
  const closed = new Set(collapsed);
  const rows: ListRow[] = [];
  for (const group of groups) {
    if (group.title !== null) {
      rows.push({ type: "group", key: `group:${group.id}`, group: group.id, title: group.title, count: group.files.length, added: group.added, removed: group.removed });
    }
    const files = [...group.files].sort((a, b) => comparePaths(a.path, b.path));
    if (mode === "path") {
      for (const file of files) rows.push(fileRow(group, file, 0, true));
    } else {
      rows.push(...treeRows(group, files, closed));
    }
  }
  return rows;
}

/** Paths in git's order: by code unit, so that a folder's files stay together and the order does not depend on the language. */
export function comparePaths(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function fileRow(group: FileGroup, file: ChangedFile, depth: number, withFolder: boolean): FileRow {
  const slash = file.path.lastIndexOf("/");
  return {
    type: "file",
    key: `${group.id}:file:${file.path}`,
    group: group.id,
    target: group.target,
    file,
    name: file.path.slice(slash + 1),
    folder: withFolder ? file.path.slice(0, slash + 1) : "",
    depth,
  };
}

interface Node {
  name: string;
  path: string;
  folders: Map<string, Node>;
  files: ChangedFile[];
  count: number;
}

function treeRows(group: FileGroup, files: readonly ChangedFile[], closed: ReadonlySet<string>): ListRow[] {
  const root: Node = { name: "", path: "", folders: new Map(), files: [], count: 0 };
  for (const file of files) {
    let node = root;
    const parts = file.path.split("/");
    for (const part of parts.slice(0, -1)) {
      const path = node.path ? `${node.path}/${part}` : part;
      let child = node.folders.get(part);
      if (!child) node.folders.set(part, (child = { name: part, path, folders: new Map(), files: [], count: 0 }));
      node = child;
    }
    node.files.push(file);
  }
  countBelow(root);

  const rows: ListRow[] = [];
  const visit = (node: Node, depth: number) => {
    const folders = [...node.folders.values()].sort((a, b) => comparePaths(a.name, b.name));
    for (const folder of folders) {
      // A folder that holds nothing but one folder is joined with it on one line.
      let last = folder;
      let name = folder.name;
      while (last.files.length === 0 && last.folders.size === 1) {
        last = [...last.folders.values()][0];
        name += `/${last.name}`;
      }
      const key = `${group.id}:${last.path}`;
      const collapsed = closed.has(key);
      rows.push({ type: "folder", key, group: group.id, name, depth, collapsed, count: last.count });
      if (!collapsed) visit(last, depth + 1);
    }
    for (const file of node.files) rows.push(fileRow(group, file, depth, false));
  };
  visit(root, 0);
  return rows;
}

/** Sets each folder's count to the files below it, including its subfolders. */
function countBelow(node: Node): number {
  let total = node.files.length;
  for (const folder of node.folders.values()) total += countBelow(folder);
  node.count = total;
  return total;
}
