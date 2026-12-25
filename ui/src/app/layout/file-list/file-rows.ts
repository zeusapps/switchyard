import { ChangeTarget, ChangedFile, FolderEntryType, WorkingLink } from "../../core/repository-types";
import { FileListMode } from "../../core/api-client";
import { LINK_FOLDER_LIMIT, FileGroup, FileGroupId, FolderRead, linkAbove, opens } from "../../state/with-changes";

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
  /** The files below it, in all its subfolders. In All files only the changed ones are counted, so the count can be zero. */
  count: number;
  /** Set when the folder is a link of the working folder. */
  link?: WorkingLink;
}

export interface FileRow {
  type: "file";
  key: string;
  group: FileGroupId;
  target: ChangeTarget;
  /** The changed file. Null for a file that All files lists without a change. */
  file: ChangedFile | null;
  path: string;
  /** What an unchanged entry is; a changed file is a file. */
  entryType: FolderEntryType;
  /** A file of All files that has no change: no badge, dimmed. */
  unchanged: boolean;
  /** The file name; in the tree the last part of the path. */
  name: string;
  /** In the path list the folder part of the path, with a trailing slash; empty in the tree. */
  folder: string;
  depth: number;
  /** Set when the entry is a link of the working folder. */
  link?: WorkingLink;
  /** A link that no read of its folder lists, and that has no file to read: choosing it does nothing. */
  inert?: boolean;
  /** The link that the file is read through: the folder link it is behind, or the link to a file that it is. */
  through?: WorkingLink;
}

/** What a folder of All files shows in place of its entries while they are read, or when reading them failed. */
export interface NoteRow {
  type: "note";
  key: string;
  group: FileGroupId;
  state: "loading" | "failed";
  /** Git's message when the read failed. */
  message: string;
  depth: number;
}

export type ListRow = GroupRow | FolderRow | FileRow | NoteRow;

/** The unchanged files that All files lists: the folders that were read for one group, and the folders the user opened. */
export interface Listing {
  group: FileGroupId;
  /** By folder path; the root is the empty path. */
  folders: Readonly<Record<string, FolderRead>>;
  /** Keys of the folders without changes that the user opened. */
  opened: readonly string[];
  /** Every changed path of the listed target, also those of another group (a conflicted file): none of them is listed as unchanged. */
  changed: ReadonlySet<string>;
  /** The links of the working folder, where the working tree is listed. */
  links?: readonly WorkingLink[];
}

/**
 * The rows of a file list: a header for each titled group, then its files as a sorted path list or as a tree. In All files the tree
 * also holds the entries of the folders that were read, and a folder starts open only when it has a change below it or was opened.
 */
export function listRows(groups: readonly FileGroup[], mode: FileListMode, collapsed: readonly string[], listing?: Listing): ListRow[] {
  const closed = new Set(collapsed);
  const rows: ListRow[] = [];
  for (const group of groups) {
    if (group.title !== null) {
      rows.push({ type: "group", key: `group:${group.id}`, group: group.id, title: group.title, count: group.files.length, added: group.added, removed: group.removed });
    }
    const files = [...group.files].sort((a, b) => comparePaths(a.path, b.path));
    if (mode === "path") {
      for (const file of files) rows.push(fileRow(group, { path: file.path, file, type: "file" }, 0, true));
    } else {
      rows.push(...treeRows(group, files, closed, mode === "all", listing?.group === group.id ? listing : null, new Set(listing?.opened ?? [])));
    }
  }
  return rows;
}

/** Paths in git's order: by code unit, so that a folder's files stay together and the order does not depend on the language. */
export function comparePaths(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

interface Leaf {
  path: string;
  file: ChangedFile | null;
  type: FolderEntryType;
  link?: WorkingLink;
  inert?: boolean;
  through?: WorkingLink;
}

function fileRow(group: FileGroup, leaf: Leaf, depth: number, withFolder: boolean): FileRow {
  const slash = leaf.path.lastIndexOf("/");
  return {
    type: "file",
    key: `${group.id}:file:${leaf.path}`,
    group: group.id,
    target: group.target,
    file: leaf.file,
    path: leaf.path,
    entryType: leaf.type,
    unchanged: leaf.file === null,
    name: leaf.path.slice(slash + 1),
    folder: withFolder ? leaf.path.slice(0, slash + 1) : "",
    depth,
    ...(leaf.link ? { link: leaf.link, inert: leaf.inert } : {}),
    ...(leaf.through ? { through: leaf.through } : {}),
  };
}

interface Node {
  name: string;
  path: string;
  folders: Map<string, Node>;
  files: Leaf[];
  /** The changed files below it, in all its subfolders. */
  changed: number;
  /** The read of this folder's entries, where All files has one. */
  read: FolderRead | null;
  /** The folder is a link. */
  link?: WorkingLink;
  /** The folder is a link to a folder, or behind one: it is shown also when it is empty. */
  linked?: boolean;
}

function treeRows(group: FileGroup, files: readonly ChangedFile[], closed: ReadonlySet<string>, allMode: boolean, listing: Listing | null, opened: ReadonlySet<string>): ListRow[] {
  const root: Node = { name: "", path: "", folders: new Map(), files: [], changed: 0, read: null };
  const nodeAt = (path: string): Node => {
    let node = root;
    for (const part of path === "" ? [] : path.split("/")) {
      const childPath = node.path ? `${node.path}/${part}` : part;
      let child = node.folders.get(part);
      if (!child) node.folders.set(part, (child = { name: part, path: childPath, folders: new Map(), files: [], changed: 0, read: null }));
      node = child;
    }
    return node;
  };
  const changedPaths = new Set<string>(listing?.changed);
  for (const file of files) {
    changedPaths.add(file.path);
    const slash = file.path.lastIndexOf("/");
    nodeAt(file.path.slice(0, Math.max(slash, 0))).files.push({ path: file.path, file, type: "file" });
  }
  const links = new Map((listing?.links ?? []).map((link) => [link.path, link]));
  /** The entries of the reads that the link rows replace. */
  const readLinks = new Set<string>();
  if (listing) {
    for (const [folder, read] of Object.entries(listing.folders)) {
      const through = linkAbove(listing.links, folder);
      // Behind a link, a folder that was opened and is not listed any more is not shown from its old read.
      const above = through && folder !== through.path ? listing.folders[folder.slice(0, folder.lastIndexOf("/"))] : undefined;
      if (above?.status === "ready" && !above.entries.some((entry) => entry.path === folder && entry.type === "folder")) continue;
      const node = nodeAt(folder);
      node.read = read;
      node.linked = !!through;
      if (read.status !== "ready") continue;
      for (const entry of read.entries) {
        if (links.has(entry.path)) {
          if (entry.type !== "folder") readLinks.add(entry.path);
        } else if (entry.type === "folder") nodeAt(entry.path);
        // Git for Windows reports the files inside an untracked junction as changes, so a folder of changes can share its path with the
        // link entry. The folder stays, because the changes below it must stay reachable, and the link is not shown a second time.
        else if (!changedPaths.has(entry.path) && !node.folders.has(entry.path.slice(entry.path.lastIndexOf("/") + 1))) {
          node.files.push({ path: entry.path, file: null, type: entry.type, ...(through ? { through } : {}) });
        }
      }
    }
  }
  // A link to a folder is a folder that shows its target; changes behind a link that git does not ignore are listed in it. Any
  // other link is one row.
  for (const link of links.values()) {
    const slash = link.path.lastIndexOf("/");
    const parent = nodeAt(link.path.slice(0, Math.max(slash, 0)));
    const behind = parent.folders.get(link.path.slice(slash + 1));
    const leaf = parent.files.find((candidate) => candidate.path === link.path);
    // In a commit, a link that the commit changed stays the one row of that change, so that it is not listed twice.
    if (opens(link) && !(leaf && group.id === "files")) {
      // Git reports a symbolic link itself as a change: that row stays beside the folder.
      if (leaf) leaf.link = link;
      const node = nodeAt(link.path);
      node.link = link;
      node.linked = true;
    } else if (behind && behind.files.length + behind.folders.size > 0) behind.link = link;
    else if (leaf) leaf.link = link;
    else {
      parent.folders.delete(link.path.slice(slash + 1));
      // A changed file of another group is listed there.
      if (changedPaths.has(link.path)) continue;
      // A link to a file that git does not list has no view of its own, so it opens the file behind it.
      const listed = readLinks.has(link.path);
      const file = !listed && !link.folder && !link.missing;
      parent.files.push({ path: link.path, file: null, type: "symbolicLink", link, inert: !listed && !file, ...(file ? { through: link } : {}) });
    }
  }
  countBelow(root);

  const rows: ListRow[] = [];
  const visit = (node: Node, depth: number) => {
    if (node.read?.status === "loading") rows.push({ type: "note", key: `${group.id}:note:${node.path}`, group: group.id, state: "loading", message: "Reading the folder", depth });
    else if (node.read?.status === "failed") rows.push({ type: "note", key: `${group.id}:note:${node.path}`, group: group.id, state: "failed", message: node.read.error ?? "The folder could not be read.", depth });
    const folders = [...node.folders.values()].sort((a, b) => comparePaths(a.name, b.name));
    for (const folder of folders) {
      if (listing && holdsNothing(folder)) continue;
      // A folder that holds nothing but one folder is joined with it on one line. In All files that is only known for a folder that was read.
      let last = folder;
      let name = folder.name;
      while (!last.link && last.files.length === 0 && last.folders.size === 1 && (!listing || last.read?.status === "ready")) {
        const next = [...last.folders.values()][0];
        if (listing && next.read?.status !== "ready" && next.changed === 0) break;
        last = next;
        name += `/${last.name}`;
      }
      const key = `${group.id}:${last.path}`;
      // A link with very many folders with changes starts closed, like one without changes (`LINK_FOLDER_LIMIT`).
      const collapsed = closed.has(key) || (allMode && !opened.has(key) && (last.changed === 0 || (!!last.link && changedFolderCount(last) > LINK_FOLDER_LIMIT)));
      rows.push({ type: "folder", key, group: group.id, name, depth, collapsed, count: last.changed, ...(last.link ? { link: last.link } : {}) });
      if (!collapsed) visit(last, depth + 1);
    }
    for (const leaf of [...node.files].sort((a, b) => comparePaths(a.path, b.path))) rows.push(fileRow(group, leaf, depth, false));
  };
  visit(root, 0);
  return rows;
}

/**
 * A folder that was read and has nothing to show: every file in it is a change of another group (a conflicted file), so it would open
 * empty. A folder that was not read yet is never hidden, because it is not known what it holds.
 */
function holdsNothing(node: Node): boolean {
  return !node.linked && node.read?.status === "ready" && node.files.length === 0 && [...node.folders.values()].every(holdsNothing);
}

/** The folder itself and the folders below it that have a change. */
function changedFolderCount(node: Node): number {
  return [...node.folders.values()].reduce((count, folder) => count + (folder.changed > 0 ? changedFolderCount(folder) : 0), 1);
}

/** Sets each folder's count to the changed files below it, including its subfolders. */
function countBelow(node: Node): void {
  let changed = node.files.filter((leaf) => leaf.file !== null).length;
  for (const folder of node.folders.values()) {
    countBelow(folder);
    changed += folder.changed;
  }
  node.changed = changed;
}
