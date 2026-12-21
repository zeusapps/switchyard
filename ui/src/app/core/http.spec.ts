import { ApiClient } from "./api-client";
import { DraftError, DraftService } from "./draft-service";
import { errorBody, errorMessage, readJson } from "./http";
import { SyncService, SyncStartError } from "./sync-service";

const failed = (status: number, body: unknown) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status });

describe("readJson", () => {
  it("fails with the error that the backend sent, not with the status", async () => {
    await expect(readJson(failed(500, { error: "fatal: bad object origin/HEAD\n" }), "/api/repositories/a/graph")).rejects.toThrow(/^fatal: bad object origin\/HEAD$/);
  });

  it("names the request and the status when the answer has no message", async () => {
    await expect(readJson(failed(500, ""), "/api/x")).rejects.toThrow("GET /api/x returned 500");
    await expect(readJson(failed(500, "<html>"), "/api/x", "POST")).rejects.toThrow("POST /api/x returned 500");
    await expect(readJson(failed(500, { error: "  " }), "/api/x")).rejects.toThrow("GET /api/x returned 500");
    await expect(readJson({ ok: false, status: 401 } as Response, "/api/x")).rejects.toThrow("GET /api/x returned 401");
  });

  it("reads the body of a success", async () => {
    expect(await readJson<{ a: number }>(new Response('{"a":1}'), "/api/x")).toEqual({ a: 1 });
  });
});

describe("the one reader of an error answer", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("takes the trimmed error of a JSON body, and nothing from any other body", async () => {
    expect(await errorMessage(failed(409, { error: "  The file changed.\n" }))).toBe("The file changed.");
    expect(await errorMessage(failed(409, { error: 5 }))).toBeUndefined();
    expect(await errorMessage(failed(409, { error: "" }))).toBeUndefined();
    expect(await errorMessage(failed(500, ""))).toBeUndefined();
    expect(await errorMessage(failed(500, "null"))).toBeUndefined();
    expect(await errorBody(failed(500, "<html>"))).toEqual({});
    expect(await errorBody<{ code: string }>(failed(409, { code: "x" }))).toEqual({ code: "x" });
  });

  it("is what the draft, sync and api services show, each with its own fallback", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => failed(409, { error: " Words of the backend " })));
    await expect(new SyncService().start("a", { kind: "fetch" } as never)).rejects.toMatchObject({ message: "Words of the backend" });
    await expect(new SyncService().start("a", { kind: "fetch" } as never)).rejects.toBeInstanceOf(SyncStartError);
    await expect(new DraftService().start("a", false)).rejects.toBeInstanceOf(DraftError);
    await expect(new DraftService().start("a", false)).rejects.toMatchObject({ message: "Words of the backend" });
    await expect(new ApiClient().installUpdate()).rejects.toThrow("Words of the backend");

    vi.stubGlobal("fetch", vi.fn(async () => failed(500, "")));
    await expect(new SyncService().start("a", { kind: "fetch" } as never)).rejects.toThrow("POST /api/repositories/a/sync returned 500");
    await expect(new DraftService().start("a", false)).rejects.toThrow("returned 500");
  });
});
