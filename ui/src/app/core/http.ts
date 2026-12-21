/**
 * The one rule for requests to the local backend: no cache, and an error when the answer is not a success. The error says what the
 * backend said (the `error` of a JSON body: git's own message, or the app's sentence); only an answer without one names the request
 * and its status.
 */

export function send(path: string, init?: RequestInit): Promise<Response> {
  return fetch(path, { cache: "no-store", ...init });
}

/** The JSON body of a failed answer, or an empty object when it has none (an empty or other body: the status says what happened). */
export async function errorBody<T extends object = { error?: string }>(response: Response): Promise<Partial<T>> {
  try {
    return ((await response.json()) as Partial<T> | null) ?? {};
  } catch {
    return {};
  }
}

/** The message of a failed answer: the `error` of its JSON body, trimmed, or undefined when there is none. The one place that reads it. */
export async function errorMessage(response: Response): Promise<string | undefined> {
  const { error } = (await errorBody(response)) as { error?: unknown };
  return typeof error === "string" && error.trim() ? error.trim() : undefined;
}

export async function readJson<T>(response: Response, path: string, method = "GET"): Promise<T> {
  if (!response.ok) throw new Error((await errorMessage(response)) ?? `${method} ${path} returned ${response.status}`);
  return (await response.json()) as T;
}

export async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  return readJson<T>(await send(path, init), path, init?.method);
}
