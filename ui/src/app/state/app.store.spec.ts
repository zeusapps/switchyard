import { TestBed } from "@angular/core/testing";
import { ApiClient } from "../core/api-client";
import { LiveConnection, LiveHandlers } from "../core/live-connection";
import { Highlighter } from "../core/highlighter";
import { RepositoryService } from "../core/repository-service";
import { ChangeList, ChangeTarget, RepositoryChange } from "../core/repository-types";
import { AppStore } from "./app.store";
import { changeList, changedFile, fakeService, hashOf, page, tabs } from "./fake-repository-service";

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

  it("switches the mode when a theme of the other mode is chosen, and not when it is of the mode in use", () => {
    const { store } = setup({});
    store.setTheme("dark");

    store.chooseColorTheme("dark", "nord");
    expect(store.theme()).toBe("dark");
    expect(store.darkTheme()).toBe("nord");

    store.chooseColorTheme("light", "light-plus");
    expect(store.theme()).toBe("light");
    expect(store.lightTheme()).toBe("light-plus");
    expect(store.darkTheme()).toBe("nord");
  });

  it("switches from the system mode only for a theme of the other kind, and shows a preview in its own mode until it ends", () => {
    const { store } = setup({});
    TestBed.tick();
    expect(store.theme()).toBe("system");
    const other = store.shownKind() === "light" ? "dark" : "light";

    store.chooseColorTheme(store.shownKind(), "switchyard");
    expect(store.theme()).toBe("system");

    store.previewColorTheme(other, "switchyard");
    TestBed.tick();
    expect(document.documentElement.getAttribute("data-theme")).toBe(other);
    store.clearColorThemePreview();
    TestBed.tick();
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);

    store.chooseColorTheme(other, "switchyard");
    expect(store.theme()).toBe(other);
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
    const references = { version: 1, head: { hash: null, branch: null }, local: [], remotes: [], tags: [], stashes: [], worktrees: [], brokenReferences: [] };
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

function connected(overrides: Parameters<typeof fakeService>[0] = {}) {
  const references = { version: 1, head: { hash: null, branch: null }, local: [], remotes: [], tags: [], stashes: [], worktrees: [], brokenReferences: [] };
  const service = fakeService({ references: async () => references, ...overrides });
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiClient, useValue: {} },
      { provide: LiveConnection, useValue: { open: () => undefined, confirmOpenFailed: async () => undefined } },
      { provide: RepositoryService, useValue: service },
    ],
  });
  return { store: TestBed.inject(AppStore), service };
}

describe("AppStore and a tab that is not ready", () => {
  it("reads the references again when the tab is ready again, whether or not its graph was cached", async () => {
    const references = vi.fn(async (_id: string) => ({ version: 1, head: { hash: null, branch: null }, local: [], remotes: [], tags: [], stashes: [], worktrees: [], brokenReferences: [] }));
    const { store } = connected({ references });
    store.applyTabList(tabs("a"));
    await vi.waitFor(() => expect(store.references()["a"]).toBeDefined());
    references.mockClear();

    store.dropGraph("a"); // a notice for a tab in the background had dropped the graph already
    store.applyTabList({ ...tabs("a"), tabs: [{ ...tabs("a").tabs[0], state: "missing" }] });
    expect(store.references()["a"]).toBeUndefined();
    store.applyTabList(tabs("a"));

    await vi.waitFor(() => expect(references).toHaveBeenCalledWith("a"));
    await vi.waitFor(() => expect(store.references()["a"]).toBeDefined());
  });
});

describe("AppStore and a new tab list", () => {
  it("reads nothing again for a list that changes only a mark while the first reads still run", () => {
    const references = vi.fn(() => new Promise<never>(() => undefined));
    const status = vi.fn(() => new Promise<never>(() => undefined));
    const { store } = connected({ references, status });
    store.applyTabList(tabs("a"));

    store.applyTabList({ ...tabs("a"), tabs: [{ ...tabs("a").tabs[0], changedFiles: 3 }] });

    expect(references).toHaveBeenCalledOnce();
    expect(status).toHaveBeenCalledOnce();
  });
});

describe("AppStore and change notices", () => {
  it("ignores a notice for a repository that is not open", async () => {
    const graphPage = vi.fn(async (_id: string, start: number, count: number) => page(start, count, 3));
    const { store } = connected({ graphPage });
    store.applyTabList(tabs("a"));
    await vi.waitFor(() => expect(store.graphs()["a"]?.status).toBe("ready"));
    graphPage.mockClear();

    store.applyChange({ id: "other", version: 2, parts: ["graph", "status", "sidebar"] });

    expect(graphPage).not.toHaveBeenCalled();
    expect(store.graphs()["other"]).toBeUndefined();
  });

  it("asks the backend to check the active tab only, and acts on notices rather than on the answer", async () => {
    const check = vi.fn(async (_id: string) => undefined);
    const graphPage = vi.fn(async (_id: string, start: number, count: number) => page(start, count, 3));
    const { store } = connected({ check, graphPage });
    store.applyTabList(tabs("a", "b"));
    await vi.waitFor(() => expect(store.graphs()["a"]?.status).toBe("ready"));
    graphPage.mockClear();

    await store.checkActive();

    expect(check).toHaveBeenCalledOnce();
    expect(check).toHaveBeenCalledWith("a");
    expect(graphPage).not.toHaveBeenCalled();
  });

  it("reads the changes of the worktrees again when the window returns to the foreground", async () => {
    const tree = { head: null, branch: null, missing: false, isCurrent: false, tabId: null };
    const references = async () => ({ version: 1, head: { hash: null, branch: null }, local: [], remotes: [], tags: [], stashes: [], brokenReferences: [], worktrees: [{ ...tree, path: "/a", name: "a" }, { ...tree, path: "/w", name: "w" }] });
    let count = 1;
    const worktreeChanges = vi.fn(async (_id: string) => ({ worktrees: [{ path: "/w", changedFiles: count }] }));
    const { store } = connected({ references, worktreeChanges });
    store.applyTabList(tabs("a"));
    await vi.waitFor(() => expect(store.worktreeChanges()["a"]).toEqual({ "/w": 1 }));

    count = 3;
    await store.checkActive();

    await vi.waitFor(() => expect(store.worktreeChanges()["a"]).toEqual({ "/w": 3 }));
  });

  it("runs the open search again for its text when a new snapshot of the graph arrives", async () => {
    let version = 1;
    const search = vi.fn(async (_id: string, _text: string) => ({ version, count: 1, rows: [version] }));
    const { store } = connected({ search, graphPage: async (_id, start, count) => page(start, count, 30, version) });
    store.applyTabList(tabs("a"));
    await vi.waitFor(() => expect(store.graphs()["a"]?.status).toBe("ready"));
    store.openSearch("a");
    await store.runSearch("a", "fix");
    expect(store.searches()["a"].version).toBe(1);

    version = 2;
    store.applyChange({ id: "a", version: 2, parts: ["graph"] });

    await vi.waitFor(() => expect(store.searches()["a"].version).toBe(2));
    expect(store.searches()["a"]).toMatchObject({ text: "", searched: "fix", rows: [2] });
    expect(search).toHaveBeenCalledTimes(2);
  });

  it("selects the first match for typed text and moves between matches, wrapping at the ends", async () => {
    vi.useFakeTimers();
    try {
      const { store } = connected({ search: async () => ({ version: 1, count: 3, rows: [2, 5, 9] }), lookup: async () => null });
      store.applyTabList(tabs("a"));
      await vi.waitFor(() => expect(store.graphs()["a"]?.status).toBe("ready"));
      store.openSearch("a");

      store.typeSearch("a", "fix");
      await vi.advanceTimersByTimeAsync(300);
      await vi.waitFor(() => expect(store.selections()["a"]?.index).toBe(2));
      await store.stepSearch("a", 1);
      expect(store.selections()["a"].index).toBe(5);
      await store.stepSearch("a", 1);
      await store.stepSearch("a", 1);
      expect(store.selections()["a"].index).toBe(2);
      await store.stepSearch("a", -1);
      expect(store.selections()["a"].index).toBe(9);
    } finally {
      vi.useRealTimers();
    }
  });

  it("goes to the first match only when the graph shows the snapshot of the search", async () => {
    vi.useFakeTimers();
    try {
      let graphVersion = 1;
      const search = vi.fn(async (_id: string, _text: string) => ({ version: 2, count: 2, rows: [7, 9] }));
      const { store } = connected({ search, graphPage: async (_id, start, count) => page(start, count, 30, graphVersion) });
      store.applyTabList(tabs("a"));
      await vi.waitFor(() => expect(store.graphs()["a"]?.status).toBe("ready"));
      store.openSearch("a");

      // The search answers for snapshot 2, but the graph still shows snapshot 1.
      store.typeSearch("a", "fix");
      await vi.advanceTimersByTimeAsync(300);
      await vi.waitFor(() => expect(store.searches()["a"].version).toBe(2));
      expect(store.selections()["a"]).toBeUndefined();
      await store.stepSearch("a", 1);
      expect(store.selections()["a"]).toBeUndefined();

      // Once the graph reads snapshot 2, the row numbers fit and the first match is selected.
      graphVersion = 2;
      store.applyChange({ id: "a", version: 2, parts: ["graph"] });
      await vi.waitFor(() => expect(store.selections()["a"]?.index).toBe(7));
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps the selection when nothing matches", async () => {
    vi.useFakeTimers();
    try {
      const { store } = connected({ search: async () => ({ version: 1, count: 0, rows: [] }) });
      store.applyTabList(tabs("a"));
      await vi.waitFor(() => expect(store.graphs()["a"]?.status).toBe("ready"));
      await store.selectIndex("a", 4);
      store.openSearch("a");

      store.typeSearch("a", "zzz");
      await vi.advanceTimersByTimeAsync(300);

      expect(store.searches()["a"]).toMatchObject({ searched: "zzz", count: 0 });
      expect(store.selections()["a"].index).toBe(4);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("AppStore and the file list of the selection", () => {
  const dirty = { modified: 1, added: 0, deleted: 0, hasChanges: true };

  it("reads the changes of the selected commit, of the working tree as two targets, and of a comparison from the older commit", async () => {
    const changes = vi.fn(async (_id: string, _target: unknown, _signal?: AbortSignal) => changeList([]));
    const { store } = connected({ changes, status: async () => dirty });
    store.applyTabList(tabs("a"));
    await vi.waitFor(() => expect(store.statuses()["a"]).toBeDefined());

    await store.selectIndex("a", 4);
    await vi.waitFor(() => expect(changes).toHaveBeenCalledWith("a", { kind: "commit", hash: hashOf(4) }, expect.any(AbortSignal)));

    store.selectWorkingTree("a");
    await vi.waitFor(() => expect(store.activeTargets()).toEqual([{ kind: "unstaged" }, { kind: "staged" }]));
    await vi.waitFor(() => expect(changes).toHaveBeenCalledWith("a", { kind: "staged" }, expect.any(AbortSignal)));

    await store.selectIndex("a", 2);
    await store.compareWith("a", 9);
    // The larger row index is the older commit, so it is the base.
    expect(store.activeTargets()).toEqual([{ kind: "compare", base: hashOf(9), other: hashOf(2), sinceSplit: false }]);
    store.swapComparison("a");
    expect(store.activeTargets()).toEqual([{ kind: "compare", base: hashOf(2), other: hashOf(9), sinceSplit: false }]);
  });

  /** Answers for the lists of a comparison with the files that each test lets through, and that end as a request does when aborted. */
  function heldReads() {
    const held: { base: string; signal: AbortSignal; answer: (path: string) => void }[] = [];
    const changes = vi.fn((_id: string, target: ChangeTarget, signal?: AbortSignal) => {
      if (target.kind !== "compareWorking") return Promise.resolve(changeList([]));
      return new Promise<ChangeList>((resolve, reject) => {
        held.push({ base: target.base, signal: signal!, answer: (path) => resolve(changeList([changedFile(path)])) });
        signal!.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      });
    });
    return { held, changes };
  }

  const changed = (id: string, ...parts: string[]): RepositoryChange => ({ id, version: 1, parts });
  const settle = () => new Promise((resolve) => setTimeout(resolve));

  it("lets the read of a comparison with the files show its answer while notices come, reads once more, and ends it with another base", async () => {
    const { held, changes } = heldReads();
    const { store } = connected({ changes, status: async () => dirty });
    store.applyTabList(tabs("a"));
    await vi.waitFor(() => expect(store.statuses()["a"]).toBeDefined());
    await store.selectIndex("a", 4);
    store.compareWorking("a");
    await vi.waitFor(() => expect(held).toHaveLength(1));
    const shown = () => store.activeChanges()?.parts[0]?.list?.files[0]?.path;

    // The first list is still being read.
    for (let notice = 0; notice < 3; notice++) {
      store.applyChange(changed("a", "status"));
      await settle();
    }
    expect(held).toHaveLength(1);
    expect(held[0].signal.aborted).toBe(false);
    held[0].answer("first.txt");
    await vi.waitFor(() => expect(held).toHaveLength(2));
    expect(shown()).toBe("first.txt");
    held[1].answer("second.txt");
    await settle();
    expect(shown()).toBe("second.txt");
    expect(held).toHaveLength(2);

    // Another base while a read runs: that read ends, and what follows is of the new base.
    store.applyChange(changed("a", "status"));
    await vi.waitFor(() => expect(held).toHaveLength(3));
    store.applyChange(changed("a", "status"));
    await settle();
    await store.selectIndex("a", 6);
    store.compareWorking("a");
    await vi.waitFor(() => expect(held).toHaveLength(4));
    expect(held[2].signal.aborted).toBe(true);
    expect(held[3].base).toBe(hashOf(6));
    held[3].answer("new-base.txt");
    await vi.waitFor(() => expect(held).toHaveLength(5));
    expect(held[4].base).toBe(hashOf(6));
    held[4].answer("new-base.txt");
    await settle();
    expect(held).toHaveLength(5);
  });

  it("reads a comparison with the files again after a change of the history only when the checked-out commit changed", async () => {
    let head = hashOf(0);
    const changes = vi.fn(async (_id: string, _target: ChangeTarget) => changeList([]));
    const graphPage = vi.fn(async (_id: string, start: number, count: number) => ({ ...page(start, count, 450), head: { hash: head, branch: "main" } }));
    const { store } = connected({ changes, graphPage, status: async () => dirty, lookup: async () => 4 });
    store.applyTabList(tabs("a"));
    await vi.waitFor(() => expect(store.statuses()["a"]).toBeDefined());
    await store.selectIndex("a", 4);
    store.compareWorking("a");
    const reads = () => changes.mock.calls.filter(([, target]) => target.kind === "compareWorking").length;
    await vi.waitFor(() => expect(reads()).toBe(1));

    store.applyChange(changed("a", "graph"));
    await settle();
    expect(graphPage).toHaveBeenCalledTimes(2);
    expect(reads()).toBe(1);

    head = hashOf(1);
    store.applyChange(changed("a", "graph"));
    await vi.waitFor(() => expect(reads()).toBe(2));
    await settle();
    expect(reads()).toBe(2);
  });

  it("shows the links of the working folder in the uncommitted changes, and without changes in the checked-out commit alone", async () => {
    let status = { modified: 0, added: 0, deleted: 0, hasChanges: false };
    const { store } = connected({ status: async () => status });
    store.applyTabList(tabs("a"));
    await vi.waitFor(() => expect(store.graphs()["a"]?.status).toBe("ready"));
    await vi.waitFor(() => expect(store.statuses()["a"]).toBeDefined());

    await store.selectIndex("a", 0);
    expect(store.activeShowsLinks()).toBe(true);
    await store.selectIndex("a", 4);
    expect(store.activeShowsLinks()).toBe(false);
    await store.selectIndex("a", 0);
    await store.compareWith("a", 4);
    expect(store.activeShowsLinks()).toBe(false);
    await store.selectIndex("a", 0);
    status = dirty;
    await store.loadStatus("a");
    expect(store.activeShowsLinks()).toBe(false);
    store.selectWorkingTree("a");
    expect(store.activeShowsLinks()).toBe(true);
  });

  it("forgets the lists of a tab that closes and has no targets while nothing is selected", async () => {
    const { store } = connected();
    store.applyTabList(tabs("a"));
    await vi.waitFor(() => expect(store.graphs()["a"]?.status).toBe("ready"));
    expect(store.activeTargets()).toEqual([]);

    await store.selectIndex("a", 1);
    await vi.waitFor(() => expect(store.changes()["a"]).toBeDefined());
    store.applyTabList(tabs());

    expect(store.changes()["a"]).toBeUndefined();
  });
});

describe("AppStore and All files", () => {
  const dirty = { modified: 1, added: 0, deleted: 0, hasChanges: true };

  function allFiles(overrides: Parameters<typeof fakeService>[0] = {}) {
    const references = { version: 1, head: { hash: null, branch: null }, local: [], remotes: [], tags: [], stashes: [], worktrees: [], brokenReferences: [] };
    const service = fakeService({ references: async () => references, ...overrides });
    TestBed.configureTestingModule({
      providers: [
        { provide: ApiClient, useValue: { savePreferences: async () => ({}) } },
        { provide: LiveConnection, useValue: { open: () => undefined, confirmOpenFailed: async () => undefined } },
        { provide: RepositoryService, useValue: service },
        { provide: Highlighter, useValue: { highlight: async () => null, cancel: () => undefined } },
      ],
    });
    return TestBed.inject(AppStore);
  }

  it("reads the root and the way to the changes when All files opens, and forgets them when it is left", async () => {
    const folder = vi.fn(async () => []);
    const store = allFiles({ changes: async () => changeList([changedFile("src/app/a.ts")]), folder });
    store.applyTabList(tabs("a"));
    await vi.waitFor(() => expect(store.graphs()["a"]?.status).toBe("ready"));
    await store.selectIndex("a", 3);
    await vi.waitFor(() => expect(store.changes()["a"]?.parts[0].status).toBe("ready"));
    expect(folder).not.toHaveBeenCalled();

    store.setFileListMode("all");
    await vi.waitFor(() => expect(Object.keys(store.activeFolders()?.reads ?? {}).sort()).toEqual(["", "src", "src/app"]));
    expect(folder).toHaveBeenCalledWith("a", { kind: "commit", hash: hashOf(3) }, "src/app", expect.any(AbortSignal));

    store.setFileListMode("tree");
    await vi.waitFor(() => expect(store.activeFolders()).toBeUndefined());
  });

  it("opens an unchanged file from its content, and says so after a refresh when the file has a change", async () => {
    const content = {
      kind: "text", status: "unchanged", path: "src/a.ts", oldPath: null, oldMode: "100644", newMode: "100644", kinds: "  ", lines: ["one", "two"],
      oldNoFinalNewline: false, newNoFinalNewline: false, oldSize: 8, newSize: 8, oldImage: null, newImage: null, oldTarget: null, newTarget: null,
      oldEndings: "LF", newEndings: "LF", conflicted: false, untracked: false,
    } as const;
    const fileContent = vi.fn(async () => ({ ...content, lines: [...content.lines] }));
    let changed = false;
    const store = allFiles({
      status: async () => dirty,
      changes: async () => changeList(changed ? [changedFile("src/a.ts")] : [changedFile("other.ts")]),
      folder: async () => [],
      fileContent,
      fileDiff: async () => ({ ...content, kind: "text", status: "modified", kinds: " -+", lines: ["one", "two", "three"] }),
    });
    store.applyTabList(tabs("a"));
    await vi.waitFor(() => expect(store.statuses()["a"]).toBeDefined());
    store.selectWorkingTree("a");
    await vi.waitFor(() => expect(store.changes()["a"]?.parts.every((part) => part.status === "ready")).toBe(true));

    await store.openChosenFile("a", { path: "src/a.ts", oldPath: null, status: "unchanged", unchanged: true, untracked: false, conflicted: false, group: "unstaged", target: { kind: "unstaged" } });
    expect(fileContent).toHaveBeenCalledWith("a", { kind: "unstaged" }, expect.objectContaining({ path: "src/a.ts" }), { force: false }, expect.any(AbortSignal));
    expect(store.diffs()["a"]).toMatchObject({ status: "ready", nowChanged: false });

    changed = true;
    store.applyChange({ id: "a", version: 2, parts: ["status"] });
    await vi.waitFor(() => expect(store.diffs()["a"].nowChanged).toBe(true));
    expect(fileContent).toHaveBeenCalledTimes(2);
  });
});

describe("AppStore and a repository that cannot be read", () => {
  const broken = { name: "refs/remotes/origin/HEAD", kind: "remoteHead" as const, remote: "origin", canRepair: true };
  const clean = { version: 1, head: { hash: null, branch: null }, local: [], remotes: [], tags: [], stashes: [], worktrees: [], brokenReferences: [] };

  it("keeps why the sidebar and the history failed, and Try again reads both once more", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    let failing = true;
    const references = vi.fn(async (_id: string) => (failing ? Promise.reject(new Error("fatal: Could not read 1234")) : clean));
    const graphPage = vi.fn(async (_id: string, start: number, count: number) => (failing ? Promise.reject(new Error("fatal: Could not read 1234")) : page(start, count, 3)));
    const { store } = connected({ references, graphPage });
    store.applyTabList(tabs("a"));
    await vi.waitFor(() => expect(store.activeReferenceError()).toBe("fatal: Could not read 1234"));
    await vi.waitFor(() => expect(store.graphs()["a"]?.error).toBe("fatal: Could not read 1234"));
    expect(store.graphs()["a"]?.status).toBe("failed");

    failing = false;
    store.retryRead("a");

    await vi.waitFor(() => expect(store.graphs()["a"]?.status).toBe("ready"));
    await vi.waitFor(() => expect(store.activeReferenceError()).toBeNull());
    expect(store.references()["a"]).toBeDefined();
  });

  it("lists the broken refs of the active repository, and Repair sends the name once however often it is chosen, with a busy state meanwhile", async () => {
    const references = vi.fn(async (_id: string) => ({ ...clean, brokenReferences: [broken] }));
    let finish: () => void = () => undefined;
    const repairReference = vi.fn((_id: string, _name: string) => new Promise<void>((done) => (finish = done)));
    const { store } = connected({ references, repairReference });
    store.applyTabList(tabs("a"));
    await vi.waitFor(() => expect(store.activeBrokenReferences()).toEqual([broken]));

    const first = store.repairReference("a", broken.name);
    const second = store.repairReference("a", broken.name);
    expect(store.activeRepairing()).toBe(true);
    expect(await second).toBe(false);
    finish();

    expect(await first).toBe(true);
    expect(repairReference).toHaveBeenCalledOnce();
    expect(repairReference).toHaveBeenCalledWith("a", "refs/remotes/origin/HEAD");
    expect(store.activeRepairing()).toBe(false);
    expect(store.notices()["a"]).toBeUndefined();
    // The lists are read again from the backend's notice of the write, not by the store itself.
    expect(references).toHaveBeenCalledOnce();
  });

  it("shows git's message when Repair fails, and the ref stays listed", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const references = async (_id: string) => ({ ...clean, brokenReferences: [broken] });
    const repairReference = async () => Promise.reject(new Error("fatal: Unable to create the lock file"));
    const { store } = connected({ references, repairReference });
    store.applyTabList(tabs("a"));
    await vi.waitFor(() => expect(store.activeBrokenReferences()).toEqual([broken]));

    expect(await store.repairReference("a", broken.name)).toBe(false);

    expect(store.activeNotice()).toEqual({ kind: "message", text: "fatal: Unable to create the lock file" });
    expect(store.activeBrokenReferences()).toEqual([broken]);
  });
});
