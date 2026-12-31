import { TestBed } from "@angular/core/testing";
import { ApiClient } from "../core/api-client";
import { Highlighter } from "../core/highlighter";
import { ChangeReadError, RepositoryService } from "../core/repository-service";
import { FileDiff, OpenSpecFolder } from "../core/repository-types";
import { openSpecChange, openSpecEntry, openSpecFolderOf } from "../layout/openspec-list/openspec-fixtures";
import { AppStore } from "./app.store";
import { FakeService, fakeService, hashOf, tabs } from "./fake-repository-service";

const folder = openSpecFolderOf({ changes: [openSpecChange("dep-123"), openSpecChange("other")], worktreeChange: "dep-123", specs: 1, archived: 1 });

/** Tab `a` has the OpenSpec folder and tab `b` has none. */
function setup(overrides: Partial<FakeService> = {}) {
  const savePreferences = vi.fn(async () => ({}));
  const openSpecFolder = vi.fn(async (_id: string, path: string) => [openSpecEntry(`${path}/proposal.md`)]);
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiClient, useValue: { savePreferences } },
      { provide: RepositoryService, useValue: fakeService({ openSpec: async (id) => ({ setting: null, folder: id === "a" ? folder : null }), openSpecFolder, ...overrides }) },
      { provide: Highlighter, useValue: { highlight: async () => null, cancel: () => undefined } },
    ],
  });
  const store = TestBed.inject(AppStore);
  store.applyTabs(tabs("a", "b"));
  TestBed.tick();
  return { store, savePreferences, openSpecFolder };
}

describe("OpenSpec in the store", () => {
  it("shows Tree for the saved mode OpenSpec in a tab without the folder, and keeps the saved mode until the user chooses another", async () => {
    const { store, savePreferences } = setup();
    store.setFileListMode("openspec");
    await vi.waitFor(() => expect(store.shownFileListMode()).toBe("openspec"));

    store.applyTabs({ ...tabs("a", "b"), activeId: "b" });
    TestBed.tick();
    await vi.waitFor(() => expect(store.openSpecs()["b"]).toBeDefined());
    expect(store.shownFileListMode()).toBe("tree");
    expect(store.fileListMode()).toBe("openspec");

    store.setFileListMode("path");
    await store.savePending();
    expect(savePreferences).toHaveBeenLastCalledWith({ fileListMode: "path" });
    store.applyTabs({ ...tabs("a", "b"), activeId: "a" });
    expect(store.shownFileListMode()).toBe("path");
  });

  it("reads the change of the worktree with the overview, and another folder when its row opens", async () => {
    const { store, openSpecFolder } = setup();
    store.setFileListMode("openspec");
    await vi.waitFor(() => expect(store.openSpecReads()["a"]?.["changes/dep-123"]?.status).toBe("ready"));
    await store.loadOpenSpec("a");
    expect(new Set(openSpecFolder.mock.calls.map((call) => call[1]))).toEqual(new Set(["changes/dep-123"]));
    openSpecFolder.mockClear();

    await store.setOpenSpecFold("a", "others", true);
    await store.setOpenSpecFold("a", "changes/archive", true);

    expect(openSpecFolder.mock.calls.map((call) => call[1])).toEqual(["changes/archive"]);
    expect(store.openSpecReads()["a"]["changes/archive"].status).toBe("ready");
  });

  it("sets the place and reads the tab again at once, and answers a refused place with the reason", async () => {
    let place: string | null = null;
    const setOpenSpecPlace = vi.fn(async (_id: string, typed: string) => {
      if (typed === "../plans") throw new Error("The folder must be inside the checkout.");
      place = typed || null;
    });
    const openSpec = async () => ({ setting: place, folder: place === "nowhere" ? null : folder });
    const { store } = setup({ setOpenSpecPlace, openSpec });
    await vi.waitFor(() => expect(store.activeOpenSpec()).not.toBeNull());

    expect(await store.setOpenSpecPlace("a", "nowhere")).toBeNull();
    await vi.waitFor(() => expect(store.activeOpenSpec()).toBeNull());
    expect(await store.setOpenSpecPlace("a", "../plans")).toBe("The folder must be inside the checkout.");
    expect(store.openSpecs()["a"].setting).toBe("nowhere");
    expect(await store.setOpenSpecPlace("a", "")).toBeNull();
    await vi.waitFor(() => expect(store.activeOpenSpec()).not.toBeNull());
    expect(store.openSpecs()["a"].setting).toBeNull();
  });

  it("keeps an open file of the folder when the selection moves to a commit, as an agent's commit moves it", async () => {
    const { store } = setup();
    await vi.waitFor(() => expect(store.activeOpenSpec()).not.toBeNull());
    void store.openOpenSpecFile("a", "changes/dep-123/tasks.md");
    await store.loadGraph("a");

    await store.selectHash("a", hashOf(3));
    await store.goToIndex("a", 3);
    TestBed.tick();

    expect(store.activeSelection()).not.toBeNull();
    expect(store.activeDiff()?.file.openSpec).toBe("changes/dep-123/tasks.md");
  });
});

describe("The OpenSpec list follows the disk", () => {
  const notice = (...parts: string[]) => ({ id: "a", version: 1, parts });

  /** Tab `a` with its overview counted; `shown` chooses the mode OpenSpec first. Resolves when nothing is being read. */
  async function ready(shown: boolean) {
    const openSpec = vi.fn(async (id: string) => ({ setting: null, folder: id === "a" ? folder : null }));
    const made = setup({ openSpec });
    if (shown) made.store.setFileListMode("openspec");
    TestBed.tick();
    await made.store.loadOpenSpec("a");
    openSpec.mockClear();
    made.openSpecFolder.mockClear();
    return { ...made, openSpec };
  }

  const folders = (read: ReturnType<typeof setup>["openSpecFolder"]) => read.mock.calls.map((call) => call[1]);

  it("reads the overview and the open folders again on the part while the mode is shown", async () => {
    const { store, openSpec, openSpecFolder } = await ready(true);
    await store.setOpenSpecFold("a", "changes/archive", true);
    openSpecFolder.mockClear();

    store.applyChange(notice("openspec"));

    await vi.waitFor(() => expect(folders(openSpecFolder).sort()).toEqual(["changes/archive", "changes/dep-123"]));
    expect(openSpec).toHaveBeenCalledTimes(1);
  });

  it("reads nothing on the part while another mode is shown", async () => {
    const { store, openSpec } = await ready(false);

    store.applyChange(notice("openspec"));
    store.applyChange(notice("status"));

    expect(openSpec).not.toHaveBeenCalled();
  });

  // The one notice besides the part: another branch changes which change is the worktree's own, also where git ignores the folder.
  it("reads again when the references change, because the branch names the change of the worktree", async () => {
    const { store, openSpec } = await ready(false);

    store.applyChange(notice("sidebar"));

    expect(openSpec).toHaveBeenCalledTimes(1);
  });

  it("reads when the mode is entered", async () => {
    const { store, openSpec } = await ready(false);

    store.setFileListMode("openspec");
    TestBed.tick();

    expect(openSpec).toHaveBeenCalledTimes(1);
  });

  it("reads when the window comes back to the foreground", async () => {
    const { store, openSpec } = await ready(true);

    await store.checkActive();

    expect(openSpec).toHaveBeenCalledTimes(1);
  });

  it("starts no read while one runs, and reads once more for everything that came meanwhile", async () => {
    const { store, openSpec } = await ready(true);
    let answer!: () => void;
    openSpec.mockImplementationOnce(() => new Promise((done) => (answer = () => done({ setting: null, folder }))));

    store.applyChange(notice("openspec"));
    store.applyChange(notice("openspec"));
    store.applyChange(notice("openspec"));
    expect(openSpec).toHaveBeenCalledTimes(1);
    answer();

    await vi.waitFor(() => expect(openSpec).toHaveBeenCalledTimes(2));
    await store.loadOpenSpec("a");
    expect(openSpec).toHaveBeenCalledTimes(3);
  });

  it("keeps the open rows and the open file over a read", async () => {
    const { store } = await ready(true);
    await store.setOpenSpecFold("a", "changes/archive", true);
    await store.openOpenSpecFile("a", "changes/dep-123/tasks.md");

    await store.loadOpenSpec("a");

    expect(store.openSpecFolds()["a"]).toEqual({ "changes/archive": true });
    expect(Object.keys(store.openSpecReads()["a"]).sort()).toEqual(["changes/archive", "changes/dep-123"]);
    expect(store.activeDiff()?.file.openSpec).toBe("changes/dep-123/tasks.md");
  });

  it("reads only the folders that a row shows, and an opened row reads what stands open below it", async () => {
    const { store, openSpecFolder } = await ready(true);
    openSpecFolder.mockImplementation(async (_id, path) => [openSpecEntry(`${path}/specs`, "folder")]);
    await store.loadOpenSpec("a");
    await store.setOpenSpecFold("a", "changes/dep-123/specs", true);
    await store.setOpenSpecFold("a", "changes/dep-123", false);
    openSpecFolder.mockClear();

    await store.loadOpenSpec("a");
    expect(folders(openSpecFolder)).toEqual([]);

    await store.setOpenSpecFold("a", "changes/dep-123", true);
    expect(folders(openSpecFolder)).toEqual(["changes/dep-123", "changes/dep-123/specs"]);
  });

  it("asks for no folder that went: a change that the overview no longer names, or a folder that its parent no longer lists", async () => {
    let now: OpenSpecFolder = folder;
    const { store, openSpec, openSpecFolder } = await ready(true);
    openSpec.mockImplementation(async () => ({ setting: null, folder: now }));
    openSpecFolder.mockImplementation(async (_id, path) => [openSpecEntry(`${path}/specs`, "folder")]);
    await store.loadOpenSpec("a");
    await store.setOpenSpecFold("a", "changes/dep-123/specs", true);
    await store.setOpenSpecFold("a", "others", true);
    await store.setOpenSpecFold("a", "changes/other", true);
    openSpecFolder.mockClear();
    openSpecFolder.mockImplementation(async () => []);
    now = openSpecFolderOf({ changes: [openSpecChange("dep-123")], worktreeChange: "dep-123" });

    await store.loadOpenSpec("a");

    expect(folders(openSpecFolder)).toEqual(["changes/dep-123"]);
    expect(Object.keys(store.openSpecReads()["a"])).toEqual(["changes/dep-123"]);
  });

  it("writes no error to the console for a folder that went before the overview said so", async () => {
    const { store, openSpecFolder } = await ready(true);
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    openSpecFolder.mockRejectedValueOnce(new ChangeReadError("There is no such folder.", 404));

    await store.loadOpenSpec("a");

    expect(store.openSpecReads()["a"]["changes/dep-123"].status).toBe("failed");
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it("reads no folder while another mode is shown", async () => {
    const { store, openSpecFolder } = await ready(false);

    await store.loadOpenSpec("a");

    expect(openSpecFolder).not.toHaveBeenCalled();
  });
});

describe("The open file of the OpenSpec folder follows the disk", () => {
  const path = "changes/dep-123/tasks.md";
  const notice = { id: "a", version: 1, parts: ["openspec", "status"] };
  const answer = (...lines: string[]): FileDiff => ({
    kind: "text", status: "unchanged", path: `openspec/${path}`, oldPath: null, oldMode: "100644", newMode: "100644", kinds: " ".repeat(lines.length), lines,
    oldNoFinalNewline: false, newNoFinalNewline: false, oldSize: 1, newSize: 1, oldImage: null, newImage: null, oldTarget: null, newTarget: null,
    oldEndings: "LF", newEndings: "LF", conflicted: false, untracked: false,
  });

  /** Tab `a` with the file open as source, read once. */
  async function opened() {
    const openSpecContent = vi.fn(async () => answer("- [ ] one"));
    const made = setup({ openSpecContent });
    await made.store.loadOpenSpec("a");
    await made.store.openOpenSpecFile("a", path);
    openSpecContent.mockClear();
    const lines = () => made.store.activeDiff()?.diff?.lines;
    return { ...made, openSpecContent, lines };
  }

  it("is read again on the part while a commit is selected, without the note of a read", async () => {
    const { store, openSpecContent, lines } = await opened();
    await store.loadGraph("a");
    await store.selectHash("a", hashOf(3));
    await store.goToIndex("a", 3);
    TestBed.tick();
    openSpecContent.mockResolvedValue(answer("- [x] one"));

    store.applyChange(notice);
    expect(store.activeDiff()!.status).toBe("ready");

    await vi.waitFor(() => expect(lines()).toEqual(["- [x] one"]));
    expect(store.fileListMode()).not.toBe("openspec");
  });

  it("stays as it is when its text did not change", async () => {
    const { store, openSpecContent } = await opened();
    const before = store.activeDiff();

    await store.followDisk("a", false);

    expect(openSpecContent).toHaveBeenCalledTimes(1);
    expect(store.activeDiff()).toBe(before);
  });

  it("says why it cannot be read once it is gone, with no error in the console, and is shown again when it is back", async () => {
    const { store, openSpecContent, lines } = await opened();
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    openSpecContent.mockRejectedValueOnce(new ChangeReadError("There is no such file.", 404));

    await store.followDisk("a", false);
    expect([store.activeDiff()!.status, store.activeDiff()!.error]).toEqual(["failed", "There is no such file."]);
    expect(log).not.toHaveBeenCalled();

    await store.followDisk("a", false);
    expect(lines()).toEqual(["- [ ] one"]);
    log.mockRestore();
  });

  it("is read when the mode is entered and when the window comes back to the foreground, and once more for what came during a read", async () => {
    const { store, openSpecContent, lines } = await opened();

    store.setFileListMode("openspec");
    TestBed.tick();
    await vi.waitFor(() => expect(openSpecContent).toHaveBeenCalledTimes(1));
    await store.checkActive();
    await vi.waitFor(() => expect(openSpecContent).toHaveBeenCalledTimes(2));

    let release!: () => void;
    openSpecContent.mockImplementationOnce(() => new Promise((done) => (release = () => done(answer("- [ ] one")))));
    openSpecContent.mockResolvedValue(answer("- [x] one"));
    void store.followDisk("a", false);
    void store.followDisk("a", false);
    await vi.waitFor(() => expect(release).toBeDefined());
    release();

    await vi.waitFor(() => expect(lines()).toEqual(["- [x] one"]));
  });
});
