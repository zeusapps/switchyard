import { TestBed } from "@angular/core/testing";
import { signal } from "@angular/core";
import { AppStore } from "../../state/app.store";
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
    activeComparison: none, activeStatus: none, activeChosen: none, activeWorkingTreeSelected: () => workingTree(), activeDraftRunning: () => running(), activeDraftReason: () => reason(), references: () => ({}), tabs: () => [], calmMode: () => false,
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
  const actions = TestBed.inject(Actions);
  const ids = () => actions.commands().map((action) => action.id);
  expect(ids()).toEqual(["open", "system", "light", "dark", "theme-light", "theme-dark", "calm-mode", "draft-client"]);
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
    activeWorkingTreeSelected: workingTree, activeDraftRunning: running, activeDraftReason: reason, references: () => ({}), tabs: () => [], calmMode: () => false,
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

describe("integration menus", () => {
  const choice = (overrides: Record<string, unknown> = {}) => ({ available: true, branch: "main", checkedOutHere: true, worktree: null, ...overrides });
  const options = (overrides: Record<string, unknown> = {}) => ({
    source: "feature", sourceHash: "a", sourceIsRemote: false, target: "main", targetHash: "b", targetIsRemote: false, contained: false, canFastForward: true,
    pushedCommits: 0, fastForward: choice(), merge: choice(), rebase: choice({ branch: "feature", checkedOutHere: false }), ...overrides,
  });
  const setup = (branchMenu: unknown = null) => {
    const refs = { integrate: vi.fn(), integrateWithHead: vi.fn() };
    const feature = { name: "feature", targetHash: "a".repeat(40), isHead: false, upstream: null, ahead: 0, behind: 0, upstreamGone: false };
    const store = {
      activeId: () => "tab", references: () => ({ tab: { head: { hash: "b", branch: "main" }, local: [feature], remotes: [], tags: [], stashes: [], worktrees: [] } }), activeSelection: () => null,
      branchMenu: () => branchMenu, calmMode: () => false, activeToolbar: () => ({ buttons: { pull: { enabled: false }, push: { enabled: false } } }),
    };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }, { provide: RefActions, useValue: refs }] });
    return { actions: TestBed.inject(Actions), refs };
  };

  it("names both branches and the direction in the drop menu, and says which branch is checked out first", () => {
    const { actions, refs } = setup();
    const entries = actions.menu({ kind: "drop", options: options() as never });
    expect(entries.map((entry) => entry.title)).toEqual([
      "Fast-forward main to feature",
      "Merge feature into main",
      "Rebase feature onto main (feature will be checked out first)",
    ]);
    entries[1].run();
    expect(refs.integrate).toHaveBeenCalledWith(expect.objectContaining({ source: "feature", target: "main" }), "merge");
  });

  it("leaves out what cannot run, names the worktree that holds a branch, and says when the branches are together", () => {
    const { actions } = setup();
    const holder = { path: "C:/repos/main-wt", name: "main-wt", tabId: null };
    const held = actions.menu({ kind: "drop", options: options({ fastForward: choice({ available: false, branch: null }), merge: choice({ checkedOutHere: false, worktree: holder }), rebase: choice({ available: false, branch: null }) }) as never });
    expect(held.map((entry) => [entry.title, !!entry.disabled])).toEqual([
      ["Merge feature into main: main is checked out in worktree main-wt", true],
      ["Open worktree main-wt", false],
    ]);
    const together = actions.menu({ kind: "drop", options: options({ contained: true, fastForward: choice({ available: false }), merge: choice({ available: false }), rebase: choice({ available: false }) }) as never });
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
