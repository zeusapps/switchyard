import { TestBed } from "@angular/core/testing";
import { signal } from "@angular/core";
import { AppStore } from "../../state/app.store";
import { Actions, matches } from "./actions";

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
