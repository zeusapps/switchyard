import { Injectable } from "@angular/core";
import { errorBody, errorMessage, readJson, requestJson, send } from "./http";
import {
  NameScope,
  ChangeList,
  ChangeTarget,
  CommitState,
  CommitSummary,
  DiffFile,
  FileDiff,
  FileWriteAction, IgnoreEntry,
  CreateWorktree,
  CreatedWorktree,
  NewWorktree,
  OfferedLink,
  WorkingLink,
  WorktreeName,
  WorktreeStart,
  FolderEntry,
  OpenSpec,
  OpenSpecEntry,
  GraphPage,
  IntegrateRequest,
  IntegrationOptions,
  IntegrationResult,
  LineWrite,
  LostCommits,
  OpenResponse,
  OperationInfo,
  RefNameCheck,
  References,
  FinishedWorktree,
  RemovalItem,
  RemovalQuestion,
  RemovalResult,
  SearchResult,
  SidebarState,
  TabList,
  WorkingTreeStatus,
  WorktreeChanges,
  AgentSessions,
} from "./repository-types";

/** The history changed since the page was asked for. The version and row count are the current ones. */
export class StaleSnapshotError extends Error {
  constructor(
    readonly currentVersion: number,
    readonly rowCount: number,
  ) {
    super("The history changed.");
  }
}

/** The backend answered that the folder dialog is not there (a run without a window). */
export class DialogUnavailableError extends Error {
  constructor() {
    super("The folder dialog is not available.");
  }
}

/** Git or the backend refused to read changes. The message is git's own text when the backend sent one. `status` is that of the answer. */
export class ChangeReadError extends Error {
  constructor(message: string, readonly status = 0) {
    super(message);
  }
}

/** The app or git refused a write (409), or the request was not valid (400). The message is git's own text or the app's sentence. */
export class WriteError extends Error {}

/** Marking a file as resolved was refused because it still has lines of conflict markers. The caller may ask and send the request again with `force`. */
export class ConflictMarkersError extends Error {
  /** True when the markers remain; false when the file could not be read. Either way the caller may send the request again with `force`. */
  constructor(message: string, readonly markers = true) {
    super(message);
  }
}

/** The tab is missing or in error, so it has no data to read. */
export class TabNotReadyError extends Error {
  constructor(message: string) {
    super(message);
  }
}

const JSON_HEADERS = { "Content-Type": "application/json" };

/**
 * A browser refuses a `keepalive` request when the bodies of all the running ones are above 64 KiB together. Two sidebar saves can
 * run at once, so a body above this size is sent without it.
 */
const KEEPALIVE_BYTES = 30 * 1024;

/** The HTTP requests for repositories. Only the store's features use it. */
@Injectable({ providedIn: "root" })
export class RepositoryService {
  tabs(): Promise<TabList> {
    return this.get<TabList>("/api/repositories");
  }

  openPath(path: string): Promise<OpenResponse> {
    return this.send<OpenResponse>("/api/repositories", "POST", { path });
  }

  async openDialog(): Promise<OpenResponse> {
    const response = await send("/api/repositories/dialog", { method: "POST" });
    if (response.status === 501) throw new DialogUnavailableError();
    return readJson<OpenResponse>(response, "/api/repositories/dialog", "POST");
  }

  activate(id: string): Promise<TabList> {
    return this.send<TabList>(`/api/repositories/${enc(id)}/activate`, "POST");
  }

  close(id: string): Promise<TabList> {
    return this.send<TabList>(`/api/repositories/${enc(id)}`, "DELETE");
  }

  /** For a removed worktree's tab: opens the main worktree and closes this tab. A refusal keeps the tab. */
  openMain(id: string): Promise<OpenResponse> {
    return this.send<OpenResponse>(`/api/repositories/${enc(id)}/open-main`, "POST");
  }

  /** Closes several tabs as one change. Only tabs: worktrees and files stay. */
  closeTabs(ids: string[]): Promise<TabList> {
    return this.send<TabList>("/api/repositories/close", "POST", { ids });
  }

  /** Another color (0 to 7) for the tab's repository, or null to forget it, which is refused for a group. */
  setGroupColor(id: string, color: number | null): Promise<TabList> {
    return this.send<TabList>(`/api/repositories/${enc(id)}/group-color`, "PUT", { color });
  }

  /** A given name for the tab's worktree or project; an empty one brings the ordinary name back. */
  setName(id: string, scope: NameScope, name: string): Promise<TabList> {
    return this.send<TabList>(`/api/repositories/${enc(id)}/name`, "PUT", { scope, name });
  }

  /** How many worktrees of the tab's repository have no tab and can have one. */
  async unopenedWorktrees(id: string): Promise<number> {
    return (await this.get<{ count: number }>(`/api/repositories/${enc(id)}/worktrees/unopened`)).count;
  }

  /** Opens a tab for each of those worktrees. The active tab stays. */
  openWorktrees(id: string): Promise<TabList> {
    return this.send<TabList>(`/api/repositories/${enc(id)}/worktrees/open`, "POST");
  }

  reorder(ids: string[]): Promise<TabList> {
    return this.send<TabList>("/api/repositories/order", "PUT", { ids });
  }

  async graphPage(id: string, start: number, count: number, version?: number, signal?: AbortSignal): Promise<GraphPage> {
    const query = new URLSearchParams({ start: String(start), count: String(count) });
    if (version !== undefined) query.set("version", String(version));
    const path = `/api/repositories/${enc(id)}/graph?${query}`;
    return this.versioned<GraphPage>(path, signal);
  }

  /** The row of a hash in the snapshot, or null when it is not in the graph. With a version, a newer snapshot is a StaleSnapshotError. */
  async lookup(id: string, hash: string, version?: number): Promise<number | null> {
    const query = new URLSearchParams({ hash });
    if (version !== undefined) query.set("version", String(version));
    const result = await this.versioned<{ version: number; row: number | null }>(`/api/repositories/${enc(id)}/graph/lookup?${query}`);
    return result.row;
  }

  summary(id: string, hash: string): Promise<CommitSummary> {
    return this.get<CommitSummary>(`/api/repositories/${enc(id)}/commits/${enc(hash)}`);
  }

  status(id: string): Promise<WorkingTreeStatus> {
    return this.get<WorkingTreeStatus>(`/api/repositories/${enc(id)}/status`);
  }

  references(id: string): Promise<References> {
    return this.get<References>(`/api/repositories/${enc(id)}/references`);
  }

  /** The live agent sessions of the worktrees of the open projects. */
  agentSessions(): Promise<AgentSessions> {
    return this.get<AgentSessions>("/api/agents/sessions");
  }

  worktreeChanges(id: string): Promise<WorktreeChanges> {
    return this.get<WorktreeChanges>(`/api/repositories/${enc(id)}/worktrees/changes`);
  }

  /** What removing the worktree in this folder would lose. `id` is any tab of the repository. */
  removalQuestion(id: string, path: string): Promise<RemovalQuestion> {
    return this.get<RemovalQuestion>(`/api/repositories/${enc(id)}/worktrees/removal?${new URLSearchParams({ path })}`);
  }

  /** The linked worktrees that look finished, each with its question. */
  async finishedWorktrees(id: string): Promise<FinishedWorktree[]> {
    return (await this.get<{ worktrees: FinishedWorktree[] }>(`/api/repositories/${enc(id)}/worktrees/finished`)).worktrees;
  }

  /** Removes the worktrees one after the other. Every outcome is a result; only an unreachable repository or a lost connection throws. */
  async removeWorktrees(id: string, items: RemovalItem[]): Promise<RemovalResult[]> {
    return (await this.send<{ results: RemovalResult[] }>(`/api/repositories/${enc(id)}/worktrees/remove`, "POST", { items })).results;
  }

  /** Try again for the files that a removal left. */
  deleteLeftover(leftover: string): Promise<RemovalResult> {
    return this.send<RemovalResult>(`/api/worktree-leftovers/${enc(leftover)}/delete`, "POST");
  }

  /** What the New worktree window shows. `id` is any tab of the repository. */
  newWorktree(id: string, start: WorktreeStart): Promise<NewWorktree> {
    return this.get<NewWorktree>(`/api/repositories/${enc(id)}/worktrees/new?${startQuery(start)}`);
  }

  /** The links that New worktree offers, read apart from its start because they take longer. */
  newWorktreeLinks(id: string): Promise<OfferedLink[]> {
    return this.get<OfferedLink[]>(`/api/repositories/${enc(id)}/worktrees/new/links`);
  }

  /** What a name would do, and whether the folder can take the worktree. Without `folder`, the usual one. */
  worktreeName(id: string, start: WorktreeStart, name: string, folder: string | null, signal?: AbortSignal): Promise<WorktreeName> {
    const query = startQuery(start);
    query.set("name", name);
    if (folder) query.set("folder", folder);
    return this.get<WorktreeName>(`/api/repositories/${enc(id)}/worktrees/new/name?${query}`, signal);
  }

  /** Every outcome is a result; only an unreachable repository or a lost connection throws. */
  createWorktree(id: string, request: CreateWorktree): Promise<CreatedWorktree> {
    return this.send<CreatedWorktree>(`/api/repositories/${enc(id)}/worktrees`, "POST", request);
  }

  /** The links of the tab's working folder. */
  links(id: string, signal?: AbortSignal): Promise<WorkingLink[]> {
    return this.get<WorkingLink[]>(`/api/repositories/${enc(id)}/links`, signal);
  }

  /** Shows the target folder of the link at `path` in the system's file manager. The backend reads the target itself. */
  async openLinkTarget(id: string, path: string): Promise<void> {
    await this.write(`/api/repositories/${enc(id)}/links/open`, { path });
  }

  /** Repairs a broken `refs/remotes/<remote>/HEAD`. A refusal or a failure of git throws a WriteError with the message. */
  async repairReference(id: string, name: string): Promise<void> {
    await this.write(`/api/repositories/${enc(id)}/references/repair`, { name });
  }

  search(id: string, text: string, signal?: AbortSignal): Promise<SearchResult> {
    return this.get<SearchResult>(`/api/repositories/${enc(id)}/search?q=${enc(text)}`, signal);
  }

  sidebarState(id: string): Promise<SidebarState> {
    return this.get<SidebarState>(`/api/repositories/${enc(id)}/sidebar-state`);
  }

  saveSidebarState(id: string, state: SidebarState): Promise<SidebarState> {
    // keepalive lets a save finish when the page reloads or the window closes. A very large state is saved without that promise.
    const keepalive = new TextEncoder().encode(JSON.stringify(state)).length <= KEEPALIVE_BYTES;
    return this.send<SidebarState>(`/api/repositories/${enc(id)}/sidebar-state`, "PUT", state, keepalive);
  }

  /** The files that a target changed. */
  changes(id: string, target: ChangeTarget, signal?: AbortSignal): Promise<ChangeList> {
    return this.readChanges<ChangeList>(`/api/repositories/${enc(id)}/changes?${targetQuery(target)}`, signal);
  }

  /** One file's diff, with the whole file as context. `force` reads a file above the size limit. */
  fileDiff(
    id: string,
    target: ChangeTarget,
    file: DiffFile,
    options: { ignoreWhitespace: boolean; force: boolean },
    signal?: AbortSignal,
  ): Promise<FileDiff> {
    const query = targetQuery(target);
    query.set("path", file.path);
    if (file.oldPath !== null) query.set("oldPath", file.oldPath);
    if (options.ignoreWhitespace) query.set("ignoreWhitespace", "true");
    if (options.force) query.set("force", "true");
    return this.readChanges<FileDiff>(`/api/repositories/${enc(id)}/changes/diff?${query}`, signal);
  }

  /** The entries of one folder of the version that a target shows, one level. The root is the empty path. */
  folder(id: string, target: ChangeTarget, folder: string, signal?: AbortSignal): Promise<FolderEntry[]> {
    const query = targetQuery(target);
    if (folder) query.set("folder", folder);
    return this.readChanges<FolderEntry[]>(`/api/repositories/${enc(id)}/files?${query}`, signal);
  }

  /** A file of that version without a diff: every line unchanged. `force` reads a file above the size limit. */
  fileContent(id: string, target: ChangeTarget, file: DiffFile, options: { force: boolean }, signal?: AbortSignal): Promise<FileDiff> {
    const query = targetQuery(target);
    query.set("path", file.path);
    if (options.force) query.set("force", "true");
    return this.readChanges<FileDiff>(`/api/repositories/${enc(id)}/files/content?${query}`, signal);
  }

  /** The entries of one folder behind a link of the working folder. `folder` is below the link; the link's own folder is empty. */
  linkFolder(id: string, link: string, folder: string, signal?: AbortSignal): Promise<FolderEntry[]> {
    const query = new URLSearchParams({ link });
    if (folder) query.set("folder", folder);
    return this.readChanges<FolderEntry[]>(`/api/repositories/${enc(id)}/links/files?${query}`, signal);
  }

  /** A file behind a link, read like an unchanged file. `path` is below the link, and empty for a link to a file. */
  linkContent(id: string, link: string, path: string, options: { force: boolean }, signal?: AbortSignal): Promise<FileDiff> {
    const query = new URLSearchParams({ link });
    if (path) query.set("path", path);
    if (options.force) query.set("force", "true");
    return this.readChanges<FileDiff>(`/api/repositories/${enc(id)}/links/files/content?${query}`, signal);
  }

  /** The OpenSpec folder of the tab's checkout: its changes and counts, or that there is none. */
  openSpec(id: string): Promise<OpenSpec> {
    return this.readChanges<OpenSpec>(`/api/repositories/${enc(id)}/openspec`);
  }

  /**
   * Sets the place of the OpenSpec folder for the tab's repository; an empty text clears it. A refusal throws with the reason. The
   * setting is kept with the app's preferences and nothing is written into the repository.
   */
  async setOpenSpecPlace(id: string, place: string): Promise<void> {
    await this.send<unknown>(`/api/repositories/${enc(id)}/openspec/place`, "PUT", { place });
  }

  /** The entries of one folder below the OpenSpec folder, one level, as it is on the disk. */
  openSpecFolder(id: string, folder: string): Promise<OpenSpecEntry[]> {
    return this.readChanges<OpenSpecEntry[]>(`/api/repositories/${enc(id)}/openspec/files?${new URLSearchParams({ folder })}`);
  }

  /** A file below the OpenSpec folder, read like an unchanged file. */
  openSpecContent(id: string, path: string, options: { force: boolean }, signal?: AbortSignal): Promise<FileDiff> {
    const query = new URLSearchParams({ path });
    if (options.force) query.set("force", "true");
    return this.readChanges<FileDiff>(`/api/repositories/${enc(id)}/openspec/files/content?${query}`, signal);
  }

  /** Stage, unstage or discard whole files. A renamed file names both paths. */
  async writeFiles(id: string, action: FileWriteAction, paths: string[]): Promise<void> {
    await this.write(`/api/repositories/${enc(id)}/${action}`, { paths });
  }

  /** Adds a line for each entry to `.gitignore` at the top of the checkout. A refusal throws with the reason. */
  async ignore(id: string, entries: IgnoreEntry[]): Promise<void> {
    await this.write(`/api/repositories/${enc(id)}/ignore`, { entries });
  }

  /** Stage, unstage or discard chosen lines of one file, with the hash of the diff they were chosen in. */
  async writeLines(id: string, action: FileWriteAction, lines: LineWrite): Promise<void> {
    await this.write(`/api/repositories/${enc(id)}/${action}`, lines);
  }

  /** Commits the index, or amends the last commit. Answers with the new commit's hash. */
  async commit(id: string, message: string, amend: boolean): Promise<string> {
    const answer = await this.write(`/api/repositories/${enc(id)}/commit`, { message, amend });
    return ((await answer?.json()) as { hash: string }).hash;
  }

  commitState(id: string): Promise<CommitState> {
    return this.readChanges<CommitState>(`/api/repositories/${enc(id)}/commit/state`);
  }

  /** The remote-tracking branches that contain HEAD. */
  async pushedBranches(id: string): Promise<string[]> {
    return (await this.readChanges<{ branches: string[] }>(`/api/repositories/${enc(id)}/commit/pushed`)).branches;
  }

  /** Whether git accepts a name for a new branch or tag, and whether one exists. */
  refName(id: string, kind: "branch" | "tag", name: string, signal?: AbortSignal): Promise<RefNameCheck> {
    return this.readChanges<RefNameCheck>(`/api/repositories/${enc(id)}/ref-name?${new URLSearchParams({ kind, name })}`, signal);
  }

  /** The commits that deleting a branch would leave on no branch or tag. */
  lostCommits(id: string, name: string, hash: string): Promise<LostCommits> {
    return this.readChanges<LostCommits>(`/api/repositories/${enc(id)}/branches/lost?${new URLSearchParams({ name, hash })}`);
  }

  /** The quick writes of branches, tags and stashes. Each carries the hash that the interface showed; a refusal throws a WriteError. */
  async createBranch(id: string, name: string, hash: string, checkout: boolean): Promise<void> {
    await this.write(`/api/repositories/${enc(id)}/branches`, { name, hash, checkout });
  }

  async checkoutBranch(id: string, name: string, hash: string): Promise<void> {
    await this.write(`/api/repositories/${enc(id)}/branches/checkout`, { name, hash });
  }

  /** `name` is the remote branch as `origin/feature`. */
  async checkoutRemoteBranch(id: string, name: string, hash: string): Promise<void> {
    await this.write(`/api/repositories/${enc(id)}/branches/checkout-remote`, { name, hash });
  }

  async renameBranch(id: string, name: string, hash: string, newName: string): Promise<void> {
    await this.write(`/api/repositories/${enc(id)}/branches/rename`, { name, hash, newName });
  }

  async deleteBranch(id: string, name: string, hash: string, force: boolean): Promise<void> {
    await this.write(`/api/repositories/${enc(id)}/branches/delete`, { name, hash, force });
  }

  /** A message makes the tag annotated. */
  async createTag(id: string, name: string, hash: string, message?: string): Promise<void> {
    await this.write(`/api/repositories/${enc(id)}/tags`, message ? { name, hash, message } : { name, hash });
  }

  async deleteTag(id: string, name: string, hash: string): Promise<void> {
    await this.write(`/api/repositories/${enc(id)}/tags/delete`, { name, hash });
  }

  async stash(id: string, message?: string): Promise<void> {
    await this.write(`/api/repositories/${enc(id)}/stashes`, message ? { message } : {});
  }

  async stashAction(id: string, action: "pop" | "apply" | "drop", index: number, hash: string): Promise<void> {
    await this.write(`/api/repositories/${enc(id)}/stashes/${action}`, { index, hash });
  }

  /** What the drop menu may offer for dragging `source` onto `target`. A ref that is gone is a ChangeReadError with the backend's words. */
  integration(id: string, source: string, target: string): Promise<IntegrationOptions> {
    return this.readChanges<IntegrationOptions>(`/api/repositories/${enc(id)}/integration?${new URLSearchParams({ source, target })}`);
  }

  /** Runs a fast-forward, merge or rebase. A stop on conflicts is a result (`state: "conflicts"`), a refusal throws a WriteError. */
  async integrate(id: string, request: IntegrateRequest): Promise<IntegrationResult> {
    const answer = await this.write(`/api/repositories/${enc(id)}/integrate`, request);
    return (await answer!.json()) as IntegrationResult;
  }

  /** The merge or rebase that is in progress, or one with `kind: null`. */
  operation(id: string): Promise<OperationInfo> {
    return this.readChanges<OperationInfo>(`/api/repositories/${enc(id)}/operation`);
  }

  async continueOperation(id: string): Promise<IntegrationResult> {
    const answer = await this.write(`/api/repositories/${enc(id)}/operation/continue`, {});
    return (await answer!.json()) as IntegrationResult;
  }

  async abortOperation(id: string): Promise<void> {
    await this.write(`/api/repositories/${enc(id)}/operation/abort`, {});
  }

  /** Stages a conflicted file. Conflict markers left in it are a ConflictMarkersError, unless `force` is set. */
  async markResolved(id: string, path: string, force: boolean): Promise<void> {
    const route = `/api/repositories/${enc(id)}/operation/resolve`;
    const response = await send(route, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(force ? { path, force } : { path }) });
    if (response.ok) return;
    const body = await errorBody<{ error: string; markers: boolean; mayForce: boolean }>(response);
    // An unreadable file is asked about in the same way: the user may mark it resolved anyway.
    if (body.mayForce) throw new ConflictMarkersError(body.error?.trim() || "The file still contains conflict markers.", body.markers === true);
    throw new WriteError(body.error?.trim() || `POST ${route} returned ${response.status}`);
  }

  /** Opens a conflicted file with the system's default application. A refusal says why (a type that would run, for one). */
  async openInEditor(id: string, path: string): Promise<void> {
    await this.write(`/api/repositories/${enc(id)}/open-in-editor`, { path });
  }

  /** Asks the backend to look at the repository again. The answer says which parts differ, but changes arrive as notices. */
  async check(id: string): Promise<void> {
    await this.send<{ parts: string[] }>(`/api/repositories/${enc(id)}/check`, "POST");
  }

  private get<T>(path: string, signal?: AbortSignal): Promise<T> {
    return requestJson<T>(path, { signal });
  }

  private send<T>(path: string, method: string, body?: unknown, keepalive?: boolean): Promise<T> {
    return requestJson<T>(path, {
      method,
      keepalive,
      headers: body === undefined ? undefined : JSON_HEADERS,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  /** A write: a refusal or a failure of git carries `{error}` with the message. Answers with the response of a success. */
  private async write(path: string, body: unknown): Promise<Response | undefined> {
    const response = await send(path, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(body) });
    if (response.ok) return response;
    throw new WriteError((await errorMessage(response)) ?? `POST ${path} returned ${response.status}`);
  }

  /** A read of changes: a refusal carries `{error}` with git's message, or an empty body from the framework. */
  private async readChanges<T>(path: string, signal?: AbortSignal): Promise<T> {
    const response = await send(path, { signal });
    if (response.ok) return (await response.json()) as T;
    throw new ChangeReadError((await errorMessage(response)) ?? `GET ${path.split("?")[0]} returned ${response.status}`, response.status);
  }

  /** A read of a snapshot: 409 says that the snapshot changed (or that the tab is not ready). */
  private async versioned<T>(path: string, signal?: AbortSignal): Promise<T> {
    const response = await send(path, { signal });
    if (response.status === 409) {
      const body = await errorBody<{ code: string; currentVersion: number; rowCount: number; error: string }>(response);
      if (body.code === "staleSnapshot") throw new StaleSnapshotError(body.currentVersion ?? 0, body.rowCount ?? 0);
      throw new TabNotReadyError(body.error ?? "The repository is not ready.");
    }
    return readJson<T>(response, path);
  }
}

function startQuery(start: WorktreeStart): URLSearchParams {
  const query = new URLSearchParams({ kind: start.kind });
  if (start.value !== undefined) query.set("value", start.value);
  return query;
}

/** The query fields of a target (design decision 10). */
function targetQuery(target: ChangeTarget): URLSearchParams {
  const query = new URLSearchParams({ kind: target.kind });
  if (target.kind === "commit" || target.kind === "stash") query.set("hash", target.hash);
  if (target.kind === "compare") {
    query.set("base", target.base);
    query.set("other", target.other);
    if (target.sinceSplit) query.set("sinceSplit", "true");
  }
  if (target.kind === "compareWorking") {
    query.set("base", target.base);
    if (target.sinceSplit) query.set("sinceSplit", "true");
  }
  return query;
}

function enc(value: string): string {
  return encodeURIComponent(value);
}
