import { TestBed } from "@angular/core/testing";
import { signal } from "@angular/core";
import { AppStore } from "../../state/app.store";
import { tab } from "../../state/fake-repository-service";
import { Actions, matches } from "./actions";
import { RefActions } from "./ref-actions";

it("matches every word regardless of case, ranking a prefix above a word start above a substring", () => {
  const entries = ["compact overview", "other act", "Act now", "No match"].map((title) => ({ id: title, group: "Tool", title, run: () => {} }));
  expect(matches(entries, "AcT").map((entry) => entry.title)).toEqual(["Act now", "other act", "compact overview"]);
  expect(matches(entries, "NOW tool ACT")).toEqual([entries[2]]);
});

it("offers only commands that can run with the current selection and tab", () => {
  const activeId = signal<string | null>(null);
  const selected = signal<{ hash: string } | null>(null);
  const none = () => null;
  const workingTree = signal(false);
  const running = signal(false);
  const reason = signal<string | null>("Stage changes to draft a message.");
  const store = {
    activeId, activeSelection: selected, activeChanges: none, activeDiff: none, activeGraph: none,
    activeComparison: none, activeStatus: none, activeChosen: none, activeWorkingTreeSelected: () => workingTree(), activeDraftRunning: () => running(), activeDraftReason: () => reason(), references: () => ({}), tabs: () => [], calmMode: () => false, automaticUpdateChecks: () => true, authorPictures: () => true,
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
  const actions = TestBed.inject(Actions);
  const ids = () => actions.commands().map((action) => action.id);
  expect(ids()).toEqual(["open", "system", "light", "dark", "theme-light", "theme-dark", "calm-mode", "check-updates", "automatic-updates", "author-pictures", "draft-client"]);
  activeId.set("tab");
  expect(ids()).toContain("close");
  expect(ids()).toContain("draft-instructions");
  expect(ids()).not.toContain("hash");
  selected.set({ hash: "abc" });
  expect(ids()).toContain("hash");
  expect(ids()).not.toContain("swap");
});

it("offers Draft only in the working tree view while it can start, Cancel while a draft runs, and the settings always", () => {
  const activeId = signal<string | null>("tab");
  const workingTree = signal(false);
  const running = signal(false);
  const reason = signal<string | null>(null);
  const none = () => null;
  const store = {
    activeId, activeSelection: none, activeChanges: none, activeDiff: none, activeGraph: none, activeComparison: none, activeStatus: none, activeChosen: none,
    activeWorkingTreeSelected: workingTree, activeDraftRunning: running, activeDraftReason: reason, references: () => ({}), tabs: () => [], calmMode: () => false, automaticUpdateChecks: () => true, authorPictures: () => true,
    requestDraft: vi.fn(), cancelDraft: vi.fn(), showDraftSettings: vi.fn(),
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
  const actions = TestBed.inject(Actions);
  const ids = () => actions.commands().map((action) => action.id);
  expect(ids()).not.toContain("draft");
  workingTree.set(true);
  expect(ids()).toContain("draft");
  reason.set("Stage changes to draft a message.");
  expect(ids()).not.toContain("draft");
  reason.set(null);
  actions.commands().find((action) => action.id === "draft")!.run();
  expect(store.requestDraft).toHaveBeenCalledWith("tab");
  running.set(true);
  expect(ids()).not.toContain("draft");
  actions.commands().find((action) => action.id === "draft-cancel")!.run();
  expect(store.cancelDraft).toHaveBeenCalledWith("tab");
  workingTree.set(false);
  expect(ids()).toContain("draft-cancel");
  expect(ids()).not.toContain("draft");
  actions.commands().find((action) => action.id === "draft-client")!.run();
  actions.commands().find((action) => action.id === "draft-instructions")!.run();
  expect(store.showDraftSettings.mock.calls).toEqual([["client"], ["instructions"]]);
});

it("offers Remove worktree for linked worktrees only, and Clean up worktrees only when one looks finished", () => {
  const worktree = (path: string, extra: object = {}) => ({ path, name: path.slice(1), head: null, branch: null, missing: false, isCurrent: false, tabId: null, finished: null, ...extra });
  const trees = [worktree("/app"), worktree("/one", { isCurrent: true }), worktree("/gone", { missing: true })];
  const references = signal({ main: { worktrees: trees, local: [], remotes: [], tags: [], stashes: [], head: { hash: null, branch: null } } });
  const tabs = [tab("main", { path: "/app", isMain: true, mainPath: "/app" }), tab("one", { path: "/one", mainPath: "/app", isMain: false })];
  const none = () => null;
  const store = {
    activeId: () => "main", tabs: () => tabs, references, activeSelection: none, activeChanges: none, activeDiff: none, activeGraph: none, activeComparison: none,
    activeStatus: none, activeChosen: none, activeWorkingTreeSelected: () => false, activeDraftRunning: () => false, activeDraftReason: none, calmMode: () => false,
    automaticUpdateChecks: () => true, authorPictures: () => true, activeRunKind: none, branchMenu: none,
    activeToolbar: () => ({ buttons: { fetch: {}, pull: {}, push: {}, updateAll: {}, branch: {}, stash: {}, pop: {} } }),
    askRemoval: vi.fn(), showCleanup: vi.fn(),
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
  const actions = TestBed.inject(Actions);
  const titles = (list: { title: string }[]) => list.map((action) => action.title);
  const row = (at: number) => actions.menu({ kind: "reference", row: { hash: null, title: trees[at].path, kind: "worktree", worktree: trees[at] } });

  expect(titles(row(0))).not.toContain("Remove worktree");
  expect(titles(row(1))).toContain("Remove worktree");
  expect(titles(row(2))).toEqual(["Copy full path", "Forget worktree"]);
  expect(titles(actions.menu({ kind: "tab", tab: tabs[0] }))).not.toContain("Remove worktree");
  actions.menu({ kind: "tab", tab: tabs[1] }).find((action) => action.title === "Remove worktree")!.run();
  expect(store.askRemoval).toHaveBeenLastCalledWith("one", "/one");
  expect(titles(actions.commands()).filter((title) => /(Remove|Forget) worktree|Clean up/.test(title))).toEqual(["Remove worktree one", "Forget worktree gone"]);

  references.set({ main: { ...references().main, worktrees: [trees[0], { ...trees[1], finished: "merged" as never }] } });
  actions.commands().find((action) => action.title.startsWith("Clean up worktrees of"))!.run();
  expect(store.showCleanup).toHaveBeenCalledWith("main");
});

describe("integration menus", () => {
  const choice = (overrides: Record<string, unknown> = {}) => ({ available: true, branch: "main", checkedOutHere: true, worktree: null, ...overrides });
  const options = (overrides: Record<string, unknown> = {}) => ({
    source: "feature", sourceHash: "a", sourceIsRemote: false, target: "main", targetHash: "b", targetIsRemote: false, contained: false, canFastForward: true,
    pushedCommits: 0, sourceCommits: 2, targetCommits: 0, sourceMerges: 0, keptCommits: 0, forcePush: false, fastForward: choice(), merge: choice(), rebase: choice({ branch: "feature", checkedOutHere: false }), ...overrides,
  });
  const setup = (branchMenu: unknown = null) => {
    const refs = { integrate: vi.fn(), integrateWithHead: vi.fn() };
    const feature = { name: "feature", targetHash: "a".repeat(40), isHead: false, upstream: null, ahead: 0, behind: 0, upstreamGone: false };
    const store = {
      activeId: () => "tab", references: () => ({ tab: { head: { hash: "b", branch: "main" }, local: [feature], remotes: [], tags: [], stashes: [], worktrees: [], brokenReferences: [] } }), activeSelection: () => null,
      branchMenu: () => branchMenu, activeRunKind: () => null, calmMode: () => false, automaticUpdateChecks: () => true, authorPictures: () => true, activeToolbar: () => ({ buttons: { pull: { enabled: false }, push: { enabled: false } } }),
    };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }, { provide: RefActions, useValue: refs }] });
    return { actions: TestBed.inject(Actions), refs };
  };

  it("names both branches and the direction in the drop menu, and says which branch is checked out first", () => {
    const { actions, refs } = setup();
    const entries = actions.menu({ kind: "drop", tab: "tab", options: options() as never });
    expect(entries.map((entry) => entry.title)).toEqual([
      "Fast-forward main to feature",
      "Merge feature into main",
      "Rebase feature onto main (feature will be checked out first)",
    ]);
    // A fast-forward needs no checkout and speaks of none.
    expect(actions.menu({ kind: "drop", tab: "tab", options: options({ fastForward: choice({ checkedOutHere: false }) }) as never })[0].title).toBe("Fast-forward main to feature");
    // Each entry that can run has its picture and sentence; the picture of now has both branches.
    expect(entries.every((entry) => entry.picture && entry.detail)).toBe(true);
    expect(actions.now({ kind: "drop", tab: "tab", options: options() as never })).toMatchObject({ top: { name: "main", count: 0 }, bottom: { name: "feature", count: 2 }, action: "now" });
    entries[1].run();
    expect(refs.integrate).toHaveBeenCalledWith(expect.objectContaining({ source: "feature", target: "main" }), "merge", "tab");
  });

  it("leaves out what cannot run, names the worktree that holds a branch, and says when the branches are together", () => {
    const { actions } = setup();
    const holder = { path: "C:/repos/main-wt", name: "main-wt", tabId: null };
    const held = actions.menu({ kind: "drop", tab: "tab", options: options({ fastForward: choice({ available: false, branch: null }), merge: choice({ checkedOutHere: false, worktree: holder }), rebase: choice({ available: false, branch: null }) }) as never });
    expect(held.map((entry) => [entry.title, !!entry.disabled, !!entry.attached])).toEqual([
      ["Merge feature into main", true, false],
      ["Open worktree main-wt", false, true],
    ]);
    // It shows what it would do, as an entry that can run does, and says why it cannot.
    expect(held[0]).toMatchObject({ unavailable: "main is checked out in worktree main-wt.", picture: { action: "merge" }, detail: expect.stringContaining("main") });
    // Two entries that need the same worktree are followed by one way to open it; a rebase that needs another has its own.
    const other = { path: "C:/repos/feature-wt", name: "feature-wt", tabId: null };
    const both = actions.menu({ kind: "drop", tab: "tab", options: options({ fastForward: choice({ worktree: holder }), merge: choice({ worktree: holder }), rebase: choice({ branch: "feature", worktree: other }), pushedCommits: 1, forcePush: true, keptCommits: 0, sourceCommits: 2, targetCommits: 1 }) as never });
    expect(both.map((entry) => entry.title)).toEqual(["Fast-forward main to feature", "Merge feature into main", "Open worktree main-wt", "Rebase feature onto main", "Open worktree feature-wt"]);
    expect(both[3].unavailable).toBe("feature is checked out in worktree feature-wt.");
    expect(both[3].detail).toContain("1 of them is already on a remote, so feature will need a force push.");
    const together = actions.menu({ kind: "drop", tab: "tab", options: options({ contained: true, fastForward: choice({ available: false }), merge: choice({ available: false }), rebase: choice({ available: false }) }) as never });
    expect(together.map((entry) => [entry.title, !!entry.disabled])).toEqual([["feature and main are already together", true]]);
  });

  it("adds merge, rebase and fast-forward to the menu of another branch once the backend has answered", () => {
    const read = { id: "tab", name: "feature", head: "main", intoHead: options(), headOnto: options({ source: "main", target: "feature" }) };
    TestBed.resetTestingModule();
    const { actions } = setup(read);
    const titles = (menu: ReturnType<Actions["menu"]>) => menu.map((entry) => entry.title);
    const row = { hash: "a".repeat(40), title: "feature", kind: "local" };
    const menu = actions.menu({ kind: "reference", row });
    expect(titles(menu).filter((title) => /main/.test(title))).toEqual(["Merge feature into main", "Rebase main onto feature", "Fast-forward main to feature"]);
    expect(titles(menu)).toContain("What is the difference?");
    // Before the answer, and for another branch than the one that was read, there are none.
    TestBed.resetTestingModule();
    expect(titles(setup().actions.menu({ kind: "reference", row })).filter((title) => /main/.test(title))).toEqual([]);
  });
});

describe("marking a conflicted file resolved", () => {
  const ask = async (markers: boolean, text: string) => {
    const store = { activeId: () => "tab", markResolved: vi.fn(async () => ({ ask: text, markers })), askConfirmation: vi.fn() };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }, { provide: RefActions, useValue: {} }] });
    await TestBed.inject(Actions).markResolved({ path: "f.txt", conflicted: true } as never);
    return store.askConfirmation.mock.calls[0][0] as { title: string; lines: string[] };
  };

  it("asks about conflict markers with its own title and words, and about an unreadable file with the backend's words", async () => {
    const markers = await ask(true, "The file still contains conflict markers.");
    expect(markers.title).toBe("f.txt still has conflict markers");
    expect(markers.lines[0]).toContain("<<<<<<<");
    TestBed.resetTestingModule();
    // The question follows the flag, not the first words of the message.
    const unreadable = await ask(false, "Access was denied. Mark it resolved anyway, or look at it first.");
    expect(unreadable.title).toBe("f.txt could not be read");
    expect(unreadable.lines).toEqual(["Access was denied. Mark it resolved anyway, or look at it first."]);
  });
});

describe("Discard all", () => {
  const entry = (path: string, untracked = false, overrides: Record<string, unknown> = {}) => ({ path, untracked, conflicted: false, group: "unstaged", unchanged: false, ...overrides });
  const setup = () => {
    const store = { activeId: () => "tab", tabs: () => [{ id: "tab", path: "/work/app" }], loadAgents: vi.fn(), askConfirmation: vi.fn(), writeFiles: vi.fn() };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }, { provide: RefActions, useValue: {} }] });
    return { store, actions: TestBed.inject(Actions) };
  };
  const question = (store: ReturnType<typeof setup>["store"]) => store.askConfirmation.mock.calls[0][0] as { title: string; lines: string[]; items: string[]; after: string[]; confirm: string; run: () => void };

  it("gives the number, lists ten files (the new ones first, marked) and then how many more, and says it cannot be undone", () => {
    const { store, actions } = setup();
    const files = [...Array.from({ length: 12 }, (_, index) => entry(`m${index}.txt`)), entry("fresh.txt", true)];

    actions.discardAll(files as never);

    const asked = question(store);
    expect(asked.title).toBe("Discard changes to 13 files?");
    expect(asked.lines).toContain("1 new file will be deleted permanently.");
    expect(asked.items).toHaveLength(11);
    expect(asked.items[0]).toBe("fresh.txt (new file, will be deleted)");
    expect(asked.items[1]).toBe("m0.txt");
    expect(asked.items[10]).toBe("and 3 more");
    expect(asked.after.join(" ")).toContain("cannot be undone");
    expect(asked.confirm).toBe("Discard all");
    // The list of agents is read again, and the question names the worktree that it acts in.
    expect(store.loadAgents).toHaveBeenCalledOnce();
    expect((asked as { agentsIn?: string }).agentsIn).toBe("/work/app");
    expect(store.writeFiles).not.toHaveBeenCalled();
  });

  it("lists every file when there are ten or fewer, with no line about new files when none is new", () => {
    const { store, actions } = setup();

    actions.discardAll([entry("a.txt"), entry("b.txt")] as never);

    const asked = question(store);
    expect(asked.items).toEqual(["a.txt", "b.txt"]);
    expect(asked.lines.join(" ")).not.toContain("new file");
  });

  it("discards the same files in one write when confirmed, and leaves out conflicted and staged entries", () => {
    const { store, actions } = setup();

    actions.discardAll([entry("a.txt"), entry("c.txt", false, { conflicted: true }), entry("s.txt", false, { group: "staged" })] as never);
    question(store).run();

    expect(store.writeFiles).toHaveBeenCalledTimes(1);
    const [id, action, files, group] = store.writeFiles.mock.calls[0] as [string, string, { path: string }[], string];
    expect([id, action, group]).toEqual(["tab", "discard", "unstaged"]);
    expect(files.map((file) => file.path)).toEqual(["a.txt"]);
  });

  it("asks nothing when there is nothing to discard", () => {
    const { store, actions } = setup();

    actions.discardAll([entry("c.txt", false, { conflicted: true })] as never);

    expect(store.askConfirmation).not.toHaveBeenCalled();
  });
});

describe("update commands", () => {
  it("offers Check for updates, which opens the panel and asks, and the automatic-check switch", () => {
    const none = () => null;
    const store = {
      activeId: none, activeSelection: none, activeChanges: none, activeDiff: none, activeGraph: none,
      activeComparison: none, activeStatus: none, activeChosen: none, activeWorkingTreeSelected: () => false, activeDraftRunning: () => false,
      activeDraftReason: () => null, references: () => ({}), tabs: () => [], calmMode: () => false, automaticUpdateChecks: () => true, authorPictures: () => true,
      showUpdates: vi.fn(), checkForUpdates: vi.fn(), setAutomaticUpdateChecks: vi.fn(),
    };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
    const commands = TestBed.inject(Actions).commands();

    commands.find((action) => action.id === "check-updates")!.run();
    expect(store.showUpdates).toHaveBeenCalled();
    expect(store.checkForUpdates).toHaveBeenCalled();
    const automatic = commands.find((action) => action.id === "automatic-updates")!;
    expect(automatic.title).toBe("Turn automatic update checks off");
    automatic.run();
    expect(store.setAutomaticUpdateChecks).toHaveBeenCalledWith(false);
  });
});

it("offers the author pictures switch, titled for what it does in each state", () => {
  const authorPictures = signal(true);
  const none = () => null;
  const store = {
    activeId: none, activeSelection: none, activeChanges: none, activeDiff: none, activeGraph: none,
    activeComparison: none, activeStatus: none, activeChosen: none, activeWorkingTreeSelected: () => false, activeDraftRunning: () => false,
    activeDraftReason: () => null, references: () => ({}), tabs: () => [], calmMode: () => false, automaticUpdateChecks: () => true,
    authorPictures, showAuthorPictures: vi.fn(),
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
  const actions = TestBed.inject(Actions);
  const command = () => actions.commands().find((action) => action.id === "author-pictures")!;

  expect(command().title).toBe("Show author initials instead of pictures");
  command().run();
  expect(store.showAuthorPictures).toHaveBeenLastCalledWith(false);
  authorPictures.set(false);
  expect(command().title).toBe("Show author pictures");
  command().run();
  expect(store.showAuthorPictures).toHaveBeenLastCalledWith(true);
});

it("names the project and the worktree of a tab of a group, and offers Open main worktree only for a removed worktree that has one", () => {
  const removed = tab("one", { name: "Project-ABC-101", group: "g", groupName: "Project", shortName: "ABC-101", isMain: false, state: "removed", canOpenMain: true });
  const tabs = signal([tab("main", { name: "Project", group: "g", groupName: "Project", shortName: "Main" }), removed]);
  const none = () => null;
  const store = {
    activeId: () => "one", tabs, activeSelection: none, activeChanges: none, activeDiff: none, activeGraph: none, activeComparison: none, activeStatus: none, activeChosen: none,
    activeWorkingTreeSelected: () => false, activeDraftRunning: () => false, activeDraftReason: () => "no", references: () => ({}), calmMode: () => false, automaticUpdateChecks: () => true, authorPictures: () => true,
    openMain: vi.fn(), unopened: none, syncRuns: () => ({}),
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
  const actions = TestBed.inject(Actions);
  const titles = () => actions.commands().filter((action) => ["Repository", "Tab"].includes(action.group)).map((action) => action.title);

  expect(titles()).toEqual(expect.arrayContaining(["Open main worktree", "Close tab ABC-101 of Project", "Main of Project", "ABC-101 of Project"]));
  actions.commands().find((action) => action.id === "open-main")!.run();
  expect(store.openMain).toHaveBeenCalledWith("one");

  tabs.set([{ ...removed, canOpenMain: false }]);
  expect(titles()).not.toContain("Open main worktree");
});

it("asks about a branch that another worktree holds from the command panel, the menus and the list of a commit's branches", () => {
  const held = { name: "held", targetHash: "a".repeat(40), isHead: false, upstream: "origin/held", ahead: 0, behind: 0, upstreamGone: false };
  const refs = {
    head: { hash: "b", branch: "main" }, local: [held], tags: [], stashes: [], brokenReferences: [],
    remotes: [{ name: "origin", branches: [{ name: "held", fullName: "origin/held", targetHash: held.targetHash }] }],
    worktrees: [{ path: "C:/work/app-held", name: "app-held", head: held.targetHash, branch: "held", missing: false, isCurrent: false, tabId: null }],
  };
  const none = () => null;
  const off = { enabled: false };
  const store = {
    activeId: () => "tab", tabs: () => [], references: () => ({ tab: refs }), askConfirmation: vi.fn(), checkoutBranch: vi.fn(), checkoutRemoteBranch: vi.fn(),
    activeSelection: none, activeChanges: none, activeDiff: none, activeGraph: none, activeComparison: none, activeStatus: none, activeChosen: none, branchMenu: none,
    activeWorkingTreeSelected: () => false, activeDraftRunning: () => false, activeDraftReason: () => "no", calmMode: () => false, automaticUpdateChecks: () => true, authorPictures: () => true,
    activeRunKind: () => null, activeToolbar: () => ({ buttons: { fetch: off, updateAll: off, pull: off, push: off, branch: off, stash: off, pop: off } }),
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
  const actions = TestBed.inject(Actions);
  const routes = [
    ...actions.commands().filter((action) => action.group === "Check out"),
    actions.menu({ kind: "reference", row: { kind: "local", title: "held", hash: held.targetHash } }).find((action) => action.id === "checkout")!,
    actions.menu({ kind: "reference", row: { kind: "remote-branch", title: "origin/held", hash: held.targetHash } }).find((action) => action.id === "checkout")!,
    ...actions.menu({ kind: "branches", hash: held.targetHash, names: ["held"] }),
  ];
  expect(routes.map((action) => action.title)).toEqual(["Check out held", "Check out origin/held", "Check out", "Check out", "Check out held"]);

  for (const route of routes) route.run();

  expect(store.askConfirmation).toHaveBeenCalledTimes(routes.length);
  expect(store.checkoutBranch).not.toHaveBeenCalled();
  expect(store.checkoutRemoteBranch).not.toHaveBeenCalled();
});

describe("the menu of a group", () => {
  const member = (id: string, overrides: Parameters<typeof tab>[1] = {}) =>
    tab(id, { group: "g", groupName: "Project", isMain: false, groupColor: 2, mainPath: "C:/repos/Project", ...overrides });
  const setup = (tabs: ReturnType<typeof tab>[], activeId = "other", unopened: number | null = 1) => {
    const store = {
      tabs: () => tabs, activeId: () => activeId, unopened: () => (unopened === null ? null : { group: "g", count: unopened }),
      syncRuns: () => ({}), references: () => ({}), setGroupColor: vi.fn(), openWorktrees: vi.fn(), fetchGroup: vi.fn(), closeTabs: vi.fn(), askConfirmation: vi.fn(),
    };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
    const menu = () => TestBed.inject(Actions).menu({ kind: "group", key: "g" });
    const choose = (id: string) => menu().find((action) => action.id === id)!.run();
    return { store, menu, choose };
  };
  const titles = (actions: { title: string; disabled?: boolean }[]) => actions.map((action) => (action.disabled ? `(${action.title})` : action.title));

  it("has its entries in order, with the two that close some tabs only when there are such tabs", () => {
    const { menu } = setup([member("main", { isMain: true }), member("one"), member("gone", { state: "removed" })]);
    expect(titles(menu())).toEqual(["Color", "Rename project", "New worktree", "Open all worktrees", "Fetch", "Copy project path", "Close removed worktrees", "Close all but Main", "Close group"]);
    const colors = menu()[0].choices!;
    expect(colors.map((color) => color.title)).toEqual(["Blue", "Orange", "Green", "Purple", "Yellow", "Pink", "Teal", "Indigo"]);
    expect(colors.map((color) => color.current)).toEqual([false, false, true, false, false, false, false, false]);
  });

  it("disables Open all worktrees when none is left and Fetch when no tab can be read, and has no Close all but Main without Main", () => {
    const { menu } = setup([member("gone", { state: "removed" })], "other", 0);
    expect(titles(menu())).toEqual(["Color", "Rename project", "(New worktree)", "(Open all worktrees)", "(Fetch)", "Copy project path", "Close removed worktrees", "Close group"]);
  });

  it("fetches in the active tab of the project, else in its first ready one", () => {
    const active = setup([member("main", { isMain: true }), member("one")], "one");
    active.choose("group-fetch");
    expect(active.store.fetchGroup).toHaveBeenCalledWith("one", "Project");
    TestBed.resetTestingModule();
    const other = setup([member("gone", { state: "removed" }), member("one"), tab("other")]);
    other.choose("group-fetch");
    expect(other.store.fetchGroup).toHaveBeenCalledWith("one", "Project");
  });

  it("asks one question that names the project and the number of tabs, and closes removed worktrees without one", () => {
    const { store, choose } = setup([member("main", { isMain: true }), member("one"), member("gone", { state: "removed" }), tab("other")]);
    choose("close-removed");
    expect(store.closeTabs).toHaveBeenLastCalledWith(["gone"]);
    expect(store.askConfirmation).not.toHaveBeenCalled();

    choose("close-group");
    choose("close-others");
    expect(store.askConfirmation.mock.calls.map(([question]) => question.title)).toEqual(["Close 3 tabs of Project?", "Close 2 tabs of Project?"]);
    expect(store.closeTabs).toHaveBeenCalledTimes(1);
    store.askConfirmation.mock.calls[1][0].run();
    expect(store.closeTabs).toHaveBeenLastCalledWith(["one", "gone"]);
  });
});

describe("the color of a single tab", () => {
  const setup = (only: ReturnType<typeof tab>) => {
    const store = { tabs: () => [only], activeId: () => only.id, setGroupColor: vi.fn(), askClose: vi.fn() };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
    const menu = () => TestBed.inject(Actions).menu({ kind: "tab", tab: only });
    return { store, menu };
  };
  const titles = (actions: readonly { title: string }[]) => actions.map((action) => action.title);

  it("offers the eight colors and No color above the other entries, and marks the choice in use", () => {
    const { store, menu } = setup(tab("one", { mainPath: "C:/repos/one", groupColor: 3 }));
    expect(titles(menu())).toEqual(["Color", "Rename tab", "Close tab", "Copy full path", "New worktree"]);
    const choices = menu()[0].choices!;
    expect(titles(choices)).toEqual(["Blue", "Orange", "Green", "Purple", "Yellow", "Pink", "Teal", "Indigo", "No color"]);
    expect(choices.map((choice) => choice.current)).toEqual([false, false, false, true, false, false, false, false, false]);

    choices[0].run();
    choices[8].run();
    expect(store.setGroupColor.mock.calls).toEqual([["one", 0], ["one", null]]);
  });

  it("marks No color on a tab without a color", () => {
    const { menu } = setup(tab("one", { mainPath: "C:/repos/one" }));
    expect(menu()[0].choices!.filter((choice) => choice.current).map((choice) => choice.title)).toEqual(["No color"]);
  });

  it("offers no colors when the repository is not known, and none in the menu of a tab of a group", () => {
    expect(titles(setup(tab("gone", { state: "missing" })).menu())).toEqual(["Close tab", "Copy full path"]);
    TestBed.resetTestingModule();
    expect(titles(setup(tab("one", { group: "g", mainPath: "C:/repos/one", groupColor: 1 })).menu())).toEqual(["Rename tab", "Close tab", "Copy full path", "New worktree"]);
  });
});

it("offers Rename with the name in the command panel, sends a single tab to the project, and finds a renamed tab by its folder", () => {
  const single = tab("shop", { name: "website", shortName: "Shop", renamed: true, mainPath: "C:/repos/website" });
  const member = tab("one", { name: "ABC-101", group: "g", groupName: "Project", shortName: "Login page", renamed: true, mainPath: "C:/repos/Project" });
  const tabs = signal([single, member]);
  const activeId = signal("one");
  const none = () => null;
  const store = {
    activeId, tabs, activeSelection: none, activeChanges: none, activeDiff: none, activeGraph: none, activeComparison: none, activeStatus: none, activeChosen: none,
    activeWorkingTreeSelected: () => false, activeDraftRunning: () => false, activeDraftReason: () => "no", references: () => ({}), calmMode: () => false, automaticUpdateChecks: () => true, authorPictures: () => true,
    unopened: none, syncRuns: () => ({}), askRename: vi.fn(),
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
  const actions = TestBed.inject(Actions);
  const titles = () => actions.commands().map((action) => action.title);
  const run = (title: string) => actions.commands().find((action) => action.title === title)!.run();

  expect(titles()).toEqual(expect.arrayContaining(["Shop · website", "Login page of Project · ABC-101", "Close tab Login page of Project"]));
  run("Rename tab Login page of Project");
  run("Rename project Project");
  activeId.set("shop");
  run("Rename tab Shop");

  expect(store.askRename.mock.calls).toEqual([[{ id: "one", scope: "tab" }], [{ id: "one", scope: "project" }], [{ id: "shop", scope: "project" }]]);
});

describe("updating a branch that is not checked out", () => {
  const local = (name: string, extra: object = {}) => ({ name, targetHash: "a".repeat(40), isHead: false, upstream: `origin/${name}`, ahead: 0, behind: 1, upstreamGone: false, ...extra });
  const tree = { path: "C:/work/app-held", name: "app-held", head: "a".repeat(40), branch: "held", missing: false, isCurrent: false, tabId: null };
  const setup = (running: object | null = null) => {
    const refs = { pull: vi.fn(), push: vi.fn(), checkoutAndPull: vi.fn(), updateAll: vi.fn() };
    const references = {
      head: { hash: "b", branch: "main" }, local: [local("main", { isHead: true }), local("free"), local("held"), local("gone", { upstreamGone: true })],
      remotes: [{ name: "origin", branches: [] }], tags: [], stashes: [], worktrees: [tree], brokenReferences: [],
    };
    const off = { enabled: false };
    const none = () => null;
    const store = {
      activeId: () => "tab", tabs: () => [], references: () => ({ tab: references }), activeSelection: none, branchMenu: none, activeRunKind: () => running, activeChanges: none, activeDiff: none,
      activeGraph: none, activeComparison: none, activeStatus: none, activeChosen: none, activeWorkingTreeSelected: () => false, activeDraftRunning: () => false, activeDraftReason: () => "no",
      calmMode: () => false, automaticUpdateChecks: () => true, authorPictures: () => true,
      activeToolbar: () => ({ buttons: { fetch: off, pull: off, updateAll: { enabled: !running }, push: off, branch: off, stash: off, pop: off } }),
    };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }, { provide: RefActions, useValue: refs }] });
    const actions = TestBed.inject(Actions);
    const menu = (title: string) => actions.menu({ kind: "reference", row: { kind: "local", title, hash: "a".repeat(40) } });
    return { actions, refs, menu };
  };
  const ownTitles = (entries: { title: string }[]) => entries.map((entry) => entry.title).filter((title) => /^(Check out|Pull|Push|Delete)/.test(title));

  it("offers Check out and pull, Pull and Push by what the branch has, names the worktree that holds it, and keeps Delete last", () => {
    const { menu, refs } = setup();
    expect(ownTitles(menu("free"))).toEqual(["Check out", "Check out and pull", "Pull", "Push", "Delete"]);
    expect(ownTitles(menu("held"))).toEqual(["Check out", "Pull in worktree app-held", "Push", "Delete"]);
    expect(ownTitles(menu("gone"))).toEqual(["Check out", "Push", "Delete"]);
    expect(menu("free").at(-1)!.title).toBe("Delete");
    menu("free").find((entry) => entry.title === "Pull")!.run();
    expect(refs.pull).toHaveBeenCalledWith("free");
  });

  it("names the branch in the command panel, with Update all branches", () => {
    const { actions } = setup();
    const titles = actions.commands().filter((action) => action.group === "Sync").map((action) => action.title);
    expect(titles).toEqual(["Update all branches", "Check out and pull free", "Pull free", "Push free", "Pull held in worktree app-held", "Push held", "Push gone"]);
  });

  it("offers none of it while network work runs", () => {
    const { actions, menu } = setup({ kind: "fetch" });
    expect(ownTitles(menu("free"))).toEqual(["Check out", "Delete"]);
    expect(actions.commands().filter((action) => action.group === "Sync")).toEqual([]);
  });
});
