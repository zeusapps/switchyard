import { ChangeReadError, ConflictMarkersError, WriteError, DialogUnavailableError, RepositoryService, StaleSnapshotError } from "./repository-service";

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

  it("turns a 409 with mayForce into a question that says whether the markers remain, and any other 409 into a refusal", async () => {
    vi.stubGlobal("fetch", answer(409, { error: "The file still contains conflict markers.", markers: true, mayForce: true }));
    expect(await new RepositoryService().markResolved("a", "f.txt", false).catch((e: unknown) => e)).toMatchObject({ markers: true });
    vi.stubGlobal("fetch", answer(409, { error: "Access was denied.", markers: false, mayForce: true }));
    const unreadable = await new RepositoryService().markResolved("a", "f.txt", false).catch((e: unknown) => e);
    expect(unreadable).toBeInstanceOf(ConflictMarkersError);
    expect(unreadable).toMatchObject({ markers: false, message: "Access was denied." });
    // The words of a message do not decide it.
    vi.stubGlobal("fetch", answer(409, { error: "The file could not be read: x" }));
    expect(await new RepositoryService().markResolved("a", "f.txt", false).catch((e: unknown) => e)).toBeInstanceOf(WriteError);
  });

  it("says that the folder dialog is not available when the backend answers 501", async () => {
    vi.stubGlobal("fetch", answer(501, { error: "The folder dialog is not available." }));

    await expect(new RepositoryService().openDialog()).rejects.toBeInstanceOf(DialogUnavailableError);
  });

  it("saves the sidebar state with a request that outlives the page", async () => {
    const fetcher = answer(200, {});
    vi.stubGlobal("fetch", fetcher);

    await new RepositoryService().saveSidebarState("a", { collapsedSections: ["tags"], collapsedFolders: [] });

    expect(fetcher.mock.calls[0][1]).toMatchObject({ method: "PUT", keepalive: true });
  });

  it("saves a sidebar state that is too large for such a request without it", async () => {
    const fetcher = answer(200, {});
    vi.stubGlobal("fetch", fetcher);
    const collapsedFolders = Array.from({ length: 3000 }, (_, at) => `local:feature/folder-${at}`);

    await new RepositoryService().saveSidebarState("a", { collapsedSections: [], collapsedFolders });

    expect(fetcher.mock.calls[0][1]).toMatchObject({ method: "PUT", keepalive: false });
  });

  it("sends the path as JSON when it opens a folder", async () => {
    const fetcher = answer(200, { outcome: "opened" });
    vi.stubGlobal("fetch", fetcher);

    await new RepositoryService().openPath("C:/repos/app");

    const init = fetcher.mock.calls[0][1]!;
    expect(init.method).toBe("POST");
    expect(init.body).toBe('{"path":"C:/repos/app"}');
  });

  it("reads the message of a failed history read instead of the status", async () => {
    vi.stubGlobal("fetch", answer(500, { error: "fatal: bad object origin/HEAD" }));

    await expect(new RepositoryService().graphPage("a", 0, 200)).rejects.toThrow("fatal: bad object origin/HEAD");
    await expect(new RepositoryService().references("a")).rejects.toThrow("fatal: bad object origin/HEAD");
  });

  it("sends the name of the ref to repair, and a refusal is a WriteError with the words of git", async () => {
    const fetcher = answer(200, {});
    vi.stubGlobal("fetch", fetcher);
    await new RepositoryService().repairReference("a b", "refs/remotes/origin/HEAD");
    expect(fetcher.mock.calls[0][0]).toBe("/api/repositories/a%20b/references/repair");
    expect(fetcher.mock.calls[0][1]!.body).toBe('{"name":"refs/remotes/origin/HEAD"}');

    vi.stubGlobal("fetch", answer(409, { error: "Unable to create the lock file" }));
    const error = await new RepositoryService().repairReference("a", "refs/remotes/origin/HEAD").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(WriteError);
    expect(error).toMatchObject({ message: "Unable to create the lock file" });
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

  it("asks for the changes of a target with the target as query fields", async () => {
    const fetcher = answer(200, { files: [] });
    vi.stubGlobal("fetch", fetcher);
    const service = new RepositoryService();
    const base = "a".repeat(40);
    const other = "b".repeat(40);

    await service.changes("a", { kind: "commit", hash: base });
    await service.changes("a", { kind: "unstaged" });
    await service.changes("a", { kind: "compare", base, other, sinceSplit: true });

    expect(fetcher.mock.calls.map((call) => call[0])).toEqual([
      `/api/repositories/a/changes?kind=commit&hash=${base}`,
      "/api/repositories/a/changes?kind=unstaged",
      `/api/repositories/a/changes?kind=compare&base=${base}&other=${other}&sinceSplit=true`,
    ]);
  });

  it("asks for a file's diff with its paths and switches, and leaves out a switch that is off", async () => {
    const fetcher = answer(200, { kind: "text" });
    vi.stubGlobal("fetch", fetcher);
    const service = new RepositoryService();

    await service.fileDiff("a", { kind: "staged" }, { path: "src/new name.ts", oldPath: "old.ts" }, { ignoreWhitespace: true, force: false });
    await service.fileDiff("a", { kind: "staged" }, { path: "x", oldPath: null }, { ignoreWhitespace: false, force: true });

    expect(fetcher.mock.calls[0][0]).toBe("/api/repositories/a/changes/diff?kind=staged&path=src%2Fnew+name.ts&oldPath=old.ts&ignoreWhitespace=true");
    expect(fetcher.mock.calls[1][0]).toBe("/api/repositories/a/changes/diff?kind=staged&path=x&force=true");
  });

  it("passes git's message through and copes with a refusal that has no body", async () => {
    vi.stubGlobal("fetch", answer(500, { error: "fatal: bad object" }));
    const failure = await new RepositoryService().changes("a", { kind: "staged" }).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(ChangeReadError);
    expect((failure as Error).message).toBe("fatal: bad object");

    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 400 })));
    await expect(new RepositoryService().changes("a", { kind: "staged" })).rejects.toThrow("returned 400");
  });
});
