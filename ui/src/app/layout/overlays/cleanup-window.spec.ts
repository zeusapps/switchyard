import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { AppStore } from "../../state/app.store";
import { tab } from "../../state/fake-repository-service";
import { CleanupWindow } from "./cleanup-window";
import { question, result } from "./removal-fixtures";

const tree = (path: string, reason: "merged" | "folderGone", overrides = {}) => ({ path, branch: "b", reason, question: question(path, overrides) });

it("chooses only what loses nothing, removes the chosen ones with one confirmation and says what stayed", async () => {
  const listed = [
    tree("/work/clean", "merged"),
    tree("/work/gone", "folderGone", { folderGone: true }),
    tree("/work/dirty", "merged", { losesWork: true, changes: { count: 1, names: ["new.txt"] } }),
    tree("/work/locked", "merged", { refusal: { message: "The worktree is locked in git." } }),
  ];
  const store = {
    activeId: () => "main",
    tabs: () => [tab("main", { path: "/work/app", isMain: true, mainPath: "/work/app", group: "g", groupName: "app" })],
    readFinishedWorktrees: vi.fn(async () => listed),
    removeWorktrees: vi.fn(async () => [result("/work/clean", "removed"), result("/work/gone", "inUse", { message: "A program uses the folder." })]),
    deleteLeftover: vi.fn(),
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
  const fixture = TestBed.createComponent(CleanupWindow);
  fixture.componentRef.setInput("tabId", "main");
  await fixture.whenStable();
  const element: HTMLElement = fixture.nativeElement;
  const boxes = () => Array.from(element.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));
  const confirm = () => element.querySelector<HTMLButtonElement>('[data-testid="cleanup-confirm"]')!;

  expect(boxes().map((box) => [box.checked, box.disabled])).toEqual([[true, false], [true, false], [false, false], [false, true]]);
  expect(element.textContent).toContain("new.txt");
  expect(element.textContent).toContain("Cannot be removed");
  expect(confirm().textContent!.trim()).toBe("Remove 2 worktrees");
  boxes()[2].click();
  await fixture.whenStable();
  expect(confirm().textContent!.trim()).toBe("Remove 3 worktrees and lose work");
  boxes()[2].click();
  await fixture.whenStable();

  confirm().click();
  await fixture.whenStable();
  expect(store.removeWorktrees).toHaveBeenCalledTimes(1);
  expect(store.removeWorktrees).toHaveBeenCalledWith("main", [
    { path: "/work/clean", token: "token of /work/clean", deleteBranch: false },
    { path: "/work/gone", token: "token of /work/gone", deleteBranch: false },
  ]);
  expect(element.querySelector('[data-testid="cleanup-removed"]')!.textContent).toContain("clean");
  expect(element.querySelector('[data-testid="cleanup-rest"]')!.textContent).toContain("A program uses the folder.");
});

it("offers nothing that needs git when the last tab of the repository has gone", async () => {
  const tabs = signal([tab("wt", { path: "/work/only", mainPath: "/work/app", isMain: false, group: "g", groupName: "app" })]);
  const listed = [tree("/work/only", "merged"), tree("/work/busy", "merged")];
  const store = {
    activeId: () => "wt",
    tabs,
    readFinishedWorktrees: vi.fn(async () => listed),
    removeWorktrees: vi.fn(async () => {
      tabs.set([]);
      return [result("/work/only", "removed"), result("/work/busy", "inUse", { message: "A program uses the folder." })];
    }),
    deleteLeftover: vi.fn(),
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
  const fixture = TestBed.createComponent(CleanupWindow);
  fixture.componentRef.setInput("tabId", "wt");
  await fixture.whenStable();
  const element: HTMLElement = fixture.nativeElement;

  element.querySelector<HTMLButtonElement>('[data-testid="cleanup-confirm"]')!.click();
  await fixture.whenStable();

  expect(Array.from(element.querySelectorAll("button"), (button) => button.textContent!.trim())).toEqual(["Close"]);
  expect(element.querySelector('[data-testid="cleanup-no-tab"]')!.textContent).toContain("open a tab of this repository");
});
