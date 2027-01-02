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
    keyHints: () => false,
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
  const boxes = () => Array.from(element.querySelectorAll<HTMLInputElement>('[data-testid="cleanup-worktree"] input'));
  const confirm = () => element.querySelector<HTMLButtonElement>('[data-testid="cleanup-confirm"]')!;

  expect(boxes().map((box) => [box.checked, box.disabled])).toEqual([[true, false], [true, false], [false, false], [false, true]]);
  // One checked line where nothing would be lost, and none where work would be.
  const marked = Array.from(element.querySelectorAll('[data-testid="cleanup-worktree"]'), (row) =>
    Array.from(row.querySelectorAll(".lines > li"), (line) => `${line.className}: ${line.textContent!.trim()}`));
  expect(marked.map((row) => row.length)).toEqual([1, 1, 1, 0]);
  expect(marked[0][0]).toContain("checked");
  expect(marked[1][0]).toContain("Nothing would be lost");
  expect(marked[2][0]).toContain("lost");
  expect(marked[2][0]).toContain("1 changed or new file would be lost");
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
    keyHints: () => false,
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

const branch = (name: string, canDelete: boolean, why: string | null = null) => ({ branch: name, branchChoice: { name, canDelete, why } });
const unmerged = "git does not find 2 commits of it in main.";

async function cleanup(listed: ReturnType<typeof tree>[], ...answers: ReturnType<typeof result>[][]) {
  const removeWorktrees = vi.fn();
  for (const answer of answers) removeWorktrees.mockResolvedValueOnce(answer);
  const store = {
    keyHints: () => false,
    activeId: () => "main",
    tabs: () => [tab("main", { path: "/work/app", isMain: true, mainPath: "/work/app", group: "g", groupName: "app" })],
    readFinishedWorktrees: vi.fn(async () => listed),
    removeWorktrees,
    deleteLeftover: vi.fn(),
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
  const fixture = TestBed.createComponent(CleanupWindow);
  fixture.componentRef.setInput("tabId", "main");
  await fixture.whenStable();
  const element: HTMLElement = fixture.nativeElement;
  const at = <T extends HTMLElement = HTMLInputElement>(id: string) => element.querySelector<T>(`[data-testid="${id}"]`)!;
  const click = async (target: HTMLElement) => {
    target.click();
    await fixture.whenStable();
  };
  const row = (name: string) => element.querySelector<HTMLInputElement>(`[data-testid="cleanup-worktree"][data-name="${name}"] input`)!;
  const words = () => at("cleanup-confirm").textContent!.trim();
  const plan = () => Array.from(element.querySelectorAll('[data-testid="cleanup-branch-plan"] p'), (line) => line.textContent!.trim());
  return { element, store, at, click, row, words, plan };
}

const three = () => [
  tree("/work/done", "merged", branch("done", true)),
  tree("/work/squashed", "merged", branch("squashed", false, unmerged)),
  tree("/work/detached", "merged", { branch: null, branchChoice: null }),
];

it("keeps every branch while the choice is off", async () => {
  const { element, store, at, click, words, plan } = await cleanup(three(), [result("/work/done", "removed")]);
  expect(at("cleanup-branches")).toMatchObject({ checked: false, disabled: false });
  expect(element.textContent).toContain("The branches stay.");
  expect(plan()).toEqual([]);
  expect(words()).toBe("Remove 3 worktrees");
  await click(at("cleanup-confirm"));
  expect(store.removeWorktrees.mock.calls[0][1].map((item: { deleteBranch: boolean }) => item.deleteBranch)).toEqual([false, false, false]);
});

it("names the branches that go and those that stay, and follows the chosen worktrees", async () => {
  const { element, store, at, click, row, words, plan } = await cleanup(three(), [
    result("/work/done", "removed", { branchDeleted: true }), result("/work/squashed", "removed"), result("/work/detached", "removed"),
  ]);
  await click(at("cleanup-branches"));
  expect(plan()).toEqual(["Branches deleted too: done. A branch on a remote stays.", `squashed: the branch squashed stays. ${unmerged}`]);
  expect(words()).toBe("Remove 3 worktrees and 1 branch");
  expect(element.textContent).not.toContain("The branches stay.");

  await click(row("done"));
  expect(at("cleanup-branches")).toMatchObject({ checked: false, disabled: true });
  expect(element.textContent).toContain("No chosen worktree has a branch that can be deleted.");
  expect(plan()).toEqual([]);
  expect(words()).toBe("Remove 2 worktrees");

  await click(row("done"));
  expect(at("cleanup-branches")).toMatchObject({ checked: true, disabled: false });
  await click(at("cleanup-confirm"));
  expect(store.removeWorktrees.mock.calls[0][1].map((item: { deleteBranch: boolean }) => item.deleteBranch)).toEqual([true, false, false]);
  expect(at("cleanup-removed").textContent).toContain("done: the branch done was deleted");
});

it("says why a branch could not be deleted, and keeps the choice on Try again", async () => {
  const listed = [tree("/work/done", "merged", branch("done", true)), tree("/work/busy", "merged", branch("busy", true)), tree("/work/moved", "merged", branch("moved", true))];
  const { element, store, at, click, words } = await cleanup(
    listed,
    [result("/work/done", "removed", { branchDeleted: true }), result("/work/busy", "inUse"), result("/work/moved", "removed", { branchMessage: "The branch moved stays. It moved meanwhile." })],
    [result("/work/busy", "removed", { branchDeleted: true })],
  );
  await click(at("cleanup-branches"));
  expect(words()).toBe("Remove 3 worktrees and 3 branches");
  await click(at("cleanup-confirm"));
  expect(at("cleanup-removed").textContent).toContain("The branch moved stays. It moved meanwhile.");
  await click(element.querySelector<HTMLButtonElement>('[data-testid="cleanup-rest"] button')!);
  expect(store.removeWorktrees.mock.calls[1][1]).toEqual([{ path: "/work/busy", token: "token of /work/busy", deleteBranch: true }]);
  expect(at("cleanup-removed").textContent).toContain("busy: the branch busy was deleted");
});

it("says that branches go and work is lost, and keeps the choice when the list is read again", async () => {
  const listed = [tree("/work/done", "merged", branch("done", true)), tree("/work/dirty", "merged", { ...branch("dirty", true), losesWork: true, changes: { count: 1, names: ["a"] } })];
  const { at, click, row, words } = await cleanup(listed, [result("/work/done", "changed")]);
  await click(at("cleanup-branches"));
  await click(row("dirty"));
  expect(words()).toBe("Remove 2 worktrees and 2 branches, and lose work");
  await click(row("dirty"));
  await click(at("cleanup-confirm"));
  await click(at("cleanup-again"));
  expect(at("cleanup-branches")).toHaveProperty("checked", true);
  expect(words()).toBe("Remove 1 worktree and 1 branch");
});
