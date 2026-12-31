import { TestBed } from "@angular/core/testing";
import { AppStore } from "../../state/app.store";
import { tab } from "../../state/fake-repository-service";
import { dialogKeysOf } from "../keyboard/keys-in";
import { Actions } from "./actions";
import { question, result } from "./removal-fixtures";
import { RemovalWindow } from "./removal-window";

const PATH = "/work/app-feature";

async function setup(first = question(PATH), results: ReturnType<typeof result>[] = []) {
  const tabs = [tab("main", { path: "/work/app", isMain: true, mainPath: "/work/app" }), tab("wt", { path: PATH, mainPath: "/work/app", isMain: false })];
  const store = {
    tabs: () => tabs,
    activeId: () => "wt",
    readRemovalQuestion: vi.fn(async () => first),
    removeWorktrees: vi.fn(async () => [results.shift()!]),
    deleteLeftover: vi.fn(),
    loadAgents: vi.fn(),
    agentsAt: () => [],
    keyHints: () => true,
  };
  const actions = { say: vi.fn() };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }, { provide: Actions, useValue: actions }] });
  const fixture = TestBed.createComponent(RemovalWindow);
  fixture.componentRef.setInput("tabId", "wt");
  fixture.componentRef.setInput("path", PATH);
  const element: HTMLElement = fixture.nativeElement;
  document.body.append(element);
  await fixture.whenStable();
  const at = (id: string) => element.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`)!;
  const press = async (id: string) => {
    at(id).click();
    await fixture.whenStable();
  };
  return { fixture, element, store, actions, at, press };
}

afterEach(() => document.body.replaceChildren());

const lost = question(PATH, {
  losesWork: true,
  changes: { count: 23, names: ["notes.txt"] },
  ignoredFiles: { count: 1, names: [".env"] },
  ignoredFolders: { count: 1, names: ["node_modules/"] },
  commits: { count: 1, items: [{ hash: "0123456789", subject: "Try the parser" }] },
  operation: "rebase",
  branchChoice: { name: "feature", canDelete: false, why: "git does not find 1 commit of it in main." },
});

it("names what is lost in order, says so on the button, keeps the focus on Cancel and Enter from removing", async () => {
  const { element, at, store } = await setup(lost);
  expect(lines(element)).toEqual([
    ["23 changed or new files would be lost", "lost"], ["1 ignored file would be lost (git does not track it)", "lost"],
    ["1 ignored folder, such as build output, is deleted with the folder", null], ["1 commit that no branch, tag or remote has would be lost", "lost"],
    ["A rebase is in progress and would be lost", "lost"],
    ["The branch feature and its commits stay", "safe"],
  ]);
  const under = Array.from(element.querySelectorAll(".lines ul li"), (name) => name.textContent!.trim());
  expect(under).toEqual(["notes.txt", "and 22 more", ".env", "node_modules/", "0123456 Try the parser"]);
  expect(at("removal-confirm").textContent!.trim()).toBe("Remove and lose this work");
  expect(document.activeElement).toBe(at("removal-cancel"));
  const enter = new KeyboardEvent("keydown", { key: "Enter", cancelable: true });
  at("removal-confirm").dispatchEvent(enter);
  expect(enter.defaultPrevented).toBe(true);
  expect(at("removal-branch")).toHaveProperty("disabled", true);
  expect(element.textContent).toContain("Not available");
  expect(element.textContent).toContain("git does not find 1 commit of it in main.");
  expect(store.removeWorktrees).not.toHaveBeenCalled();
});

it("shows Enter on the focused button, and never on the button that would lose work", async () => {
  const { at, element, fixture } = await setup(lost);
  expect(dialogKeysOf(element)).toEqual(["Cancel: Esc Enter"]);
  at("removal-confirm").focus();
  await fixture.whenStable();
  expect(dialogKeysOf(element)).toEqual(["Cancel: Esc"]);
});

it("shows Enter on the removal of a clean worktree once that button has the focus", async () => {
  const { at, element, fixture } = await setup();
  at("removal-confirm").focus();
  await fixture.whenStable();
  expect(dialogKeysOf(element)).toEqual(["Cancel: Esc", "Remove worktree: Enter"]);
});

it("removes a clean worktree with the branch only when chosen, sent through a tab that stays, and says what happened", async () => {
  const { at, press, store, actions } = await setup(question(PATH), [result(PATH, "removed", { branchDeleted: true })]);
  expect(at("removal-confirm").textContent!.trim()).toBe("Remove worktree");
  expect(at("removal-branch")).toHaveProperty("checked", false);
  await press("removal-branch");
  await press("removal-confirm");
  expect(store.removeWorktrees).toHaveBeenCalledWith("main", [{ path: PATH, token: `token of ${PATH}`, deleteBranch: true }]);
  expect(actions.say).toHaveBeenCalledWith("Worktree app-feature was removed. The branch feature was deleted.");
});

it("asks again with the new question when something was added, with the branch off again", async () => {
  const added = question(PATH, { token: "new", losesWork: true, changes: { count: 1, names: ["late.txt"] } });
  const { element, at, press, store } = await setup(question(PATH), [result(PATH, "changed", { message: "There is more.", question: added }), result(PATH, "removed")]);
  await press("removal-branch");
  await press("removal-confirm");
  expect(element.querySelector('[data-testid="removal-again"]')!.textContent).toContain("Nothing was removed");
  expect(element.textContent).toContain("late.txt");
  expect(at("removal-branch")).toHaveProperty("checked", false);
  expect(document.activeElement).toBe(at("removal-cancel"));
  await press("removal-confirm");
  expect(store.removeWorktrees).toHaveBeenLastCalledWith("main", [{ path: PATH, token: "new", deleteBranch: false }]);
});

it("names files and programs in the way and tries again with the same token", async () => {
  const busy = result(PATH, "inUse", { message: "A program uses files in the folder.", files: ["bin/a.dll"], programs: [{ name: "dotnet", processId: 7 }] });
  const { element, press, store } = await setup(question(PATH), [busy, result(PATH, "removed")]);
  await press("removal-confirm");
  expect(element.textContent).toContain("Nothing was removed.");
  expect(element.textContent).toContain("bin/a.dll");
  expect(element.textContent).toContain("dotnet (process 7)");
  await press("removal-retry");
  expect(store.removeWorktrees).toHaveBeenCalledTimes(2);
  expect(store.removeWorktrees).toHaveBeenLastCalledWith("main", [{ path: PATH, token: `token of ${PATH}`, deleteBranch: false }]);
});

it("names the folder with files that are left and deletes them again on Try again", async () => {
  const left = result(PATH, "filesLeft", { message: "Some files could not be deleted.", files: ["open.log"], left: { id: "l1", folder: `${PATH}.removing-1` } });
  const { element, press, store, actions } = await setup(question(PATH), [left]);
  store.deleteLeftover.mockResolvedValueOnce(result(PATH, "filesLeft", { message: "Still there.", files: ["open.log"] })).mockResolvedValueOnce(result(PATH, "removed"));
  await press("removal-confirm");
  expect(element.textContent).toContain(`${PATH}.removing-1`);
  expect(element.textContent).toContain("Git no longer lists the worktree.");
  await press("removal-retry");
  expect(element.textContent).toContain("Still there.");
  await press("removal-retry");
  expect(store.deleteLeftover.mock.calls).toEqual([["l1"], ["l1"]]);
  expect(actions.say).toHaveBeenCalledWith("The files that were left are deleted.");
});

it("shows why a worktree cannot be removed, with nothing to confirm", async () => {
  const { element, at } = await setup(question(PATH, { refusal: { message: "The worktree is locked in git: agent works here" } }));
  expect(element.textContent).toContain("cannot be removed");
  expect(element.textContent).toContain("agent works here");
  expect(at("removal-confirm")).toBeNull();
  expect(document.activeElement).toBe(at("removal-cancel"));
});

/** Each statement of the question with its mark; a mark is an icon that a screen reader does not read. */
function lines(element: HTMLElement) {
  return Array.from(element.querySelectorAll(".lines > li"), (line) => {
    const icon = line.querySelector(':scope > svg[aria-hidden="true"]');
    const mark = line.classList.contains("checked") ? "safe" : line.classList.contains("lost") ? "lost" : null;
    expect(!!icon).toBe(mark !== null);
    return [line.firstChild && Array.from(line.childNodes).filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent).join("").trim(), mark];
  });
}

it("checks each safe statement of a clean worktree, and gives the branch no mark once it goes too", async () => {
  const { element, press } = await setup(question(PATH, { links: { count: 1, names: ["docs"] } }));
  expect(lines(element)).toEqual([
    ["No changed or new files", "safe"], ["No commits would be lost", "safe"], ["The branch feature and its commits stay", "safe"],
    ["The link is removed, and what it points at stays: docs", "safe"],
  ]);
  expect(element.textContent).not.toMatch(/in use|program/i);
  await press("removal-branch");
  expect(lines(element)[2]).toEqual(["The branch feature is deleted too. A branch on a remote stays.", null]);
});

const changed = { changes: { count: 1, names: ["a"] } };
const stays = ["The branch feature and its commits stay", "safe"];
const noFiles = ["No changed or new files", "safe"];
const noCommits = ["No commits would be lost", "safe"];

it.each([
  ["a changed file", changed, [["1 changed or new file would be lost", "lost"], noCommits, stays]],
  ["only ignored files", { ignoredFiles: { count: 2, names: [".env", "a.log"] } }, [noFiles, ["2 ignored files would be lost (git does not track them)", "lost"], noCommits, stays]],
  ["a folder that is gone", { folderGone: true }, [noCommits, stays]],
  ["a gone folder whose index cannot be read", { folderGone: true, indexUnread: true }, [["What was staged here could not be read, so it is not checked", null], noCommits, stays]],
  ["a merge in progress", { operation: "merge", branchChoice: null }, [noFiles, noCommits, ["A merge is in progress and would be lost", "lost"]]],
])("marks only what the question proves with %s", async (_case, overrides, expected) => {
  const { element } = await setup(question(PATH, { losesWork: true, ...overrides }));
  expect(lines(element)).toEqual(expected);
});
