/** The one rule for requests to the local backend: no cache, and an error that names the request when the answer is not a success. */

export function send(path: string, init?: RequestInit): Promise<Response> {
  return fetch(path, { cache: "no-store", ...init });
}

export function readJson<T>(response: Response, path: string, method = "GET"): Promise<T> {
  if (!response.ok) throw new Error(`${method} ${path} returned ${response.status}`);
  return response.json() as Promise<T>;
}

export async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  return readJson<T>(await send(path, init), path, init?.method);
}
