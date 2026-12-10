import { Injectable } from "@angular/core";
import { readJson, requestJson, send } from "./http";
import {
  CommitSummary,
  GraphPage,
  OpenResponse,
  References,
  SearchResult,
  SidebarState,
  TabList,
  WorkingTreeStatus,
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

/** The tab is missing or in error, so it has no data to read. */
export class TabNotReadyError extends Error {
  constructor(message: string) {
    super(message);
  }
}

const JSON_HEADERS = { "Content-Type": "application/json" };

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

  search(id: string, text: string, signal?: AbortSignal): Promise<SearchResult> {
    return this.get<SearchResult>(`/api/repositories/${enc(id)}/search?q=${enc(text)}`, signal);
  }

  sidebarState(id: string): Promise<SidebarState> {
    return this.get<SidebarState>(`/api/repositories/${enc(id)}/sidebar-state`);
  }

  saveSidebarState(id: string, state: SidebarState): Promise<SidebarState> {
    return this.send<SidebarState>(`/api/repositories/${enc(id)}/sidebar-state`, "PUT", state);
  }

  /** Asks the backend to look at the repository again. The answer says which parts differ, but changes arrive as notices. */
  async check(id: string): Promise<void> {
    await this.send<{ parts: string[] }>(`/api/repositories/${enc(id)}/check`, "POST");
  }

  private get<T>(path: string, signal?: AbortSignal): Promise<T> {
    return requestJson<T>(path, { signal });
  }

  private send<T>(path: string, method: string, body?: unknown): Promise<T> {
    return requestJson<T>(path, {
      method,
      headers: body === undefined ? undefined : JSON_HEADERS,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  /** A read of a snapshot: 409 says that the snapshot changed (or that the tab is not ready). */
  private async versioned<T>(path: string, signal?: AbortSignal): Promise<T> {
    const response = await send(path, { signal });
    if (response.status === 409) {
      const body = (await response.json()) as { code?: string; currentVersion?: number; rowCount?: number; error?: string };
      if (body.code === "staleSnapshot") throw new StaleSnapshotError(body.currentVersion ?? 0, body.rowCount ?? 0);
      throw new TabNotReadyError(body.error ?? "The repository is not ready.");
    }
    return readJson<T>(response, path);
  }
}

function enc(value: string): string {
  return encodeURIComponent(value);
}
