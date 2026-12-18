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
  const store = {
    activeId, activeSelection: selected, activeChanges: none, activeDiff: none, activeGraph: none,
    activeComparison: none, activeStatus: none, activeChosen: none, activeWorkingTreeSelected: () => false, references: () => ({}), tabs: () => [], calmMode: () => false,
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
  const actions = TestBed.inject(Actions);
  const ids = () => actions.commands().map((action) => action.id);
  expect(ids()).toEqual(["open", "system", "light", "dark", "theme-light", "theme-dark", "calm-mode"]);
  activeId.set("tab");
  expect(ids()).toContain("close");
  expect(ids()).not.toContain("hash");
  selected.set({ hash: "abc" });
  expect(ids()).toContain("hash");
  expect(ids()).not.toContain("swap");
});
