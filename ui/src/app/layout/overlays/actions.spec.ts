import { TestBed } from "@angular/core/testing";
import { Component, inject, signal } from "@angular/core";
import { AppStore } from "../../state/app.store";
import { tab } from "../../state/fake-repository-service";
import { Actions, COMMANDS, matches } from "./actions";
import { CursorTarget, Panels } from "../keyboard/panels";
import { Navigation } from "../keyboard/navigation";
import type { ChangesData, ChosenFile, FileGroup } from "../../state/with-changes";
import { FileList } from "../file-list/file-list";
import { Keys } from "../keyboard/keys";
import { KeyMap } from "./keymap";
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
    openSpecs: () => ({}), activeOpenSpec: () => null, detailsCollapsed: () => false, sidebarCollapsed: () => false,
    activeId, activeSelection: selected, activeChanges: none, activeDiff: none, activeGraph: none,
    activeComparison: none, activeStatus: none, activeChosen: none, activeWorkingTreeSelected: () => workingTree(), activeDraftRunning: () => running(), activeDraftReason: () => reason(), references: () => ({}), tabs: () => [], operations: () => ({}), integrating: () => ({}), calmMode: () => false, automaticUpdateChecks: () => true, authorPictures: () => true,
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
  const actions = TestBed.inject(Actions);
  const ids = () => actions.commands().map((action) => action.id);
  expect(ids()).toEqual(["open", "system", "light", "dark", "theme-light", "theme-dark", "calm-mode", "check-updates", "automatic-updates", "author-pictures", "draft-client", "shortcuts", "reload-keys", "open-key-file", "key-hints", "key-layout", "toggle-sidebar", "toggle-details", "toggle-panels"]);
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
    openSpecs: () => ({}), activeOpenSpec: () => null, detailsCollapsed: () => false, sidebarCollapsed: () => false,
    activeId, activeSelection: none, activeChanges: none, activeDiff: none, activeGraph: none, activeComparison: none, activeStatus: none, activeChosen: none,
    activeWorkingTreeSelected: workingTree, activeDraftRunning: running, activeDraftReason: reason, references: () => ({}), tabs: () => [], operations: () => ({}), integrating: () => ({}), calmMode: () => false, automaticUpdateChecks: () => true, authorPictures: () => true,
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
    openSpecs: () => ({}), activeOpenSpec: () => null, detailsCollapsed: () => false, sidebarCollapsed: () => false,
    activeId: () => "main", tabs: () => tabs, references, activeSelection: none, activeChanges: none, activeDiff: none, activeGraph: none, activeComparison: none,
    activeStatus: none, activeChosen: none, activeWorkingTreeSelected: () => false, activeDraftRunning: () => false, activeDraftReason: none, calmMode: () => false, operations: () => ({}), integrating: () => ({}),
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
      branchMenu: () => branchMenu, statuses: () => ({}), activeRunKind: () => null, calmMode: () => false, automaticUpdateChecks: () => true, authorPictures: () => true, activeToolbar: () => ({ buttons: { pull: { enabled: false }, push: { enabled: false } } }),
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
    await TestBed.inject(Actions).markResolved({ path: "f.txt", conflicted: true, group: "conflicted" } as never);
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
    const store = { activeId: () => "tab", tabs: () => [{ id: "tab", path: "/work/app" }], activeChanges: () => null, loadAgents: vi.fn(), askConfirmation: vi.fn(), writeFiles: vi.fn(), writes: () => ({}), notices: () => ({}) };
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
      detailsCollapsed: () => false, sidebarCollapsed: () => false,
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
    detailsCollapsed: () => false, sidebarCollapsed: () => false,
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
    openSpecs: () => ({}), activeOpenSpec: () => null, detailsCollapsed: () => false, sidebarCollapsed: () => false, operations: () => ({}),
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
    openSpecs: () => ({}), activeOpenSpec: () => null, detailsCollapsed: () => false, sidebarCollapsed: () => false, operations: () => ({}),
    activeId: () => "tab", tabs: () => [], references: () => ({ tab: refs }), askConfirmation: vi.fn(), checkoutBranch: vi.fn(), checkoutRemoteBranch: vi.fn(),
    activeSelection: none, activeChanges: none, activeDiff: none, activeGraph: none, activeComparison: none, activeStatus: none, activeChosen: none, branchMenu: none, statuses: () => ({}),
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
    openSpecs: () => ({}), activeOpenSpec: () => null, detailsCollapsed: () => false, sidebarCollapsed: () => false, operations: () => ({}),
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
      openSpecs: () => ({}), activeOpenSpec: () => null, detailsCollapsed: () => false, sidebarCollapsed: () => false, operations: () => ({}),
      activeId: () => "tab", tabs: () => [], references: () => ({ tab: references }), activeSelection: none, branchMenu: none, statuses: () => ({}), activeRunKind: () => running, activeChanges: none, activeDiff: none,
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

describe("comparing with the uncommitted changes", () => {
  const HASH = "a".repeat(40);
  const conflicted = { path: "f.txt", conflicted: true, untracked: false, group: "files", target: { kind: "compareWorking", base: HASH, sinceSplit: false } };
  const setup = (overrides: object = {}) => {
    const none = () => null;
    const store = {
      openSpecs: () => ({}), activeOpenSpec: () => null, detailsCollapsed: () => false, sidebarCollapsed: () => false,
      activeId: () => "a", tabs: () => [tab("a")], activeSelection: none, activeChanges: none, activeDiff: none, activeGraph: none, activeComparison: none,
      activeStatus: none, activeChosen: none, activeWorkingTreeSelected: () => false, activeDraftRunning: () => false, activeDraftReason: none, calmMode: () => false,
      automaticUpdateChecks: () => true, authorPictures: () => true, operations: () => ({}), integrating: () => ({}), branchMenu: none, activeRunKind: none,
      activeToolbar: () => ({ buttons: { fetch: {}, pull: {}, push: {}, updateAll: {}, branch: {}, stash: {}, pop: {} } }),
      references: () => ({ a: { head: { hash: null, branch: null }, local: [], remotes: [], tags: [], stashes: [], worktrees: [] } }),
      statuses: () => ({ a: { hasChanges: true } }), compareHashWithWorking: vi.fn(), chooseFile: vi.fn(), closeDiff: vi.fn(),
      ...overrides,
    };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }, { provide: RefActions, useValue: {} }] });
    return { store, actions: TestBed.inject(Actions) };
  };
  const rows = [
    { kind: "commit" as const, row: { kind: "commit", hash: HASH, subject: "s" } as never },
    { kind: "commit" as const, row: { kind: "stash", hash: HASH, subject: "s" } as never },
    ...["local", "remote-branch", "tag", "stash"].map((kind) => ({ kind: "reference" as const, row: { hash: HASH, title: "x", kind } })),
  ];
  const entry = (actions: Actions, target: (typeof rows)[number]) => actions.menu(target as never).find((action) => action.title === "Compare with uncommitted changes")!;

  it("is offered by the menu of a commit, a stash, a branch and a tag while the working tree has changes", () => {
    const { store, actions } = setup();
    for (const target of rows) expect(entry(actions, target).disabled).toBe(false);
    entry(actions, rows[2]).run();
    expect(store.compareHashWithWorking).toHaveBeenCalledWith("a", HASH);
  });

  it("cannot be chosen while the working tree is clean", () => {
    const { actions } = setup({ statuses: () => ({ a: { hasChanges: false } }) });
    for (const target of rows) expect(entry(actions, target).disabled).toBe(true);
  });

  it("does not offer or name a selected commit while the uncommitted changes were chosen first", () => {
    const other = "b".repeat(40);
    const overrides = {
      activeSelection: () => ({ hash: HASH, index: 0 }),
      activeGraph: () => undefined,
      references: () => ({ a: { head: { hash: other, branch: null }, local: [], remotes: [], tags: [], stashes: [], worktrees: [] } }),
    };
    const titlesOf = (working: "first" | "second") => {
      TestBed.resetTestingModule();
      const { actions } = setup({ ...overrides, activeComparison: () => ({ working }) });
      return actions.menu({ kind: "commit", row: { kind: "commit", hash: other, subject: "s" } as never }).map((action) => action.title);
    };

    expect(titlesOf("second")).toContain("Compare with selected commit");
    expect(titlesOf("first")).not.toContain("Compare with selected commit");
  });

  it("offers nothing that writes a file of the comparison, and no swap", () => {
    const { actions } = setup({ activeChosen: () => conflicted, activeComparison: () => ({ working: "second" }) });
    expect(actions.menu({ kind: "file", file: conflicted as never }).map((action) => action.id)).toEqual(["open", "open-editor", "path", "name"]);
    const commands = actions.commands().map((action) => action.id);
    for (const id of ["stage-file", "discard-file", "unstage-file", "mark-resolved", "stage-all", "discard-all", "unstage-all", "swap"]) expect(commands).not.toContain(id);
    expect(commands).toContain("open-editor");
    expect(commands).toContain("end");
  });
});

describe("the commands of the key map", () => {
  function setup(overrides: object = {}) {
    const none = () => null;
    const store = {
      openSpecs: () => ({}), activeOpenSpec: () => null, detailsCollapsed: () => false, sidebarCollapsed: () => false, overlay: () => null,
      activeId: () => "a", tabs: () => [tab("a"), tab("b")], activeSelection: none, activeChanges: none, activeDiff: signal<object | null>(null), activeGraph: none,
      activeComparison: none, activeStatus: none, activeChosen: none, activeWorkingTreeSelected: () => false, activeDraftRunning: () => false, activeDraftReason: none,
      references: () => ({}), calmMode: () => false, automaticUpdateChecks: () => true, authorPictures: () => true, diffLayout: () => "unified", ignoreWhitespace: () => false,
      operations: signal<Record<string, object>>({}), integrating: () => ({}), activeToolbar: () => ({ buttons: { fetch: { reason: "This repository has no remote." } } }),
      moveActive: vi.fn(), continueOperation: vi.fn(), abortOperation: vi.fn(), askConfirmation: vi.fn(), chooseFile: vi.fn(), closeDiff: vi.fn(),
      ...overrides,
    };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
    const actions = TestBed.inject(Actions);
    const listed = (id: string) => actions.commands().find((action) => action.id === id);
    return { store, actions, listed };
  }

  it("moves the active tab", () => {
    const { store, listed } = setup();
    listed("move-tab-left")!.run();
    listed("move-tab-right")!.run();
    expect(store.moveActive.mock.calls).toEqual([[-1], [1]]);
    expect(listed("move-tab-left")!.shortcut).toBe("Ctrl+Shift+PageUp");
  });

  it("continues a merge when nothing is conflicted, and aborts it after a question", () => {
    const { store, actions, listed } = setup();
    expect(listed("continue-operation")).toBeUndefined();
    expect(actions.command("continue-operation").unavailable).toBe("No merge or rebase can continue now.");
    store.operations.set({ a: { kind: "merge", conflicted: 0 } });
    listed("continue-operation")!.run();
    listed("abort-operation")!.run();
    expect(store.continueOperation).toHaveBeenCalledWith("a");
    expect(store.abortOperation).not.toHaveBeenCalled();
    store.askConfirmation.mock.calls[0][0].run();
    expect(store.abortOperation).toHaveBeenCalledWith("a");
  });

  it("closes the diff, goes to the next and previous file and switches the view, when the diff view is there", () => {
    const { store, actions, listed } = setup();
    for (const id of ["close-diff", "next-file", "previous-file", "toggle-layout", "toggle-markdown"]) expect(actions.command(id).unavailable).toBeTruthy();
    const controls = { ...noKeys(), markdown: signal(false), layout: vi.fn(), view: vi.fn(), back: vi.fn(), letGo: () => false, hasFile: (step: number) => step > 0, file: vi.fn() };
    actions.registerDiff(controls);
    store.activeDiff.set({ status: "ready", diff: { kind: "text" }, markdownView: "rendered" });
    listed("close-diff")!.run();
    listed("next-file")!.run();
    listed("toggle-layout")!.run();
    expect(controls.back).toHaveBeenCalledOnce();
    expect(controls.file).toHaveBeenCalledWith(1);
    expect(controls.layout).toHaveBeenCalledWith("sideBySide");
    expect(listed("previous-file")).toBeUndefined();
    expect(actions.command("previous-file").unavailable).toBe("There is no previous file.");
    controls.markdown.set(true);
    listed("toggle-markdown")!.run();
    expect(controls.view).toHaveBeenCalledWith("source");
  });

  it("goes back from a diff only after it let go of the chosen lines, which looking the command up does not do", () => {
    const { store, actions } = setup();
    const letGo = vi.fn(() => true);
    actions.registerDiff({ ...noKeys(), markdown: signal(false), layout: vi.fn(), view: vi.fn(), back: vi.fn(), letGo, hasFile: () => false, file: vi.fn() });
    store.activeDiff.set({ status: "ready", diff: { kind: "text" }, markdownView: "rendered" });
    TestBed.inject(Panels).current.set("main");
    const back = actions.command("go-back");
    expect(letGo).not.toHaveBeenCalled();
    back.run();
    expect(letGo).toHaveBeenCalledOnce();
    expect(store.closeDiff).not.toHaveBeenCalled();
  });

  it("commits from the commit box only when it can, else says the box's reason; an empty box drafts instead", () => {
    const { actions, listed } = setup();
    // The focus is in the message.
    TestBed.inject(Panels).current.set("message");
    const reason = signal<string | null>("Stage changes to commit.");
    const drafts = signal(false);
    const box = { reason, drafts, commit: vi.fn(), draft: vi.fn() };
    actions.registerCommit(box);
    expect(listed("commit")).toBeUndefined();
    // From outside the message the command goes to it, so the panel lists it as the key runs it.
    TestBed.inject(Panels).current.set("files");
    Object.assign(TestBed.inject(AppStore), { activeStatus: () => ({ hasChanges: true }), activeWorkingTreeSelected: () => true });
    expect(listed("commit")).toBeDefined();
    TestBed.inject(Panels).current.set("message");
    const refused = actions.command("commit");
    expect(refused.unavailable).toBe("Stage changes to commit.");
    refused.run();
    expect(box.commit).not.toHaveBeenCalled();
    expect(actions.copyMessage()).toBe("Stage changes to commit.");
    drafts.set(true);
    actions.command("commit").run();
    drafts.set(false);
    reason.set(null);
    listed("commit")!.run();
    expect(box.commit).toHaveBeenCalledTimes(2);
  });

  it("opens the command panel, and offers the choices of a control only where its keyboard stands on something", () => {
    const { actions, listed } = setup({ showCommands: vi.fn() });
    actions.command("command-panel").run();
    const list = document.createElement("div");
    list.dataset["part"] = "file-list";
    const marked = vi.fn();
    list.addEventListener("togglemark", marked);
    expect(actions.command("mark-file", list).unavailable).toBeTruthy();
    list.setAttribute("aria-activedescendant", "row");
    actions.command("mark-file", list).run();
    expect(marked).toHaveBeenCalledOnce();
    expect(actions.command("toggle-line", list).unavailable).toBeTruthy();
    expect(actions.command("open-menu", document.createElement("input")).unavailable).toBeTruthy();
    expect(actions.command("open-menu", list).unavailable).toBeUndefined();
    for (const id of ["command-panel", "mark-file", "toggle-line", "open-menu"]) expect(listed(id)).toBeUndefined();
  });

  it("answers for a fetch that cannot run with the toolbar's reason", () => {
    expect(setup().actions.command("fetch").unavailable).toBe("This repository has no remote.");
  });

});

describe("the key file and the key hints", () => {
  function setup(file: { entries: { command: string; keys: string[] }[]; faults: string[] }) {
    const none = () => null;
    const hints = signal(true);
    const layout = signal("default");
    const store = {
      openSpecs: () => ({}), activeOpenSpec: () => null, detailsCollapsed: () => false, sidebarCollapsed: () => false,
      keyLayout: layout, setKeyLayout: (id: string) => layout.set(id), showCommands: vi.fn(),
      activeId: () => "a", tabs: () => [tab("a")], activeSelection: none, activeChanges: none, activeDiff: none, activeGraph: none, activeComparison: none,
      activeStatus: none, activeChosen: none, activeWorkingTreeSelected: () => false, activeDraftRunning: () => false, activeDraftReason: none, references: () => ({}),
      operations: () => ({}), integrating: () => ({}), calmMode: () => false, automaticUpdateChecks: () => true, authorPictures: () => true,
      keyHints: hints, setKeyHints: vi.fn((on: boolean) => hints.set(on)), showShortcuts: vi.fn(),
      readKeyFile: vi.fn(async () => file), createKeyFile: vi.fn(async (_: { command: string; keys: string[] }[]) => ({ path: "data/keymap.json" })), openKeyFile: vi.fn(async () => {}),
    };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
    const actions = TestBed.inject(Actions);
    const map = TestBed.inject(KeyMap);
    const listed = (id: string) => actions.commands().find((action) => action.id === id)!;
    return { store, actions, map, listed };
  }

  it("reads the key file again: its keys apply in the panel and the menu, and one notice names what is wrong", async () => {
    const { actions, map, listed } = setup({ entries: [{ command: "close", keys: ["Mod+Shift+W"] }, { command: "nothing", keys: ["Mod+K"] }], faults: ["x: the key must be a text or a list of texts."] });
    await actions.loadKeys();
    expect(map.notice()).toEqual(["keymap.json: x: the key must be a text or a list of texts.", "keymap.json: nothing: there is no such command."]);
    expect(listed("close").shortcut).toBe("Mod+Shift+W");
    expect(actions.menu({ kind: "tab", tab: tab("a") }).find((action) => action.id === "close")!.shortcut).toBe("Mod+Shift+W");
    expect(listed("command-panel")).toBeUndefined();
  });

  it("lays the chosen layout under the key file, and keeps the notice of a faulty file when the layout changes", async () => {
    const { actions, map, store, listed } = setup({ entries: [{ command: "next-change", keys: ["X"] }, { command: "nothing", keys: ["Mod+K"] }], faults: [] });
    await actions.loadKeys();
    TestBed.tick();
    expect([map.key("next-change"), map.key("previous-change")]).toEqual(["X", "Mod+Up"]);
    map.notice.set([]);
    listed("key-layout").run();
    expect(store.showCommands).toHaveBeenCalledWith("keys");
    actions.layouts().find((layout) => layout.id === "left-hand")!.run();
    TestBed.tick();
    expect([map.key("next-change"), map.key("previous-change")]).toEqual(["X", "W"]);
    expect(map.notice()).toEqual(["keymap.json: nothing: there is no such command."]);
    expect(store.readKeyFile).toHaveBeenCalledOnce();
    store.setKeyLayout("from-a-newer-build");
    TestBed.tick();
    expect([map.key("previous-change"), actions.currentLayout()]).toEqual(["Mod+Up", "default"]);
  });

  it("keeps the keys and says why when the key file cannot be read, also after a change of the layout", async () => {
    const { actions, map, store } = setup({ entries: [], faults: [] });
    store.readKeyFile.mockRejectedValue(new Error("No answer."));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await actions.loadKeys();
    store.setKeyLayout("left-hand");
    TestBed.tick();
    expect(map.key("next-change")).toBe("S");
    expect(map.notice()).toEqual(["The key file could not be read. No answer."]);
  });

  it("keeps the keys of the menu with the badges turned off", () => {
    const { actions, store, listed } = setup({ entries: [], faults: [] });
    listed("key-hints").run();
    expect(store.setKeyHints).toHaveBeenCalledWith(false);
    expect(actions.menu({ kind: "tab", tab: tab("a") }).find((action) => action.id === "close")!.shortcut).toBe("Mod+W");
  });

  it("opens the shortcuts screen", () => {
    const { store, listed } = setup({ entries: [], faults: [] });
    listed("shortcuts").run();
    expect(store.showShortcuts).toHaveBeenCalledOnce();
  });

  it("makes the key file from every command with its key in use, by group, and opens it", async () => {
    const { store, map, listed } = setup({ entries: [], faults: [] });
    listed("open-key-file").run();
    await vi.waitFor(() => expect(store.openKeyFile).toHaveBeenCalled());
    const entries = store.createKeyFile.mock.calls[0][0];
    expect(entries.find((entry) => entry.command === "go-in")!.keys).toEqual(["Right", "Enter"]);
    expect(entries.find((entry) => entry.command === "go-uncommitted")!.keys).toEqual(["Mod+`"]);
    expect(entries.map((entry) => entry.command).sort()).toEqual(COMMANDS.map((command) => command.id).sort());
    expect(entries.find((entry) => entry.command === "continue-operation")).toEqual({ command: "continue-operation", keys: [], group: "Commit and Git" });
    expect(map.notice()).toEqual([]);
  });

  it("says where the key file is when it cannot be opened", async () => {
    const { store, map, listed } = setup({ entries: [], faults: [] });
    store.openKeyFile.mockRejectedValue(new Error("Opening a file is not available here."));
    vi.spyOn(console, "error").mockImplementation(() => {});
    listed("open-key-file").run();
    await vi.waitFor(() => expect(map.notice()).toEqual(["Opening a file is not available here. The key file is data/keymap.json"]));
  });
});

describe("the commands of the side panels", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  function setup(files = true) {
    const sidebar = signal(false);
    const details = signal(false);
    const flag = (value: typeof sidebar, root: string) => (collapsed: boolean) => {
      value.set(collapsed);
      document.querySelector(root)!.toggleAttribute("inert", collapsed);
    };
    const none = () => null;
    const store = {
      openSpecs: () => ({}), activeOpenSpec: () => null,
      activeId: () => "a", tabs: () => [tab("a")], activeSelection: none, activeChanges: none, activeDiff: none, activeGraph: none, activeComparison: none,
      activeStatus: () => ({ hasChanges: true }), activeChosen: none, activeWorkingTreeSelected: () => true, activeDraftRunning: () => false, activeDraftReason: none,
      references: () => ({}), operations: () => ({}), integrating: () => ({}), calmMode: () => false, automaticUpdateChecks: () => true, authorPictures: () => true,
      keyHints: () => true, keyLayout: () => "default", overlay: none, sidebarCollapsed: sidebar, detailsCollapsed: details,
      setSidebarCollapsed: flag(sidebar, "app-sidebar"), setDetailsCollapsed: flag(details, "app-details-panel"),
    };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
    document.body.innerHTML = `<app-main-view><button id="main">m</button></app-main-view>
<app-sidebar><div data-part="sidebar-tree" tabindex="0" id="sidebar"></div></app-sidebar>
<app-details-panel>${files ? '<div data-part="file-list" tabindex="0" id="files"></div>' : ""}<div data-part="commit-box"><input data-part="commit-summary" id="summary"></div></app-details-panel>`;
    const actions = TestBed.inject(Actions);
    const titles = () => actions.commands().filter((action) => action.id.startsWith("toggle-") && action.group === "View").map((action) => action.title);
    const collapsed = () => [sidebar(), details()];
    const collapse = () => actions.command("toggle-panels").run();
    return { actions, titles, collapsed, collapse };
  }

  it("are named by what they do now", () => {
    const { actions, titles, collapse } = setup();
    expect(titles()).toEqual(["Collapse sidebar", "Collapse details panel", "Collapse both panels"]);
    collapse();
    expect(titles()).toEqual(["Show sidebar", "Show details panel", "Bring the panels back"]);
    expect(actions.command("toggle-sidebar").shortcut).toBe("Mod+B");
  });

  it.each([
    ["panel-sidebar", "sidebar", [false, true]],
    ["panel-files", "files", [true, false]],
    ["panel-message", "summary", [true, false]],
    ["commit", "summary", [true, false]],
  ] as const)("open the panel of %s first", async (id, focused, state) => {
    const { actions, collapsed, collapse } = setup();
    collapse();
    actions.command(id, document.getElementById("main")).run();
    await vi.waitFor(() => expect(document.activeElement?.id).toBe(focused));
    expect(collapsed()).toEqual(state);
  });

  it("leave the panel collapsed when there is nothing in it to go to", () => {
    const { actions, collapsed, collapse } = setup(false);
    collapse();
    expect(actions.command("panel-files").unavailable).toBe("No changed files are shown.");
    expect(collapsed()).toEqual([true, true]);
  });
});

describe("the commands of the OpenSpec folder", () => {
  function setup(folder: object | null, setting: string | null = null) {
    const none = () => null;
    const activeOpenSpec = signal(folder);
    const store = {
      detailsCollapsed: () => false, sidebarCollapsed: () => false,
      activeId: () => "a", tabs: () => [tab("a")], activeSelection: none, activeChanges: () => ({ parts: [] }), activeDiff: none, activeGraph: none, activeComparison: none,
      activeStatus: none, activeChosen: none, activeWorkingTreeSelected: () => false, activeDraftRunning: () => false, activeDraftReason: none, references: () => ({}),
      operations: () => ({}), integrating: () => ({}), calmMode: () => false, automaticUpdateChecks: () => true, authorPictures: () => true,
      activeOpenSpec, openSpecs: () => ({ a: { setting, folder: activeOpenSpec() } }),
      setFileListMode: vi.fn(), askPrompt: vi.fn(), setOpenSpecPlace: vi.fn(async () => null),
    };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
    const actions = TestBed.inject(Actions);
    const listed = (id: string) => actions.commands().find((action) => action.id === id)!;
    return { store, actions, listed };
  }

  it("shows the mode by its key and from the command panel in a tab with the folder", () => {
    const { store, actions, listed } = setup({ path: "openspec" });
    actions.command("show-openspec").run();
    listed("show-openspec").run();
    expect(store.setFileListMode.mock.calls).toEqual([["openspec"], ["openspec"]]);
    expect(listed("show-openspec").unavailable).toBeUndefined();
  });

  it("is not listed in the command panel without the folder, and its key says why", () => {
    const { store, actions, listed } = setup(null);
    expect(listed("show-openspec")).toBeUndefined();
    const key = actions.command("show-openspec");
    expect(key.unavailable).toBe("This checkout has no OpenSpec folder.");
    key.run();
    expect(actions.copyMessage()).toBe("This checkout has no OpenSpec folder.");
    expect(store.setFileListMode).not.toHaveBeenCalled();
  });

  it("lists its entries after all others, with the folder and without it", () => {
    const { actions } = setup({ path: "openspec" });
    const ids = () => actions.commands().map((action) => action.id);
    expect(ids().slice(-2)).toEqual(["show-openspec", "openspec-place"]);
  });

  it("lists only the place after all others in a tab without the folder", () => {
    const { actions } = setup(null);
    const ids = actions.commands().map((action) => action.id);
    expect([ids.at(-1), ids.includes("show-openspec")]).toEqual(["openspec-place", false]);
  });

  it("asks for the place with the setting as it is, and hands what was typed to the store, also an empty text", async () => {
    const { store, listed } = setup(null, "docs/openspec");
    listed("openspec-place").run();
    const prompt = store.askPrompt.mock.calls[0][0];
    expect([prompt.title, prompt.name.value, prompt.name.optional]).toEqual(["OpenSpec folder", "docs/openspec", true]);
    await prompt.accept({ name: "plans" });
    await prompt.accept({ name: "" });
    expect(store.setOpenSpecPlace.mock.calls).toEqual([["a", "plans"], ["a", ""]]);
  });
});

describe("the command All files", () => {
  function setup(listed: boolean) {
    const none = () => null;
    const store = {
      openSpecs: () => ({}), activeOpenSpec: () => null, sidebarCollapsed: () => false, detailsCollapsed: () => false,
      activeId: () => "a", tabs: () => [tab("a")], activeSelection: none, activeChanges: () => (listed ? { parts: [] } : null), activeDiff: none, activeGraph: none, activeComparison: none,
      activeStatus: none, activeChosen: none, activeWorkingTreeSelected: () => false, activeDraftRunning: () => false, activeDraftReason: none, references: () => ({}),
      operations: () => ({}), integrating: () => ({}), calmMode: () => false, automaticUpdateChecks: () => true, authorPictures: () => true,
      setFileListMode: vi.fn(),
    };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
    const actions = TestBed.inject(Actions);
    return { store, actions, entry: () => actions.commands().find((action) => action.id === "show-all-files") };
  }

  it("shows All files by its key and from the command panel, which shows the key", () => {
    const { store, actions, entry } = setup(true);
    actions.command("show-all-files").run();
    entry()!.run();
    expect(store.setFileListMode.mock.calls).toEqual([["all"], ["all"]]);
    expect([entry()!.title, entry()!.shortcut]).toEqual(["All files", "L"]);
  });

  it("is unavailable with its reason where no file list is shown", () => {
    const { actions, entry } = setup(false);
    expect(actions.command("show-all-files").unavailable).toBe("No changed files are shown.");
    expect(entry()).toBeUndefined();
  });
});

/** The parts of the diff's controls that a test does not look at. */
const noKeys = () => ({ step: vi.fn(), scroll: vi.fn(), change: () => ({ reason: "" }), hasWholeFile: () => true, wholeFile: vi.fn(), keep: vi.fn() });

describe("the commands on the list's cursor and the commit command", () => {
  const file = (path: string, group: "unstaged" | "staged" = "unstaged") => ({ path, group, oldPath: null, status: "modified", untracked: false, conflicted: false, target: { kind: group } }) as unknown as ChosenFile;

  function setup() {
    const none = () => null;
    const wip = signal(true);
    const status = signal<{ hasChanges: boolean } | null>({ hasChanges: true });
    const store = {
      openSpecs: () => ({}), activeOpenSpec: () => null, sidebarCollapsed: () => false, detailsCollapsed: () => false,
      activeId: () => "a", tabs: () => [tab("a")], activeSelection: none, activeChanges: none, activeDiff: none, activeGraph: none, activeComparison: none,
      activeStatus: status, activeChosen: none, activeWorkingTreeSelected: wip, activeDraftRunning: () => false, activeDraftReason: none, references: () => ({}),
      operations: () => ({}), integrating: () => ({}), calmMode: () => false, automaticUpdateChecks: () => true, authorPictures: () => true,
      writeFiles: vi.fn(async () => true), askConfirmation: vi.fn(), selectWorkingTree: vi.fn(), writes: () => ({}), notices: () => ({}), keyLayout: () => "default",
    };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
    const actions = TestBed.inject(Actions);
    const panels = TestBed.inject(Panels);
    const at = signal<CursorTarget | null>({ kind: "files", group: "unstaged", files: [file("a.txt"), file("b.txt")] });
    const list = { cursorFile: () => null, toFile: vi.fn(), cursorTarget: () => at(), hold: vi.fn(), leaving: vi.fn(), wrote: vi.fn(), stayed: vi.fn(), waits: () => false };
    panels.registerList(list);
    const listed = (id: string) => actions.commands().find((action) => action.id === id);
    return { store, actions, panels, list, at, wip, status, listed };
  }

  it("stages the file that the key before went to, also when no render stood between the two keys", () => {
    const listed = ["a.txt", "b.txt"].map((path) => ({ ...file(path), added: 1, removed: 0 }));
    const groups = [{ id: "unstaged", title: "Unstaged", target: { kind: "unstaged" }, files: listed, added: 2, removed: 0 }] as unknown as FileGroup[];
    @Component({ imports: [FileList], template: '<app-file-list [groups]="groups" [chosen]="store.activeChosen()" />' })
    class Host {
      readonly store = inject(AppStore);
      readonly groups = groups;
    }
    TestBed.overrideTemplate(FileList, '<div data-part="file-list" tabindex="0"></div>');
    const { store, actions } = setup();
    const chosen = signal(file("a.txt"));
    Object.assign(store, { activeChosen: chosen, activeDiff: () => ({ status: "ready" }), writes: () => ({}), overlay: () => null, activeToolbar: () => ({ buttons: {} }) });
    actions.registerDiff({ ...noKeys(), markdown: () => false, layout: vi.fn(), view: vi.fn(), back: vi.fn(), letGo: () => false, hasFile: () => true, file: () => chosen.set(file("b.txt")) });
    const fixture = TestBed.createComponent(Host);
    document.body.append(fixture.nativeElement);
    fixture.detectChanges();
    const diff = document.body.appendChild(document.createElement("div"));
    diff.dataset["part"] = "diff";
    const stop = TestBed.inject(Keys).listen();
    const press = (target: Element, key: string, code: string, altKey = false) => target.dispatchEvent(new KeyboardEvent("keydown", { key, code, altKey, bubbles: true, cancelable: true }));

    press(diff, "ArrowDown", "ArrowDown", true);
    press(fixture.nativeElement.querySelector('[data-part="file-list"]'), " ", "Space");

    expect(store.writeFiles.mock.calls.map((call: unknown[]) => call[2])).toMatchObject([[{ path: "b.txt" }]]);
    stop();
    fixture.destroy();
    fixture.nativeElement.remove();
    diff.remove();
  });

  it("stages the whole file from the diff, and says why where it cannot", () => {
    const { store, actions, panels, list, wip } = setup();
    // The diff has the focus: there the key of a file stages the one that the diff shows.
    panels.current.set("main");
    const chosen = signal<ChosenFile | null>(file("a.txt"));
    Object.assign(store, { activeDiff: () => ({}), activeChosen: chosen, writes: () => ({}) });
    const keep = vi.fn();
    actions.registerDiff({ ...noKeys(), keep, markdown: () => false, layout: vi.fn(), view: vi.fn(), back: vi.fn(), letGo: () => false, hasFile: () => false, file: vi.fn() });
    actions.command("stage-cursor").run();
    expect(list.toFile).toHaveBeenCalled();
    expect(keep).toHaveBeenCalled();
    expect(store.writeFiles).toHaveBeenLastCalledWith("a", "stage", [file("a.txt")], "unstaged");
    chosen.set(file("a.txt", "staged"));
    actions.command("stage-cursor").run();
    expect(store.writeFiles).toHaveBeenLastCalledWith("a", "unstage", [file("a.txt", "staged")], "staged");
    chosen.set({ ...file("a.txt"), conflicted: true });
    expect(actions.command("stage-cursor").unavailable).toBe("This file is in conflict. Mark it as resolved to stage it.");
    wip.set(false);
    expect(actions.command("stage-cursor").unavailable).toBe("Open the uncommitted changes to stage.");
  });

  it("goes to the history after the last change of the working tree is discarded, and not after another one", async () => {
    const { store, actions } = setup();
    const after = vi.spyOn(TestBed.inject(Navigation), "afterDiscard").mockImplementation(() => {});
    const part = (files: ChosenFile[]) => ({ target: { kind: "unstaged" }, status: "ready", list: { files, added: 0, removed: 0 } });
    Object.assign(store, { activeChanges: () => ({ parts: [part([file("a.txt"), file("b.txt")])] }) });
    actions.writeFiles("discard", [file("a.txt")]);
    store.askConfirmation.mock.calls[0][0].run();
    await Promise.resolve();
    await Promise.resolve();
    expect(after).not.toHaveBeenCalled();
    actions.writeFiles("discard", [file("a.txt"), file("b.txt")]);
    store.askConfirmation.mock.calls[1][0].run();
    await vi.waitFor(() => expect(after).toHaveBeenCalledWith("a"));
  });

  it("opens a collapsed details panel when a key switches the mode of its list", () => {
    const { store, actions } = setup();
    const collapsed = signal(true);
    Object.assign(store, { activeChanges: () => ({ parts: [] }), setFileListMode: vi.fn(), detailsCollapsed: collapsed, setDetailsCollapsed: (next: boolean) => collapsed.set(next) });
    actions.command("show-all-files").run();
    expect([collapsed(), (store as unknown as { setFileListMode: ReturnType<typeof vi.fn> }).setFileListMode.mock.calls]).toEqual([false, [["all"]]]);
  });

  it("switches between the tree and the flat list with the cursor held", () => {
    const { store, actions, list } = setup();
    const mode = signal("path");
    Object.assign(store, { activeChanges: () => ({ parts: [] }), fileListMode: mode, setFileListMode: (next: string) => mode.set(next) });
    actions.command("toggle-tree").run();
    expect([mode(), list.hold.mock.calls.length]).toEqual(["tree", 1]);
    actions.command("toggle-tree").run();
    expect(mode()).toBe("path");
  });

  it("stages the files under the cursor, by the key's command and from the command panel alike", async () => {
    const { store, actions, list, listed } = setup();
    actions.command("stage-cursor").run();
    listed("stage-cursor")!.run();
    expect(store.writeFiles.mock.calls).toEqual(Array(2).fill(["a", "stage", [file("a.txt"), file("b.txt")], "unstaged"]));
    expect(list.hold).toHaveBeenCalledTimes(2);
    expect(list.leaving).toHaveBeenCalledWith("stage", [file("a.txt"), file("b.txt")]);
    await Promise.resolve();
    expect(list.stayed).not.toHaveBeenCalled();
  });

  it("sends nothing and says nothing while the list offers no file, and tells the list when git wrote", async () => {
    const { store, actions, list, at } = setup();
    at.set({ kind: "files", group: "unstaged", files: [] });
    for (const id of ["stage-cursor", "discard-cursor"]) actions.command(id).run();
    expect([store.writeFiles.mock.calls.length, store.askConfirmation.mock.calls.length, actions.copyMessage()]).toEqual([0, 0, ""]);
    at.set({ kind: "files", group: "unstaged", files: [file("a.txt")] });
    actions.command("stage-cursor").run();
    await vi.waitFor(() => expect(list.wrote).toHaveBeenCalled());
  });

  it("stages and unstages no group by Stage all while a file of it is being written, as its button does not", () => {
    const { store, actions } = setup();
    const writes = signal({ a: { pending: ["unstaged:a.txt"] } });
    const part = (kind: "unstaged" | "staged", path: string) => ({ target: { kind }, status: "ready", list: { files: [file(path, kind)], added: 0, removed: 0 } });
    Object.assign(store, { writes, activeChanges: () => ({ parts: [part("unstaged", "a.txt"), part("staged", "s.txt")] }) });
    actions.command("stage-all").run();
    expect(store.writeFiles).not.toHaveBeenCalled();
    // The other group is not being written.
    actions.command("unstage-all").run();
    expect(store.writeFiles).toHaveBeenCalledTimes(1);
    writes.set({ a: { pending: ["staged:s.txt"] } });
    actions.command("unstage-all").run();
    expect(store.writeFiles).toHaveBeenCalledTimes(1);
    actions.command("stage-all").run();
    expect(store.writeFiles).toHaveBeenLastCalledWith("a", "stage", [expect.objectContaining({ path: "a.txt" })], "unstaged");
  });

  it("repeats no stage of the whole file from the diff while the list waits for it", () => {
    const { store, actions, panels, list } = setup();
    panels.current.set("main");
    Object.assign(store, { activeDiff: () => ({}), activeChosen: () => file("a.txt"), writes: () => ({}) });
    list.waits = () => true;
    actions.command("stage-cursor").run();
    expect(store.writeFiles).not.toHaveBeenCalled();
  });

  it("unstages in the staged group, and tells the list when git refuses", async () => {
    const { store, actions, list, at } = setup();
    store.writeFiles.mockResolvedValue(false);
    at.set({ kind: "files", group: "staged", files: [file("a.txt", "staged")] });
    actions.command("stage-cursor").run();
    expect(store.writeFiles).toHaveBeenCalledWith("a", "unstage", [file("a.txt", "staged")], "staged");
    await vi.waitFor(() => expect(list.stayed).toHaveBeenCalled());
  });

  it("asks before it discards, and writes only after the answer", () => {
    const { store, actions, list } = setup();
    actions.command("discard-cursor").run();
    expect(store.writeFiles).not.toHaveBeenCalled();
    expect(list.leaving).not.toHaveBeenCalled();
    store.askConfirmation.mock.calls[0][0].run();
    expect(store.writeFiles).toHaveBeenCalledWith("a", "discard", [file("a.txt"), file("b.txt")], "unstaged");
  });

  it("says why it cannot run, and lists nothing then", () => {
    const { actions, at, wip, listed } = setup();
    const why = () => ["stage-cursor", "discard-cursor"].map((id) => actions.command(id).unavailable);
    at.set({ kind: "folder" });
    expect(why()).toEqual(["A folder cannot be staged or unstaged. Choose its files.", "A folder cannot be discarded. Choose its files."]);
    at.set({ kind: "conflicted" });
    expect(why()).toEqual(["This file is in conflict. Mark it as resolved to stage it.", "A file in conflict cannot be discarded."]);
    at.set({ kind: "files", group: "staged", files: [] });
    expect(why()).toEqual([undefined, "Unstage the file to discard its changes."]);
    wip.set(false);
    expect(why()).toEqual(["Open the uncommitted changes to stage.", "Open the uncommitted changes to discard."]);
    expect(listed("stage-cursor")).toBeUndefined();
  });

  it("goes to the message from outside it, and commits in it", () => {
    const { actions, panels, wip, status } = setup();
    const navigation = TestBed.inject(Navigation);
    const go = vi.spyOn(navigation, "goMessage").mockImplementation(() => {});
    const box = { reason: () => null, drafts: () => false, commit: vi.fn(), draft: vi.fn() };
    actions.registerCommit(box);
    actions.command("commit").run();
    expect([go.mock.calls.length, box.commit.mock.calls.length]).toEqual([1, 0]);
    panels.current.set("message");
    actions.command("commit").run();
    expect([go.mock.calls.length, box.commit.mock.calls.length]).toEqual([1, 1]);

    // With a commit of the history selected both keys select the uncommitted changes and go there.
    wip.set(false);
    panels.current.set("files");
    actions.command("commit").run();
    actions.command("panel-message").run();
    expect(go).toHaveBeenCalledTimes(3);
    status.set({ hasChanges: false });
    expect(actions.command("commit").unavailable).toBe("There are no changes.");
    expect(actions.command("panel-message").unavailable).toBe("There are no changes.");
  });
});

describe("ignoring untracked files and the menu of the uncommitted changes", () => {
  const changed = (path: string, overrides: Record<string, unknown> = {}) => ({ path, oldPath: null, status: "modified", untracked: false, conflicted: false, ...overrides });
  const fresh = (path: string) => changed(path, { status: "added", untracked: true });
  const lists = (unstaged: unknown[], staged: unknown[] = []) =>
    ({ key: "unstaged|staged", parts: [{ target: { kind: "unstaged" }, status: "ready", list: { files: unstaged } }, { target: { kind: "staged" }, status: "ready", list: { files: staged } }] }) as unknown as ChangesData;
  const entry = (file: ReturnType<typeof changed>, group = "unstaged") => ({ ...file, group, target: { kind: group } }) as unknown as ChosenFile;

  function setup() {
    const activeId = signal("a");
    const stash = signal(true);
    const store = {
      activeId, keyLayout: () => "default", detailsCollapsed: () => false, tabs: () => [{ id: "a", path: "/work/app" }], writes: () => ({}), activeChanges: () => null, activeSelection: () => null, statuses: () => ({}), references: () => ({}),
      activeToolbar: () => ({ buttons: { stash: { enabled: stash() } } }),
      shownWorkingChanges: vi.fn((): ChangesData | null => null), readWorkingChanges: vi.fn(async () => lists([])),
      writeFiles: vi.fn(async () => true), ignoreFiles: vi.fn(async () => true), loadAgents: vi.fn(), askConfirmation: vi.fn(),
      workingTreeSelected: (): Record<string, boolean> => ({}), activeWorkingTreeSelected: () => false, dismissWriteMessage: vi.fn(),
      notices: (): Record<string, unknown> => ({}), setNotice: vi.fn(), dismissNotice: vi.fn(),
    };
    const refs = { stash: vi.fn(), stashWithMessage: vi.fn() };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }, { provide: RefActions, useValue: refs }] });
    const actions = TestBed.inject(Actions);
    const list = { cursorFile: () => null, toFile: vi.fn(), cursorTarget: () => null, hold: vi.fn(), leaving: vi.fn(), wrote: vi.fn(), stayed: vi.fn(), waits: () => false };
    TestBed.inject(Panels).registerList(list);
    const fileMenu = (file: ChosenFile, files?: ChosenFile[]) => actions.menu({ kind: "file", file, files }).filter((action) => action.title.startsWith("Ignore"));
    const rowMenu = (changes: ChangesData | null) => actions.menu({ kind: "uncommitted", changes });
    return { activeId, stash, store, refs, actions, list, fileMenu, rowMenu };
  }

  it("offers to ignore an untracked file, its folder and its ending, as far as it has them", () => {
    const { fileMenu } = setup();
    const titles = (path: string) => fileMenu(entry(fresh(path))).map((action) => action.title);

    expect(titles("logs/app/run.log")).toEqual(["Ignore file", "Ignore folder logs/app/", "Ignore *.log"]);
    expect(titles("a.tar.gz")).toEqual(["Ignore file", "Ignore *.gz"]);
    expect(titles(".env")).toEqual(["Ignore file"]);
    expect(titles("bin/README")).toEqual(["Ignore file", "Ignore folder bin/"]);
    // A nested repository.
    expect(titles("libs/tool.v2/")).toEqual(["Ignore folder libs/tool.v2/", "Ignore folder libs/"]);
  });

  it("offers one entry for several untracked files, and none where a chosen file is tracked or not of the working tree", () => {
    const { fileMenu } = setup();
    const a = entry(fresh("a.log"));
    const b = entry(fresh("b.log"));
    const tracked = entry(changed("c.log"));

    expect(fileMenu(a, [a, b]).map((action) => action.title)).toEqual(["Ignore 2 files"]);
    expect(fileMenu(a, [a, tracked])).toEqual([]);
    expect(fileMenu(tracked)).toEqual([]);
    expect(fileMenu(entry(changed("s.log", { status: "added" }), "staged"))).toEqual([]);
    // A comparison, a commit and a stash list their files in the group "files".
    expect(fileMenu(entry(fresh("d.log"), "files"))).toEqual([]);
  });

  it("ignores what an entry names without a question, and tells the list that the files leave as discarded ones do", async () => {
    const { store, list, fileMenu } = setup();
    const file = entry(fresh("logs/run.log"));

    fileMenu(file).find((action) => action.id === "ignore-ending")!.run();
    await Promise.resolve();

    expect(store.ignoreFiles).toHaveBeenCalledWith("a", [{ path: "logs/run.log", kind: "ending" }], [file]);
    expect(list.leaving).toHaveBeenCalledWith("discard", [file]);
    expect(list.wrote).toHaveBeenCalledWith([file]);
    expect(store.askConfirmation).not.toHaveBeenCalled();
  });

  it("shows every entry of the row's menu, each unavailable when it has nothing to act on", () => {
    const { stash, rowMenu } = setup();
    const available = (changes: ChangesData | null) => rowMenu(changes).filter((action) => !action.disabled).map((action) => action.title);

    expect(rowMenu(null).map((action) => action.title)).toEqual(["Stage all", "Unstage all", "Stash changes", "Stash with a message…", "Ignore the untracked files", "Discard all"]);
    expect(available(lists([fresh("new.txt")], [changed("s.txt")]))).toHaveLength(6);
    expect(available(lists([changed("m.txt")]))).toEqual(["Stage all", "Stash changes", "Stash with a message…", "Discard all"]);
    expect(available(lists([], [changed("s.txt")]))).toEqual(["Unstage all", "Stash changes", "Stash with a message…"]);
    expect(available(lists([fresh(".gitignore")]))).toEqual(["Stage all", "Stash changes", "Stash with a message…", "Discard all"]);
    expect(available(lists([changed("c.txt", { conflicted: true })]))).toEqual(["Stash changes", "Stash with a message…"]);
    stash.set(false);
    expect(available(null)).toEqual([]);
  });

  it("reads the lists again when a commit is selected, and acts on what was read", async () => {
    const { store, refs, rowMenu } = setup();
    const run = async (id: string) => {
      rowMenu(lists([changed("old.txt")], [changed("old-staged.txt")])).find((action) => action.id === id)!.run();
      await Promise.resolve();
    };
    store.readWorkingChanges.mockResolvedValue(lists([changed("now.txt")], [changed("now-staged.txt")]));

    await run("stage-all");
    await run("unstage-all");
    await run("discard-all");
    await run("stash");
    await run("stash-message");

    expect(store.writeFiles.mock.calls.map((call: unknown[]) => [call[1], (call[2] as ChosenFile[]).map((file) => file.path)])).toEqual([["stage", ["now.txt"]], ["unstage", ["now-staged.txt"]]]);
    expect(store.askConfirmation.mock.calls[0][0]).toMatchObject({ title: "Discard changes to 1 file?", items: ["now.txt"] });
    expect([refs.stash.mock.calls.length, refs.stashWithMessage.mock.calls.length]).toEqual([1, 1]);
  });

  it("does nothing when another tab is in view by the time the lists are read", async () => {
    const { activeId, store, rowMenu } = setup();
    store.readWorkingChanges.mockResolvedValue(lists([changed("now.txt")]));

    rowMenu(lists([changed("old.txt")])).find((action) => action.id === "discard-all")!.run();
    activeId.set("b");
    await Promise.resolve();

    expect(store.askConfirmation).not.toHaveBeenCalled();
  });

  it("asks no question when the user pressed the mouse or a key while the lists were read, and still stages", async () => {
    const { store, rowMenu } = setup();
    store.readWorkingChanges.mockResolvedValue(lists([fresh("now.txt")]));
    const choose = async (id: string) => {
      rowMenu(lists([fresh("old.txt")])).find((action) => action.id === id)!.run();
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
      await Promise.resolve();
    };

    await choose("discard-all");
    await choose("ignore-untracked");
    await choose("stage-all");

    expect(store.askConfirmation).not.toHaveBeenCalled();
    expect(store.writeFiles).toHaveBeenCalledTimes(1);
  });

  it("keeps a refusal in a tab that is not in view as its notice, unless that tab shows the uncommitted lists", async () => {
    const { activeId, store, rowMenu } = setup();
    const changes = lists([changed("m.txt")]);
    store.shownWorkingChanges.mockReturnValue(changes);
    store.writeFiles.mockResolvedValue(false);
    store.writes = () => ({ a: { pending: [], message: { group: "unstaged", action: "stage", text: "index.lock exists" } } });
    const stage = async () => {
      activeId.set("a");
      const action = rowMenu(changes).find((candidate) => candidate.id === "stage-all")!;
      action.run();
      activeId.set("b");
      await new Promise((resolve) => setTimeout(resolve));
    };

    store.workingTreeSelected = () => ({ a: true });
    await stage();
    expect(store.setNotice).not.toHaveBeenCalled();

    store.workingTreeSelected = () => ({});
    await stage();
    expect(store.setNotice).toHaveBeenCalledWith("a", expect.objectContaining({ text: "Could not stage: index.lock exists" }));
    expect(store.dismissWriteMessage).toHaveBeenCalledWith("a");
  });

  it("takes the notice of a refused write away when a later write of files works, and no other notice", async () => {
    const { store, rowMenu } = setup();
    const changes = lists([changed("m.txt")]);
    store.shownWorkingChanges.mockReturnValue(changes);
    store.writes = () => ({ a: { pending: [], message: { group: "unstaged", action: "stage", text: "index.lock exists" } } });
    let notices: Record<string, unknown> = { a: { kind: "message", text: "Fetch failed." } };
    store.notices = () => notices;
    store.setNotice.mockImplementation((id: string, notice: unknown) => (notices = { [id]: notice }));
    const stage = async () => {
      rowMenu(changes).find((action) => action.id === "stage-all")!.run();
      await new Promise((resolve) => setTimeout(resolve));
    };

    await stage();
    expect(store.dismissNotice).not.toHaveBeenCalled();

    store.writeFiles.mockResolvedValueOnce(false);
    await stage();
    await stage();
    expect(store.dismissNotice).toHaveBeenCalledExactlyOnceWith("a");
  });

  it("asks about one untracked file in the singular", () => {
    const { store, rowMenu } = setup();
    const changes = lists([fresh("new.txt")]);
    store.shownWorkingChanges.mockReturnValue(changes);

    rowMenu(changes).find((action) => action.id === "ignore-untracked")!.run();

    expect(store.askConfirmation.mock.calls[0][0]).toMatchObject({
      title: "Ignore 1 untracked file?",
      lines: [".gitignore at the top of the checkout gets a line for it."],
      after: ["The file stays on the disk."],
    });
  });

  it("asks before all untracked files are ignored, with their number and names, and leaves out .gitignore", async () => {
    const { store, rowMenu } = setup();
    const names = Array.from({ length: 11 }, (_, index) => `n${index}.txt`);
    const changes = lists([changed("m.txt"), fresh(".gitignore"), ...names.map(fresh)]);
    store.shownWorkingChanges.mockReturnValue(changes);

    rowMenu(changes).find((action) => action.id === "ignore-untracked")!.run();

    const asked = store.askConfirmation.mock.calls[0][0] as { title: string; lines: string[]; items: string[]; after: string[]; defaultConfirm?: boolean; run: () => void };
    expect(asked.title).toBe("Ignore 11 untracked files?");
    expect(asked.lines).toEqual([".gitignore at the top of the checkout gets a line for each."]);
    expect(asked.defaultConfirm).toBe(true);
    expect(asked.items).toEqual([...names.slice(0, 10), "and 1 more"]);
    expect(asked.after).toEqual(["The files stay on the disk."]);
    expect(store.ignoreFiles).not.toHaveBeenCalled();
    asked.run();
    await Promise.resolve();
    expect((store.ignoreFiles.mock.calls[0] as unknown[])[1]).toEqual(names.map((path) => ({ path, kind: "file" })));
  });
});
