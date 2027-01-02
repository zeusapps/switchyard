/** The shapes the backend sends for repositories. They follow src/ZeusApps.Git.Server/Repositories/RepositoryEndpoints.cs. */

export type TabState = "ready" | "missing" | "error" | "removed";

export type NameScope = "tab" | "project";

export interface RepositoryTab {
  id: string;
  path: string;
  name: string;
  parentName: string;
  state: TabState;
  message: string | null;
  refreshError: string | null;
  /** The key of the group of worktrees that the tab stands in, or null for a plain tab. The list arrives grouped, with Main first. */
  group: string | null;
  /** The project name of the group, or null for a plain tab. */
  groupName: string | null;
  /** The name of the tab inside its group; the folder name for a plain tab. */
  shortName: string;
  /** The main worktree of its repository. */
  isMain: boolean;
  /** The number of files with uncommitted changes, or null while it is not known. */
  changedFiles: number | null;
  /** Set for a removed worktree whose folder still has files. */
  filesLeft: boolean;
  /** Set for a removed worktree whose main worktree can be opened. */
  canOpenMain: boolean;
  /** The remembered color of the tab's repository, the number of a lane color of the theme (0 to 7), in a group or not; else null. */
  groupColor: number | null;
  /** The main worktree of the tab's repository (the folder of a bare repository itself), or null while the repository is not known. */
  mainPath: string | null;
  /** Whether the user gave the `shortName`. */
  renamed: boolean;
}

export interface TabList {
  activeId: string | null;
  tabs: RepositoryTab[];
}

export type OpenOutcome = "opened" | "alreadyOpen" | "cancelled" | "refused";

export interface OpenResponse {
  outcome: OpenOutcome;
  id: string | null;
  refusal: "folderMissing" | "notARepository" | "bareOrGitFolder" | "gitFailed" | null;
  message: string | null;
}

/** A refusal that the backend keeps until the interface has shown it (a folder from the command line or a second launch). */
export interface OpenFailure {
  path: string;
  message: string;
}

export interface RepositoryChange {
  id: string;
  version: number;
  parts: string[];
  summary?: { historyChanged: boolean; changedFiles: number | null; ownWrite?: boolean };
}

export interface Label {
  kind: "local" | "remote" | "tag";
  name: string;
  isHead: boolean;
  /** The upstream branch at the same commit; that remote label is left out. */
  upstream: string | null;
  /** A local label: the upstream's name when it is a branch of another name than this one. A push goes there. */
  otherUpstream?: string | null;
}

export interface GraphRow {
  kind: "commit" | "stash";
  hash: string;
  authorName: string;
  /** Empty for a stash row. */
  authorEmail: string;
  authorTime: string;
  subject: string;
  bodyPreview: string;
  stashName: string | null;
  isDetachedHead: boolean;
  labels: Label[];
}

/**
 * A line from a column of this row to a column of the next row, packed into one number: from column in bits 0 to 12, to column in
 * bits 13 to 25, color in bits 26 to 28 and the dashed flag in bit 29. `graph-geometry.ts` reads and writes it.
 */
export type GraphLine = number;

export interface GraphLayout {
  column: number;
  color: number;
  missingParent: boolean;
  lines: GraphLine[];
}

export interface Head {
  hash: string | null;
  branch: string | null;
}

export interface GraphPage {
  version: number;
  rowCount: number;
  columnCount: number;
  headRow: number | null;
  /** The lane of the HEAD row in the usual layout. */
  headColumn: number | null;
  head: Head;
  start: number;
  rows: GraphRow[];
  layout: GraphLayout[];
  /** The lines of the row above the page, for the page's first row. Null for a page that starts at row 0. */
  linesAbove: GraphLine[] | null;
}

export interface Signature {
  name: string;
  email: string;
  time: string;
}

export interface CommitSummary {
  kind: "commit" | "stash";
  hash: string;
  parents: string[];
  author: Signature;
  committer: Signature;
  message: string;
  stashName: string | null;
}

export interface WorkingTreeStatus {
  modified: number;
  added: number;
  deleted: number;
  hasChanges: boolean;
  /** The files with unresolved conflicts; they are also counted in `modified`. */
  conflicted?: number;
}

export interface LocalBranch {
  name: string;
  targetHash: string;
  isHead: boolean;
  upstream: string | null;
  ahead: number;
  behind: number;
  upstreamGone: boolean;
  /** The upstream's name (`origin/develop`) when it is a branch of another name than this one; a push goes there. */
  otherUpstream?: string | null;
  /** The remote of that upstream (`origin`), as git names it. */
  otherUpstreamRemote?: string | null;
}

export interface RemoteBranch {
  name: string;
  fullName: string;
  targetHash: string;
}

export interface Remote {
  name: string;
  branches: RemoteBranch[];
}

export interface Stash {
  name: string;
  hash: string;
  baseHash: string | null;
  time: string;
  message: string;
}

export interface Worktree {
  path: string;
  name: string;
  head: string | null;
  branch: string | null;
  missing: boolean;
  isCurrent: boolean;
  tabId: string | null;
  /** Why a linked worktree looks finished, or null (absent in the fakes of tests that do not care). */
  finished?: FinishedReason | null;
}

export type FinishedReason = "merged" | "upstreamGone" | "folderGone";

/** At most the first names of a list, and how many there are. Paths are relative to the worktree; an ignored folder ends in a slash. */
export interface NamedList {
  count: number;
  names: string[];
}

/** What removing a worktree would lose and keep, or why it cannot be removed. `token` goes back with the confirmation. */
export interface RemovalQuestion {
  token: string;
  path: string;
  branch: string | null;
  folderGone: boolean;
  /** False when only ignored folders would go. */
  losesWork: boolean;
  refusal: { message: string } | null;
  /** For a folder that is gone: what was staged there could not be read. */
  indexUnread: boolean;
  changes: NamedList;
  ignoredFiles: NamedList;
  ignoredFolders: NamedList;
  commits: { count: number; items: { hash: string; subject: string }[] };
  operation: string | null;
  links: NamedList;
  branchChoice: { name: string; canDelete: boolean; why: string | null } | null;
}

export interface RemovalItem {
  path: string;
  token: string;
  deleteBranch: boolean;
}

export interface RemovalResult {
  path: string;
  outcome: "removed" | "changed" | "inUse" | "refused" | "filesLeft" | "failed";
  message: string | null;
  files: string[];
  programs: { name: string; processId: number }[];
  /** For `changed`: what would be lost now. */
  question: RemovalQuestion | null;
  /** For `filesLeft`: the folder with the files, and the ID for Try again. */
  left: { id: string; folder: string } | null;
  branchDeleted: boolean;
  branchMessage: string | null;
}

export interface FinishedWorktree {
  path: string;
  branch: string | null;
  reason: FinishedReason;
  question: RemovalQuestion;
}

/** The number of changed files of each worktree; `path` is the sidebar's worktree path, and null means that it is unknown. */
export interface WorktreeChanges {
  worktrees: { path: string; changedFiles: number | null }[];
}

/** A live agent session, as Bell Tower lists it. `client` is `claude`, `codex` or `other`; `reason` is null when it gives none. */
export interface AgentSession {
  name: string;
  client: string;
  activity: string;
  reason: string | null;
}

/** The worktrees of the open projects that have at least one live session. */
export interface AgentSessions {
  worktrees: { path: string; sessions: AgentSession[] }[];
}

/** A ref that git cannot read. It is left out of the history and the sidebar. `canRepair` is true only for the pointer of a remote's default branch. */
export interface BrokenReference {
  /** The full name: `refs/remotes/origin/HEAD`. */
  name: string;
  kind: "local" | "remote" | "remoteHead" | "tag";
  remote: string | null;
  canRepair: boolean;
}

export interface References {
  version: number;
  head: Head;
  local: LocalBranch[];
  remotes: Remote[];
  tags: { name: string; targetHash: string }[];
  stashes: Stash[];
  worktrees: Worktree[];
  brokenReferences: BrokenReference[];
}

export interface SearchResult {
  version: number;
  count: number;
  rows: number[];
}

/** What is collapsed in the sidebar of a repository. Keys are made by the sidebar. */
export interface SidebarState {
  collapsedSections: string[];
  collapsedFolders: string[];
}

export type ChangeStatus = "added" | "modified" | "deleted" | "renamed" | "copied" | "typeChanged";

/** The status of a file that is open: a change status, or `unchanged` for a file that is read in All files without a change. */
export type FileStatus = ChangeStatus | "unchanged";

export type FolderEntryType = "file" | "folder" | "symbolicLink" | "submodule";

/** One entry of a folder of the version under review. `path` is from the top folder. */
export interface FolderEntry {
  name: string;
  path: string;
  type: FolderEntryType;
}

/** One open change of the OpenSpec folder. `path` is below the folder. A `total` of 0 means planning. */
export interface OpenSpecChange {
  name: string;
  path: string;
  done: number;
  total: number;
  nextHeading: string | null;
  stage: string | null;
  waiting: string | null;
  edited: string | null;
}

/** The OpenSpec folder of a checkout. `path` is from the top of the checkout; the changes come last edited first. */
export interface OpenSpecFolder {
  path: string;
  linked: boolean;
  changes: OpenSpecChange[];
  worktreeChange: string | null;
  specs: number;
  archived: number;
}

/** `setting` is the repository's stored place; `folder` is null when the checkout has no OpenSpec folder. */
export interface OpenSpec {
  setting: string | null;
  folder: OpenSpecFolder | null;
}

/** One entry of a folder of the OpenSpec folder. `path` is below that folder; a link has its target. */
export interface OpenSpecEntry {
  name: string;
  path: string;
  type: "file" | "folder" | "symbolicLink";
  target: string | null;
}

/** Where New worktree was chosen: the default branch, a commit (`value` is its hash), a local branch or a remote branch. */
export interface WorktreeStart {
  kind: "default" | "commit" | "branch" | "remoteBranch";
  value?: string;
}

export interface OfferedLink {
  id: string;
  /** Relative to the worktree, with forward slashes. */
  path: string;
  target: string;
  kind: "junction" | "folder" | "file";
  missing: boolean;
  ignored: boolean;
  /** It was chosen the last time. */
  selected: boolean;
}

/** What the New worktree window reads when it opens. */
export interface NewWorktree {
  start: {
    /** `origin/main`, a branch name, or `commit`. */
    label: string;
    commit: string | null;
    subject: string | null;
    /** The remote to fetch first, or null when a fetch cannot change the start. */
    fetchRemote: string | null;
  };
  name: string;
}

/** What a name would do. `source` is the remote branch of `track`, `holder` the worktree of `held`. */
export interface WorktreeName {
  action: "none" | "new" | "local" | "track" | "held";
  commit: string | null;
  source: string | null;
  /** `missing`: the folder of the worktree is gone, and git still lists it. */
  holder: { path: string; name: string; tabId: string | null; missing: boolean } | null;
  problem: string | null;
  folder: string | null;
  folderProblem: string | null;
}

export interface CreateWorktree {
  kind: WorktreeStart["kind"];
  value?: string;
  name: string;
  /** Null for the usual folder. */
  folder: string | null;
  action: WorktreeName["action"];
  commit: string;
  links: string[];
}

export interface CreatedWorktree {
  outcome: "created" | "changed" | "failed";
  path: string;
  message: string | null;
  tabId: string | null;
  linksNotMade: { path: string; why: string }[];
  left: string[];
}

/** A link of the working folder. `folder` says that its target is a folder. */
export interface WorkingLink {
  path: string;
  target: string;
  missing: boolean;
  folder: boolean;
}

/** One changed file of a list. The counts are null for a binary or conflicted file. */
export interface ChangedFile {
  status: ChangeStatus;
  path: string;
  oldPath: string | null;
  oldMode: string;
  newMode: string;
  oldBlob: string;
  newBlob: string;
  added: number | null;
  removed: number | null;
  isBinary: boolean;
  untracked: boolean;
  conflicted: boolean;
}

export interface ChangeList {
  files: ChangedFile[];
  added: number;
  removed: number;
  commonAncestor: string | null;
  sinceSplitApplied: boolean;
}

/**
 * What is compared. Hashes are always full. The working tree is two targets, `unstaged` and `staged`, and `compareWorking` is a
 * commit against the files on the disk.
 */
export type ChangeTarget =
  | { kind: "commit" | "stash"; hash: string }
  | { kind: "unstaged" | "staged" }
  | { kind: "compare"; base: string; other: string; sinceSplit: boolean }
  | { kind: "compareWorking"; base: string; sinceSplit: boolean };

export type FileDiffKind =
  | "text"
  | "binary"
  | "modeOnly"
  | "symbolicLink"
  | "submodule"
  | "lineEndingsOnly"
  | "emptyAdded"
  | "emptyDeleted"
  | "whitespaceOnly"
  | "tooLarge"
  | "statusOnly"
  | "unchanged";

/** A bounded, signature-verified raster image side. `data` is base64 as serialized by the backend. */
export interface RasterPreview {
  mediaType: string;
  data: string;
}

/** One file's diff. `kinds` has one character per line (space, `-` or `+`), and `lines` the texts. */
export interface FileDiff {
  kind: FileDiffKind;
  status: FileStatus;
  path: string;
  oldPath: string | null;
  oldMode: string;
  newMode: string;
  kinds: string;
  lines: string[];
  oldNoFinalNewline: boolean;
  newNoFinalNewline: boolean;
  oldSize: number | null;
  newSize: number | null;
  oldImage: RasterPreview | null;
  newImage: RasterPreview | null;
  /** Guard for chosen lines: send it back with them. Null unless the diff is of the working tree or the index. */
  hash?: string | null;
  oldTarget: string | null;
  newTarget: string | null;
  oldEndings: string | null;
  newEndings: string | null;
  conflicted: boolean;
  untracked: boolean;
}

/** The file whose diff is read, as the file list names it. */
export interface DiffFile {
  path: string;
  oldPath: string | null;
  /** Available from the changed-file entry before the diff request finishes. */
  status?: FileStatus;
  /** The file has no change in the version: it is read, not compared. */
  unchanged?: boolean;
  /** The link of the working folder that the file is read through: its own path for a link to a file, else the folder it is behind. */
  link?: string;
  /** The file is read from the disk, at this path below the OpenSpec folder. `path` is from the top of the checkout. */
  openSpec?: string;
  untracked?: boolean;
  conflicted?: boolean;
}

/** What the commit box needs to know about the repository (design decision 5). */
export interface CommitState {
  /** `merge`, `rebase`, `cherry-pick` or `revert` while one is unfinished. */
  inProgress: string | null;
  hasCommit: boolean;
  detached: boolean;
  /** The message git prepared (`MERGE_MSG` or `SQUASH_MSG`), as text. */
  preparedMessage: string | null;
  lastMessage: string | null;
}

export type FileWriteAction = "stage" | "unstage" | "discard";

/** An untracked file, by its path in the change list, and what of it to ignore. The backend builds the line. */
export interface IgnoreEntry {
  path: string;
  kind: "file" | "folder" | "ending";
}

/** Chosen lines of one file: the indexes into the diff's `kinds`, with the hash the diff came with. */
export interface LineWrite {
  path: string;
  oldPath: string | null;
  hash: string;
  lines: number[];
}

/** One AI client as the backend found it. `message` is the words to show when it cannot be used; it never holds account details. */
export interface DraftClientStatus {
  id: string;
  name: string;
  installed: boolean;
  signedIn: boolean;
  version: string | null;
  message: string | null;
}

/** The clients of drafts: the user's choice (null while unchosen), the one a draft would use, and what was found. */
export interface DraftClients {
  chosen: string | null;
  selected: string | null;
  clients: DraftClientStatus[];
}

/** The live events of a draft. `id` is the tab, as in the other notices. */
export interface DraftReady {
  id: string;
  draftId: string;
  summary: string;
  description: string;
}

export interface DraftFailed {
  id: string;
  draftId: string;
  message: string;
}

export interface DraftCancelled {
  id: string;
  draftId: string;
}

/** The answer for a branch or tag name typed in a prompt. `reason` says why it cannot be used, or that it exists. */
export interface RefNameCheck {
  valid: boolean;
  exists: boolean;
  reason?: string | null;
}

/** The commits that deleting a branch would leave on no branch or tag: how many, and the newest subjects. */
export interface LostCommits {
  count: number;
  subjects: string[];
}

/** The network work of step 8. */
export type SyncKind = "fetch" | "updateAll" | "pull" | "pullMerge" | "pullRebase" | "push" | "forcePush" | "pushTag" | "deleteRemoteBranch" | "prepareForcePush";

/** What to start. The fields that a kind needs follow src/ZeusApps.Git.Server/Repositories/SyncEndpoints.cs. */
export interface SyncStart {
  kind: SyncKind;
  remote?: string;
  tag?: string;
  /** For `pull`, `push`, `prepareForcePush` and `forcePush`: a local branch other than the checked-out one, with its `hash` and `upstream`. */
  branch?: string;
  hash?: string;
  lease?: string;
  /** For `push`, `prepareForcePush` and `forcePush`: the branch of the local branch's own name on the upstream's remote, which then becomes its upstream. */
  newBranch?: boolean;
  /** For `push`: the upstream that the interface showed (`origin/develop`), or an empty string for none. The backend refuses when it is another now. */
  upstream?: string;
  /** For `forcePush`: the remote branch that the question named (`origin/feature/x`). The backend refuses when the push would go to another one now. */
  target?: string;
}

/** What the backend says about the network work of a repository. */
export interface SyncState {
  running: boolean;
  operationId?: string | null;
  kind?: SyncKind | null;
}

/** The phase and percentage of a running operation. `id` is the tab, as in the other notices. */
export interface SyncProgress {
  id: string;
  operationId: string;
  kind: SyncKind;
  phase: string;
  percent: number | null;
}

export type SyncOutcome = "done" | "upToDate" | "diverged" | "rejected" | "conflicts" | "failed" | "cancelled";

/** A branch that is behind and that Update all branches did not move. `worktree` is the folder that holds it, for `otherWorktree`. */
export interface LeftOutBranch {
  branch: string;
  reason: "diverged" | "otherWorktree" | "otherUpstream" | "inProgress" | "failed";
  message: string;
  worktree: string | null;
}

/** Exactly one of these ends each operation. `remoteBranch` and `remoteHash` belong to a rejected push. */
export interface SyncFinished {
  id: string;
  operationId: string;
  kind: SyncKind;
  outcome: SyncOutcome;
  message: string | null;
  remoteBranch: string | null;
  remoteHash: string | null;
  /** For `prepareForcePush`: how many commits the remote branch would lose and the newest subjects. Null for other kinds. */
  lostCount?: number | null;
  lostSubjects?: string[] | null;
  /** For the outcome `conflicts` of Pull and merge or Pull and rebase: the number of conflicted files. */
  conflicted?: number | null;
  /** The local branch that the request named, or null for the checked-out one. */
  branch?: string | null;
  /** For `updateAll`, when its fetch went through: the branches that moved, and the ones that are behind and did not. */
  updated?: string[] | null;
  leftOut?: LeftOutBranch[] | null;
}

/** What the drop menu and the integration entries of the branch menus may offer (step 10, decision 2). */
export type IntegrationAction = "fastForward" | "merge" | "rebase";

/** The worktree that holds a branch elsewhere. `tabId` is null while no tab shows it. */
export interface WorktreeHolder {
  path: string;
  name: string;
  tabId: string | null;
}

/**
 * One action of the menu. `branch` is the local branch that changes and is checked out first when `checkedOutHere` is false.
 * `worktree` is set when another worktree holds that branch: the action does not run.
 */
export interface IntegrationChoice {
  available: boolean;
  branch: string | null;
  checkedOutHere: boolean;
  worktree: WorktreeHolder | null;
}

export interface IntegrationOptions {
  source: string;
  sourceHash: string;
  sourceIsRemote: boolean;
  target: string;
  targetHash: string;
  targetIsRemote: boolean;
  /** The source is already part of the target: nothing is offered. */
  contained: boolean;
  canFastForward: boolean;
  /** For rebase, how many commits it rewrites that a remote-tracking branch already holds (for the rebase question). */
  pushedCommits: number;
  /** Some of those are on the branch that a push of the source goes to: it will need a force push. */
  forcePush: boolean;
  /** For rebase, how many of the source's own commits git keeps as they are. */
  keptCommits: number;
  /** The commits that only the source has, and that only the target has. */
  sourceCommits: number;
  targetCommits: number;
  /** For rebase, how many of the source's own commits are merge commits, which a rebase leaves out. */
  sourceMerges: number;
  fastForward: IntegrationChoice;
  merge: IntegrationChoice;
  rebase: IntegrationChoice;
}

/** What to run: the two refs and the hashes that the interface showed. */
export interface IntegrateRequest {
  action: IntegrationAction;
  source: string;
  sourceHash: string;
  target: string;
  targetHash: string;
}

export interface IntegrationResult {
  state: "done" | "conflicts";
  conflicted: number;
}

/** A merge or rebase in progress, whoever started it. `kind` is null when none is. */
export interface OperationInfo {
  kind: "merge" | "rebase" | null;
  source: string | null;
  target: string | null;
  hash: string | null;
  /** For a rebase: the commit being replayed and how many there are. */
  step: number | null;
  total: number | null;
  conflicted: number;
}
