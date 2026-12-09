import { Injectable } from "@angular/core";
import {
  CommitSummary,
  GraphPage,
  OpenResponse,
  References,
  SearchResult,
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
    const response = await fetch("/api/repositories/dialog", { method: "POST", cache: "no-store" });
    if (response.status === 501) throw new DialogUnavailableError();
    return this.read<OpenResponse>(response, "POST", "/api/repositories/dialog");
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
    const response = await fetch(path, { cache: "no-store", signal });
    if (response.status === 409) {
      const body = (await response.json()) as { code?: string; currentVersion?: number; rowCount?: number; error?: string };
      if (body.code === "staleSnapshot") throw new StaleSnapshotError(body.currentVersion ?? 0, body.rowCount ?? 0);
      throw new TabNotReadyError(body.error ?? "The repository is not ready.");
    }
    return this.read<GraphPage>(response, "GET", path);
  }

  /** The row of a hash in the current snapshot, or null when it is not in the graph. */
  async lookup(id: string, hash: string): Promise<number | null> {
    const result = await this.get<{ version: number; row: number | null }>(`/api/repositories/${enc(id)}/graph/lookup?hash=${enc(hash)}`);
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

  /** Asks the backend to look at the repository again. The answer says which parts differ, but changes arrive as notices. */
  async check(id: string): Promise<void> {
    await this.send<{ parts: string[] }>(`/api/repositories/${enc(id)}/check`, "POST");
  }

  private get<T>(path: string, signal?: AbortSignal): Promise<T> {
    return fetch(path, { cache: "no-store", signal }).then((response) => this.read<T>(response, "GET", path));
  }

  private async send<T>(path: string, method: string, body?: unknown): Promise<T> {
    const response = await fetch(path, {
      method,
      cache: "no-store",
      headers: body === undefined ? undefined : JSON_HEADERS,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return this.read<T>(response, method, path);
  }

  private async read<T>(response: Response, method: string, path: string): Promise<T> {
    if (!response.ok) throw new Error(`${method} ${path} returned ${response.status}`);
    return (await response.json()) as T;
  }
}

function enc(value: string): string {
  return encodeURIComponent(value);
}
