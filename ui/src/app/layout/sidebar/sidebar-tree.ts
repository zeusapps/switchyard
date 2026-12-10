import { LocalBranch, References, SidebarState, Stash, Worktree } from "../../core/repository-types";

export type SectionKey = "local" | "remotes" | "worktrees" | "stashes" | "tags";

export const SECTION_TITLES: Record<SectionKey, string> = {
  local: "Local branches",
  remotes: "Remotes",
  worktrees: "Worktrees",
  stashes: "Stashes",
  tags: "Tags",
};

export type RowKind = "section" | "folder" | "remote" | "local" | "remote-branch" | "tag" | "stash" | "worktree";

/** One visible line of the sidebar, in the order it is shown. */
export interface SidebarRow {
  /** Unique among the rows, and the same from one build to the next, so the focus can follow a row. */
  key: string;
  kind: RowKind;
  depth: number;
  label: string;
  /** The row that a Left key moves up to. Null for a section. */
  parent: string | null;
  /** Sections, folders and remotes can be collapsed. */
  expandable: boolean;
  expanded: boolean;
  /** Sections only: the entries that are shown, which with a filter are the ones that match. */
  count: number;
  /** The commit that choosing the row jumps to. */
  hash: string | null;
  branch?: LocalBranch;
  worktree?: Worktree;
  stash?: Stash;
  /** The key of the collapse list that holds this row: a section's key, or a folder's. */
  collapseKey: string;
  title: string;
}

interface Leaf {
  segments: string[];
  row: Omit<SidebarRow, "depth" | "parent" | "key" | "expandable" | "expanded" | "count" | "collapseKey">;
  key: string;
}

interface Folder {
  folders: Map<string, Folder>;
  leaves: Leaf[];
  remote: boolean;
}

const newFolder = (remote = false): Folder => ({ folders: new Map(), leaves: [], remote });
const byLabel = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "base", numeric: true });

/**
 * The rows of the sidebar for a repository: five sections, with branch names that contain "/" grouped into folders. With a filter
 * only entries whose names contain the text are kept (ignoring case), and what has matches is open whatever the user collapsed.
 */
export function buildTree(references: References, filter: string, state: SidebarState): SidebarRow[] {
  const needle = filter.trim().toLowerCase();
  const filtering = needle !== "";
  const matches = (...names: (string | null)[]) => !filtering || names.some((name) => name?.toLowerCase().includes(needle));
  const rows: SidebarRow[] = [];

  function section(key: SectionKey, root: Folder, count: number, keepOrder = false): void {
    const open = filtering ? count > 0 : !state.collapsedSections.includes(key);
    rows.push({ key: `section:${key}`, kind: "section", depth: 0, label: SECTION_TITLES[key], parent: null, expandable: true, expanded: open, count, hash: null, collapseKey: key, title: "" });
    if (open) emit(root, `section:${key}`, `${key}:`, 1, keepOrder);
  }

  function emit(folder: Folder, parent: string, prefix: string, depth: number, keepOrder = false): void {
    for (const name of [...folder.folders.keys()].sort(byLabel)) {
      const child = folder.folders.get(name)!;
      const path = `${prefix}${name}`;
      const open = filtering || !state.collapsedFolders.includes(path);
      rows.push({
        key: `folder:${path}`,
        kind: child.remote ? "remote" : "folder",
        depth,
        label: name,
        parent,
        expandable: true,
        expanded: open,
        count: 0,
        hash: null,
        collapseKey: path,
        title: "",
      });
      if (open) emit(child, `folder:${path}`, `${path}/`, depth + 1);
    }
    for (const leaf of keepOrder ? folder.leaves : [...folder.leaves].sort((a, b) => byLabel(a.row.label, b.row.label))) {
      rows.push({ ...leaf.row, key: leaf.key, depth, parent, expandable: false, expanded: false, count: 0, collapseKey: "" });
    }
  }

  function insert(root: Folder, leaf: Leaf): void {
    let folder = root;
    for (const segment of leaf.segments.slice(0, -1)) {
      if (!folder.folders.has(segment)) folder.folders.set(segment, newFolder());
      folder = folder.folders.get(segment)!;
    }
    folder.leaves.push(leaf);
  }

  // Local branches
  const local = newFolder();
  let localCount = 0;
  for (const branch of references.local) {
    if (!matches(branch.name)) continue;
    localCount++;
    const segments = branch.name.split("/");
    insert(local, { segments, key: `local:${branch.name}`, row: { kind: "local", label: segments[segments.length - 1], hash: branch.targetHash, branch, title: branch.name } });
  }
  section("local", local, localCount);

  // Remotes: each remote is a folder, and its branches are grouped below it like local ones
  const remotes = newFolder();
  let remoteCount = 0;
  for (const remote of references.remotes) {
    const group = newFolder(true);
    for (const branch of remote.branches) {
      if (!matches(branch.fullName)) continue;
      remoteCount++;
      const segments = branch.name.split("/");
      insert(group, { segments, key: `remote:${branch.fullName}`, row: { kind: "remote-branch", label: segments[segments.length - 1], hash: branch.targetHash, title: branch.fullName } });
    }
    if (!filtering || group.leaves.length > 0 || group.folders.size > 0) remotes.folders.set(remote.name, group);
  }
  section("remotes", remotes, remoteCount);

  // Worktrees, stashes and tags
  const worktrees = newFolder();
  let worktreeCount = 0;
  for (const worktree of references.worktrees) {
    if (!matches(worktree.name, worktree.branch)) continue;
    worktreeCount++;
    worktrees.leaves.push({ segments: [worktree.name], key: `worktree:${worktree.path}`, row: { kind: "worktree", label: worktree.name, hash: null, worktree, title: worktree.path } });
  }
  section("worktrees", worktrees, worktreeCount);

  const stashes = newFolder();
  let stashCount = 0;
  // Newest first, as git lists them (stash@{0} is the newest), so they are not sorted by name.
  for (const stash of references.stashes) {
    if (!matches(stash.message, stash.name)) continue;
    stashCount++;
    stashes.leaves.push({ segments: [stash.name], key: `stash:${stash.name}`, row: { kind: "stash", label: stash.message || stash.name, hash: stash.hash, stash, title: stash.name } });
  }
  section("stashes", stashes, stashCount, true);

  const tags = newFolder();
  let tagCount = 0;
  for (const tag of references.tags) {
    if (!matches(tag.name)) continue;
    tagCount++;
    const segments = tag.name.split("/");
    insert(tags, { segments, key: `tag:${tag.name}`, row: { kind: "tag", label: segments[segments.length - 1], hash: tag.targetHash, title: tag.name } });
  }
  section("tags", tags, tagCount);

  return rows;
}
