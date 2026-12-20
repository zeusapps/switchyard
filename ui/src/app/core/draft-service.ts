import { Injectable } from "@angular/core";
import { send } from "./http";
import { DraftClients } from "./repository-types";

/** The backend refused to start a draft, or to save a setting. The message is the app's own sentence, ready to show. */
export class DraftError extends Error {}

const JSON_HEADERS = { "Content-Type": "application/json" };

/** The HTTP requests for commit message drafts (design decisions 3 and 5). Only the store and the settings dialog use it. */
@Injectable({ providedIn: "root" })
export class DraftService {
  /** The clients that were found and whether each is signed in. `refresh` looks again. */
  async clients(refresh = false): Promise<DraftClients> {
    return this.read<DraftClients>(`/api/draft/clients${refresh ? "?refresh=true" : ""}`);
  }

  /** Chooses the client for drafts; null goes back to the first one installed. */
  async chooseClient(client: string | null): Promise<void> {
    await this.write("/api/draft/client", "PUT", { client });
  }

  async instructions(): Promise<string> {
    return (await this.read<{ text: string }>("/api/draft/instructions")).text;
  }

  async saveInstructions(text: string): Promise<void> {
    await this.write("/api/draft/instructions", "PUT", { text });
  }

  async repositoryInstructions(id: string): Promise<string> {
    return (await this.read<{ text: string }>(`/api/repositories/${encodeURIComponent(id)}/draft-instructions`)).text;
  }

  async saveRepositoryInstructions(id: string, text: string): Promise<void> {
    await this.write(`/api/repositories/${encodeURIComponent(id)}/draft-instructions`, "PUT", { text });
  }

  /** Starts a draft of a commit message, or of a stash message (`stash`: the working tree, not the staged changes). The answer is its ID; the result comes over the live connection. A refusal (409) throws with the words to show. */
  async start(id: string, amend: boolean, kind: "commit" | "stash" = "commit"): Promise<string> {
    const body = kind === "stash" ? { kind } : { amend };
    const response = await this.write(`/api/repositories/${encodeURIComponent(id)}/drafts`, "POST", body);
    return ((await response.json()) as { draftId: string }).draftId;
  }

  /** Cancels a draft. False when the draft was already over (404). */
  async cancel(id: string, draftId: string): Promise<boolean> {
    const response = await send(`/api/repositories/${encodeURIComponent(id)}/drafts/${encodeURIComponent(draftId)}`, { method: "DELETE" });
    return response.status !== 404;
  }

  private async read<T>(path: string): Promise<T> {
    const response = await send(path);
    if (!response.ok) throw new DraftError(await message(response, "GET", path));
    return (await response.json()) as T;
  }

  private async write(path: string, method: string, body: unknown): Promise<Response> {
    const response = await send(path, { method, headers: JSON_HEADERS, body: JSON.stringify(body) });
    if (!response.ok) throw new DraftError(await message(response, method, path));
    return response;
  }
}

async function message(response: Response, method: string, path: string): Promise<string> {
  try {
    const text = ((await response.json()) as { error?: string }).error?.trim();
    if (text) return text;
  } catch {
    // An empty or other body: the status says what happened.
  }
  return `${method} ${path.split("?")[0]} returned ${response.status}`;
}
