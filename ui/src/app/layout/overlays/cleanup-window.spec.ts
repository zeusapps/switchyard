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
    tree("/work/locked", "merged", { refusal: { kind: "locked", message: "The worktree is locked in git.", folder: null } }),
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
