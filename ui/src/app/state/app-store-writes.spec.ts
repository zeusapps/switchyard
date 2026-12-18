import { TestBed } from "@angular/core/testing";
import { ApiClient } from "../core/api-client";
import { Highlighter } from "../core/highlighter";
import { LiveConnection } from "../core/live-connection";
import { RepositoryService } from "../core/repository-service";
import { AppStore } from "./app.store";
import { FakeService, fakeService, hashOf, tabs } from "./fake-repository-service";

function setup(overrides: Partial<FakeService> = {}) {
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  TestBed.configureTestingModule({
    providers: [
      { provide: RepositoryService, useValue: fakeService(overrides) },
      { provide: ApiClient, useValue: { info: async () => ({}), git: async () => ({ found: true, version: "2.51.0", problem: null }), savePreferences: async () => ({}) } },
      { provide: LiveConnection, useValue: { open: () => undefined } },
      { provide: Highlighter, useValue: { highlight: async () => null, cancel: () => undefined } },
    ],
  });
  const store = TestBed.inject(AppStore);
  store.applyTabList(tabs("a"));
  TestBed.tick();
  return store;
}

afterEach(() => vi.restoreAllMocks());

describe("AppStore and the app's own writes", () => {
  const change = (ownWrite: boolean) => ({ id: "a", version: 2, parts: ["status"], summary: { historyChanged: false, changedFiles: 3, ownWrite } });

  it("announces a change from outside, but not the change that the app's own write caused", () => {
    const store = setup();

    store.applyChange(change(true));
    TestBed.tick();
    expect(store.outsideNotice()).toBe("");

    store.applyChange(change(false));
    TestBed.tick();
    expect(store.outsideNotice()).toBe("Changed outside Switchyard · 3 files have uncommitted changes");
  });

  it("reads the commit state once for the notice of an own write", async () => {
    const commitState = vi.fn(async () => ({ inProgress: null, hasCommit: true, detached: false, preparedMessage: null, lastMessage: null }));
    const store = setup({ status: async () => ({ modified: 1, added: 0, deleted: 0, hasChanges: true }), commitState });
    await store.loadStatus("a");
    store.selectWorkingTree("a");
    await vi.waitFor(() => expect(store.changes()["a"]?.parts.every((part) => part.status === "ready")).toBe(true));
    commitState.mockClear();

    store.applyChange(change(true));

    await vi.waitFor(() => expect(commitState).toHaveBeenCalledOnce());
  });

  it("still reads the lists again for an own write", async () => {
    const status = vi.fn(async () => ({ modified: 1, added: 0, deleted: 0, hasChanges: true }));
    const store = setup({ status });
    await vi.waitFor(() => expect(status).toHaveBeenCalled());
    status.mockClear();

    store.applyChange(change(true));

    await vi.waitFor(() => expect(status).toHaveBeenCalledOnce());
  });
});

describe("AppStore after a commit", () => {
  const dirty = { modified: 1, added: 0, deleted: 0, hasChanges: true };

  it("keeps the uncommitted changes row selected when changes are left", async () => {
    const store = setup({ status: async () => dirty, lookup: async () => 0 });
    await store.loadStatus("a");
    store.selectWorkingTree("a");

    expect(await store.commitStaged("a", "Fix", false)).toBe(true);

    expect(store.workingTreeSelected()["a"]).toBe(true);
    expect(store.selections()["a"]).toBeUndefined();
  });

  it("shows and selects the new commit when the uncommitted changes row is empty", async () => {
    let status = dirty;
    const commit = vi.fn(async () => {
      status = { modified: 0, added: 0, deleted: 0, hasChanges: false };
      return hashOf(0);
    });
    const store = setup({ status: async () => status, lookup: async () => 0, commit });
    await store.loadStatus("a");
    store.selectWorkingTree("a");

    expect(await store.commitStaged("a", "Fix", false)).toBe(true);

    expect(store.workingTreeSelected()["a"]).toBeFalsy();
    expect(store.selections()["a"]?.hash).toBe(hashOf(0));
  });

  it("changes nothing when the commit fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const store = setup({ status: async () => dirty, commit: async () => Promise.reject(new Error("hook says no")) });
    await store.loadStatus("a");
    store.selectWorkingTree("a");
    store.setDraft("a", { summary: "Fix" });

    expect(await store.commitStaged("a", "Fix", false)).toBe(false);

    expect(store.workingTreeSelected()["a"]).toBe(true);
    expect(store.drafts()["a"].summary).toBe("Fix");
  });
});
