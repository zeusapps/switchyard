import { RepositoryService } from "../core/repository-service";
import { ChangeList, ChangedFile, CommitSummary, GraphLayout, GraphPage, GraphRow, OpenResponse, OperationInfo, RepositoryTab, TabList, WorkingTreeStatus } from "../core/repository-types";
import { packLine } from "../layout/graph/graph-geometry";

/** What the unit tests use in place of the backend. Each method can be replaced to change an answer or to fail. */
export type FakeService = { [K in keyof RepositoryService]: RepositoryService[K] };

export function row(index: number, overrides: Partial<GraphRow> = {}): GraphRow {
  return {
    kind: "commit",
    hash: hashOf(index),
    authorName: "Ada Example",
    authorEmail: "ada@example.test",
    authorTime: "2026-11-02T10:00:00Z",
    subject: `Commit ${index}`,
    bodyPreview: "",
    stashName: null,
    isDetachedHead: false,
    labels: [],
    ...overrides,
  };
}

export function hashOf(index: number): string {
  return index.toString(16).padStart(40, "0");
}

export function layoutOf(): GraphLayout {
  return { column: 0, color: 0, missingParent: false, lines: [packLine(0, 0, 0, false)] };
}

/** A page of the fake history, which has `rowCount` commits whose subject is "Commit <index>". */
export function page(start: number, count: number, rowCount: number, version = 1): GraphPage {
  const end = Math.min(rowCount, start + count);
  const rows: GraphRow[] = [];
  const layout: GraphLayout[] = [];
  for (let index = start; index < end; index++) {
    rows.push(row(index));
    layout.push(layoutOf());
  }
  return {
    version,
    rowCount,
    columnCount: 1,
    headRow: rowCount > 0 ? 0 : null,
    headColumn: rowCount > 0 ? 0 : null,
    head: { hash: rowCount > 0 ? hashOf(0) : null, branch: "main" },
    start,
    rows,
    layout,
    linesAbove: start > 0 ? [packLine(0, 0, 0, false)] : null,
  };
}

export function summaryOf(hash: string, overrides: Partial<CommitSummary> = {}): CommitSummary {
  const signature = { name: "Ada Example", email: "ada@example.test", time: "2026-11-02T10:00:00Z" };
  return { kind: "commit", hash, parents: [], author: signature, committer: signature, message: "Subject\n\nBody", stashName: null, ...overrides };
}

export function tab(id: string, overrides: Partial<RepositoryTab> = {}): RepositoryTab {
  return {
    id, path: `C:/repos/${id}`, name: id, parentName: "repos", state: "ready", message: null, refreshError: null,
    group: null, groupName: null, shortName: id, isMain: true, changedFiles: null, filesLeft: false, canOpenMain: false, groupColor: null, mainPath: null, renamed: false, ...overrides,
  };
}

export function tabs(...ids: string[]): TabList {
  return {
    activeId: ids[0] ?? null,
    tabs: ids.map((id) => tab(id)),
  };
}

export const noOperation: OperationInfo = { kind: null, source: null, target: null, hash: null, step: null, total: null, conflicted: 0 };

export const noChanges: WorkingTreeStatus = { modified: 0, added: 0, deleted: 0, hasChanges: false };

export const emptyChangeList: ChangeList = { files: [], added: 0, removed: 0, commonAncestor: null, sinceSplitApplied: false };

export function changedFile(path: string, overrides: Partial<ChangedFile> = {}): ChangedFile {
  return {
    status: "modified",
    path,
    oldPath: null,
    oldMode: "100644",
    newMode: "100644",
    oldBlob: "1".repeat(40),
    newBlob: "2".repeat(40),
    added: 1,
    removed: 1,
    isBinary: false,
    untracked: false,
    conflicted: false,
    ...overrides,
  };
}

export function changeList(files: ChangedFile[], overrides: Partial<ChangeList> = {}): ChangeList {
  return {
    files,
    added: files.reduce((sum, file) => sum + (file.added ?? 0), 0),
    removed: files.reduce((sum, file) => sum + (file.removed ?? 0), 0),
    commonAncestor: null,
    sinceSplitApplied: false,
    ...overrides,
  };
}

export function fakeService(overrides: Partial<FakeService> = {}): FakeService {
  const opened: OpenResponse = { outcome: "opened", id: "a", refusal: null, message: null };
  const fail = (name: string) => () => Promise.reject(new Error(`${name} was not expected`));
  return {
    tabs: async () => tabs(),
    openPath: async () => opened,
    openDialog: async () => opened,
    activate: async () => tabs(),
    close: async () => tabs(),
    openMain: async () => opened,
    closeTabs: async () => tabs(),
    setGroupColor: async () => tabs(),
    setName: async () => tabs(),
    unopenedWorktrees: async () => 0,
    openWorktrees: async () => tabs(),
    reorder: async () => tabs(),
    graphPage: async (_id, start, count) => page(start, count, 450),
    lookup: async () => null,
    summary: async (_id, hash) => summaryOf(hash),
    status: async () => noChanges,
    references: fail("references"),
    worktreeChanges: async () => ({ worktrees: [] }),
    agentSessions: async () => ({ worktrees: [] }),
    repairReference: async () => undefined,
    newWorktree: fail("newWorktree"),
    newWorktreeLinks: async () => [],
    worktreeName: fail("worktreeName"),
    createWorktree: fail("createWorktree"),
    links: async () => [],
    linkFolder: fail("linkFolder"),
    linkContent: fail("linkContent"),
    openSpec: async () => ({ setting: null, folder: null }),
    openSpecFolder: async () => [],
    setOpenSpecPlace: async () => undefined,
    openSpecContent: fail("openSpecContent"),
    openLinkTarget: async () => undefined,
    removalQuestion: fail("removalQuestion"),
    finishedWorktrees: async () => [],
    removeWorktrees: fail("removeWorktrees"),
    deleteLeftover: fail("deleteLeftover"),
    search: fail("search"),
    sidebarState: async () => ({ collapsedSections: [], collapsedFolders: [] }),
    saveSidebarState: async (_id, state) => state,
    check: async () => undefined,
    changes: async () => emptyChangeList,
    fileDiff: fail("fileDiff"),
    folder: async () => [],
    fileContent: fail("fileContent"),
    writeFiles: async () => undefined,
    writeLines: async () => undefined,
    ignore: async () => undefined,
    commit: async () => "c".repeat(40),
    commitState: async () => ({ inProgress: null, hasCommit: true, detached: false, preparedMessage: null, lastMessage: "Last subject\n\nLast body" }),
    pushedBranches: async () => [],
    refName: async () => ({ valid: true, exists: false }),
    lostCommits: async () => ({ count: 0, subjects: [] }),
    createBranch: async () => undefined,
    checkoutBranch: async () => undefined,
    checkoutRemoteBranch: async () => undefined,
    renameBranch: async () => undefined,
    deleteBranch: async () => undefined,
    createTag: async () => undefined,
    deleteTag: async () => undefined,
    stash: async () => undefined,
    stashAction: async () => undefined,
    integration: fail("integration"),
    integrate: async () => ({ state: "done", conflicted: 0 }),
    operation: async () => noOperation,
    continueOperation: async () => ({ state: "done", conflicted: 0 }),
    abortOperation: async () => undefined,
    markResolved: async () => undefined,
    openInEditor: async () => undefined,
    ...overrides,
  };
}
