import { DialogUnavailableError, RepositoryService, StaleSnapshotError } from "./repository-service";

function answer(status: number, body: unknown) {
  return vi.fn(async (_path: string, _init?: RequestInit) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));
}

describe("RepositoryService", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("asks for a page with its range and snapshot version", async () => {
    const fetcher = answer(200, { version: 3 });
    vi.stubGlobal("fetch", fetcher);

    await new RepositoryService().graphPage("a b", 200, 200, 3);

    expect(fetcher.mock.calls[0][0]).toBe("/api/repositories/a%20b/graph?start=200&count=200&version=3");
  });

  it("turns a stale snapshot answer into an error that carries the current version", async () => {
    vi.stubGlobal("fetch", answer(409, { code: "staleSnapshot", currentVersion: 5, rowCount: 90 }));

    const error = await new RepositoryService().graphPage("a", 0, 200, 4).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(StaleSnapshotError);
    expect(error).toMatchObject({ currentVersion: 5, rowCount: 90 });
  });

  it("says that the folder dialog is not available when the backend answers 501", async () => {
    vi.stubGlobal("fetch", answer(501, { error: "The folder dialog is not available." }));

    await expect(new RepositoryService().openDialog()).rejects.toBeInstanceOf(DialogUnavailableError);
  });

  it("sends the path as JSON when it opens a folder", async () => {
    const fetcher = answer(200, { outcome: "opened" });
    vi.stubGlobal("fetch", fetcher);

    await new RepositoryService().openPath("C:/repos/app");

    const init = fetcher.mock.calls[0][1]!;
    expect(init.method).toBe("POST");
    expect(init.body).toBe('{"path":"C:/repos/app"}');
  });

  it("fails with the status for any other error", async () => {
    vi.stubGlobal("fetch", answer(404, {}));

    await expect(new RepositoryService().summary("a", "abc")).rejects.toThrow("returned 404");
  });

  it("asks for a lookup with the snapshot version, and a newer snapshot is a stale error", async () => {
    const fetcher = answer(409, { code: "staleSnapshot", currentVersion: 6, rowCount: 10 });
    vi.stubGlobal("fetch", fetcher);

    const error = await new RepositoryService().lookup("a", "abc", 5).catch((e: unknown) => e);

    expect(fetcher.mock.calls[0][0]).toBe("/api/repositories/a/graph/lookup?hash=abc&version=5");
    expect(error).toBeInstanceOf(StaleSnapshotError);
  });
});
