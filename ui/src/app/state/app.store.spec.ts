import { TestBed } from "@angular/core/testing";
import { ApiClient } from "../core/api-client";
import { LiveConnection, LiveHandlers } from "../core/live-connection";
import { RepositoryService } from "../core/repository-service";
import { AppStore } from "./app.store";
import { fakeService, tabs } from "./fake-repository-service";

function setup(api: Partial<Record<"info" | "git", () => Promise<unknown>>>) {
  let handlers!: LiveHandlers;
  const open = vi.fn((given: LiveHandlers) => (handlers = given));
  TestBed.configureTestingModule({
    providers: [
      {
        provide: ApiClient,
        useValue: {
          info: async () => ({ name: "Switchyard", version: "1.2.3" }),
          git: async () => ({ found: true, version: "2.51.0", problem: null }),
          savePreferences: async () => ({}),
          ...api,
        },
      },
      { provide: LiveConnection, useValue: { open } },
    ],
  });
  return { store: TestBed.inject(AppStore), open, live: () => handlers };
}

describe("AppStore", () => {
  it("loads the name and versions and connects", async () => {
    const { store, open, live } = setup({});

    await store.start();
    live().connected();

    expect(store.name()).toBe("Switchyard");
    expect(store.gitVersion()).toBe("2.51.0");
    expect(store.connection()).toBe("connected");
    expect(open).toHaveBeenCalledOnce();
  });

  it("starts the live connection even when the git check fails and the info cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { store, open } = setup({ git: () => Promise.reject(new Error("500")), info: () => Promise.reject(new Error("500")) });

    await store.start();

    expect(open).toHaveBeenCalledOnce();
    expect(store.gitResult()).toBe("failed");
    expect(store.infoStatus()).toBe("failed");
  });

  it("reads git and the info again when the connection returns", async () => {
    const info = vi.fn().mockResolvedValue({ name: "Switchyard", version: "1.2.3" });
    const git = vi.fn().mockResolvedValue({ found: true, version: "2.51.0", problem: null });
    const { store, live } = setup({ info, git });
    await store.start();
    live().connected();
    live().lost();

    live().connected();
    await vi.waitFor(() => expect(git).toHaveBeenCalledTimes(2));

    expect(info).toHaveBeenCalledTimes(2);
    expect(store.connection()).toBe("connected");
  });

  it("applies the theme to the document as soon as it changes", () => {
    const { store } = setup({});

    store.setTheme("light");
    TestBed.tick();

    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    store.setTheme("system");
    TestBed.tick();
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
  });
});

describe("AppStore and the tabs in the background", () => {
  it("reads the status again when a tab that got a status notice in the background becomes active", async () => {
    const status = vi.fn(async (_id: string) => ({ modified: 1, added: 0, deleted: 0, hasChanges: true }));
    const references = { version: 1, head: { hash: null, branch: null }, local: [], remotes: [], tags: [], stashes: [], worktrees: [] };
    TestBed.configureTestingModule({
      providers: [
        { provide: ApiClient, useValue: {} },
        { provide: LiveConnection, useValue: { open: () => undefined, confirmOpenFailed: async () => undefined } },
        { provide: RepositoryService, useValue: fakeService({ status, references: async () => references }) },
      ],
    });
    const store = TestBed.inject(AppStore);
    store.applyTabList(tabs("a", "b"));
    await vi.waitFor(() => expect(store.statuses()["a"]).toBeDefined());
    store.applyTabList({ ...tabs("a", "b"), activeId: "b" });
    await vi.waitFor(() => expect(store.statuses()["b"]).toBeDefined());
    status.mockClear();

    store.applyChange({ id: "a", version: 2, parts: ["status"] });
    expect(status).not.toHaveBeenCalled();
    expect(store.statuses()["a"]).toBeUndefined();
    expect(store.graphs()["a"]).toBeDefined();
    store.applyTabList(tabs("a", "b"));

    await vi.waitFor(() => expect(store.statuses()["a"]).toBeDefined());
    expect(status).toHaveBeenCalledWith("a");
  });
});
