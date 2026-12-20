import { Injectable } from "@angular/core";
import { send } from "./http";
import { SyncStart, SyncState } from "./repository-types";

/** The backend refused to start the network work. The message is git's own text or the app's sentence, ready to show. */
export class SyncStartError extends Error {}

const JSON_HEADERS = { "Content-Type": "application/json" };

/** The HTTP requests for network work (design decisions 1 and 6). Progress and results arrive over the live connection. Only the store uses it. */
@Injectable({ providedIn: "root" })
export class SyncService {
  /** Starts fetch, pull, push or another network operation. Answers its ID; a refusal (409) or a bad request (400) throws with the words to show. */
  async start(id: string, request: SyncStart): Promise<string> {
    const path = `/api/repositories/${encodeURIComponent(id)}/sync`;
    const response = await send(path, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(request) });
    if (!response.ok) {
      let text: string | undefined;
      try {
        text = ((await response.json()) as { error?: string }).error;
      } catch {
        // An empty or other body: the status below says what happened.
      }
      throw new SyncStartError(text?.trim() || `POST ${path} returned ${response.status}`);
    }
    return ((await response.json()) as { operationId: string }).operationId;
  }

  /** Whether an operation runs in the repository, for a window that was reloaded or a connection that was lost. */
  async state(id: string): Promise<SyncState> {
    const response = await send(`/api/repositories/${encodeURIComponent(id)}/sync`);
    if (!response.ok) throw new Error(`GET sync returned ${response.status}`);
    return (await response.json()) as SyncState;
  }

  /** Cancels an operation. False when it was already over (404). */
  async cancel(id: string, operationId: string): Promise<boolean> {
    const response = await send(`/api/repositories/${encodeURIComponent(id)}/sync/${encodeURIComponent(operationId)}`, { method: "DELETE" });
    return response.status !== 404;
  }
}
