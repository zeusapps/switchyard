import { spawn } from "node:child_process";
import { existsSync, readFileSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./app";
import { menuItem, sidebarRow } from "./branches";
import { addWorktree, cleanup, createProject, expectGone, hasBranch, inside, listed, openTabs, removal, tabNamed, worktreeRow } from "./removal";
import { Sandbox, removeFolder } from "./repository";

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

test("the question from the sidebar names what is lost and what stays, Enter does not remove, and the button does", async ({ signedIn: page }) => {
  const repo = createProject(sandbox, "ask");
  const path = addWorktree(sandbox, repo, "work");
  const shared = sandbox.folder("ask-shared");
  repo.write("../ask-shared/notes.md", "Shared notes.\n");
  repo.write("../ask-work/.env", "KEY=1\n");
  repo.write("../ask-work/node_modules/a/index.js", "1\n");
  for (let index = 1; index <= 24; index++) repo.write(`../ask-work/a-folder-with-a-long-name/and-one-more-below-it/new-file-number-${index}.txt`, "new\n");
  symlinkSync(shared, join(path, "shared-documents"), "junction");
  await openTabs(page, repo.path, path);

  await page.setViewportSize({ width: 800, height: 600 });
  await worktreeRow(page, "ask-work").click({ button: "right" });
  await menuItem(page, "Remove worktree").click();
  const window = removal(page);
  await expect(window.getByRole("heading")).toHaveText("Remove worktree ask-work?");
  await expect(window).toContainText("24 changed or new files");
  await expect(window).toContainText("and 4 more");
  await expect(window).toContainText(".env");
  await expect(window).toContainText("node_modules/");
  await expect(window).toContainText("The branch work and its commits stay.");
  await expect(window).toContainText("what it points at stays: shared-documents");
  const confirm = window.getByTestId("removal-confirm");
  await expect(confirm).toHaveText("Remove and lose this work");
  // The list scrolls, and the buttons stay in the low window.
  await expect(confirm).toBeInViewport({ ratio: 1 });
  await expect(window.getByTestId("removal-cancel")).toBeInViewport({ ratio: 1 });
  await expect(window.getByTestId("removal-cancel")).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(window).toHaveCount(0);
  await expect(page.getByTestId("sidebar-tree")).toBeFocused();
  expect(existsSync(path)).toBe(true);

  await worktreeRow(page, "ask-work").click({ button: "right" });
  await menuItem(page, "Remove worktree").click();
  await confirm.focus();
  await page.keyboard.press("Enter");
  await expect(window.getByTestId("removal-cancel")).toBeVisible();
  await expect(confirm).toBeVisible();
  await confirm.click();

  await expect(window).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "Worktree ask-work was removed." })).toBeVisible();
  await expect(page.getByTestId("tab")).toHaveCount(1);
  await expect(page.getByTestId("tab").getByRole("tab")).toBeFocused();
  await expect(worktreeRow(page, "ask-work")).toHaveCount(0);
  await expectGone(path);
  expect(listed(repo, "work")).toBe(false);
  expect(hasBranch(repo, "work")).toBe(true);
  expect(readFileSync(join(shared, "notes.md"), "utf8")).toBe("Shared notes.\n");
});

test("the menu of a linked tab and the command panel remove a clean worktree, with its merged branch when chosen", async ({ signedIn: page }) => {
  const repo = createProject(sandbox, "menus");
  const done = addWorktree(sandbox, repo, "done", { merged: true });
  const other = addWorktree(sandbox, repo, "other");
  await openTabs(page, repo.path, done);
  const window = removal(page);

  await tabNamed(page, "Main").locator(".label").click({ button: "right" });
  await expect(menuItem(page, "Copy full path")).toBeVisible();
  await expect(menuItem(page, "Remove worktree")).toHaveCount(0);
  await page.keyboard.press("Escape");

  await tabNamed(page, "done").locator(".label").click({ button: "right" });
  await menuItem(page, "Remove worktree").click();
  await expect(window).toContainText("The folder holds no work that would be lost.");
  await expect(window.getByTestId("removal-confirm")).toHaveText("Remove worktree");
  await expect(window.getByTestId("removal-cancel")).toBeFocused();
  const branch = window.getByRole("checkbox", { name: "Also delete the branch done" });
  await expect(branch).not.toBeChecked();
  await branch.check();
  await window.getByTestId("removal-confirm").click();
  await expect(window).toHaveCount(0);
  await expect(page.getByTestId("tab")).toHaveCount(1);
  await expectGone(done);
  expect(hasBranch(repo, "done")).toBe(false);

  await expect(worktreeRow(page, "menus-other")).toBeVisible();
  await page.getByRole("button", { name: "Commands" }).click();
  await page.getByRole("combobox").fill("remove worktree menus-other");
  await page.keyboard.press("Enter");
  await expect(window.getByRole("heading")).toHaveText("Remove worktree menus-other?");
  await page.keyboard.press("Escape");
  await expect(window).toHaveCount(0);
  expect(existsSync(inside(sandbox, other))).toBe(true);
});

test("a file that appears while the question is open brings the question again", async ({ signedIn: page }) => {
  const repo = createProject(sandbox, "again");
  const path = addWorktree(sandbox, repo, "work");
  await openTabs(page, repo.path);
  const window = removal(page);
  await worktreeRow(page, "again-work").click({ button: "right" });
  await menuItem(page, "Remove worktree").click();
  await expect(window.getByTestId("removal-confirm")).toHaveText("Remove worktree");

  repo.write("../again-work/late.txt", "written meanwhile\n");
  await window.getByTestId("removal-confirm").click();
  await expect(window.getByTestId("removal-again")).toContainText("Nothing was removed.");
  await expect(window).toContainText("late.txt");
  await expect(window.getByTestId("removal-cancel")).toBeFocused();
  expect(existsSync(join(path, "late.txt"))).toBe(true);
});

test("a worktree that a program stands in stays, and Try again removes it afterwards", async ({ signedIn: page }) => {
  test.skip(process.platform !== "win32", "Elsewhere a current folder does not stop a removal.");
  const repo = createProject(sandbox, "busy");
  const path = addWorktree(sandbox, repo, "work");
  await openTabs(page, repo.path);
  const window = removal(page);
  const program = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { cwd: path, windowsHide: true, stdio: "ignore" });
  const ended = new Promise((done) => program.once("exit", done));
  try {
    await worktreeRow(page, "busy-work").click({ button: "right" });
    await menuItem(page, "Remove worktree").click();
    await window.getByTestId("removal-confirm").click();
    await expect(window.getByRole("heading")).toHaveText("Worktree busy-work was not removed");
    await expect(window).toContainText("A program uses the folder");
    expect(existsSync(join(path, "readme.md"))).toBe(true);
    expect(listed(repo, "work")).toBe(true);
  } finally {
    program.kill();
    await ended;
  }
  await window.getByTestId("removal-retry").click();
  await expect(window).toHaveCount(0);
  await expectGone(path);
});

test("a locked worktree is not removed, and the window says why", async ({ signedIn: page }) => {
  const repo = createProject(sandbox, "locked");
  const path = addWorktree(sandbox, repo, "work");
  repo.git("worktree", "lock", "--reason", "agent works here", path);
  await openTabs(page, repo.path);
  await worktreeRow(page, "locked-work").click({ button: "right" });
  await menuItem(page, "Remove worktree").click();
  await expect(removal(page)).toContainText("agent works here");
  await expect(removal(page).getByTestId("removal-confirm")).toHaveCount(0);
});

test("finished worktrees are marked, and the cleanup removes the ones without anything to lose", async ({ signedIn: page }) => {
  const repo = createProject(sandbox, "clean");
  const one = addWorktree(sandbox, repo, "one", { merged: true });
  const two = addWorktree(sandbox, repo, "two", { merged: true });
  const dirty = addWorktree(sandbox, repo, "dirty", { merged: true });
  repo.write("../clean-dirty/draft.txt", "not committed\n");
  const fresh = addWorktree(sandbox, repo, "fresh");
  const gone = addWorktree(sandbox, repo, "gone");
  const sent = addWorktree(sandbox, repo, "sent");
  repo.withRemote("clean-origin.git", "main", "sent");
  repo.git("push", "--quiet", "origin", "--delete", "sent");
  await removeFolder(inside(sandbox, gone));
  await openTabs(page, repo.path);

  const mark = (name: string) => worktreeRow(page, name).getByTestId("worktree-finished");
  await expect(mark("clean-one")).toHaveText("merged");
  await expect(mark("clean-one")).toHaveAccessibleName("Looks finished. Merged into the default branch.");
  await expect(mark("clean-sent")).toHaveText("remote gone");
  await expect(mark("clean-fresh")).toHaveCount(0);
  await expect(worktreeRow(page, "clean-gone").getByTestId("worktree-missing")).toHaveAccessibleName("missing: Looks finished. Its folder is gone.");
  await expect(worktreeRow(page, "clean-dirty").getByTestId("worktree-changes")).toBeVisible();

  await page.getByRole("button", { name: "Commands" }).click();
  await page.getByRole("combobox").fill("clean up worktrees");
  await page.keyboard.press("Enter");
  const window = cleanup(page);
  const item = (name: string) => window.locator(`[data-testid="cleanup-worktree"][data-name="${name}"]`);
  await expect(item("clean-one").getByRole("checkbox")).toBeChecked();
  await expect(item("clean-two").getByRole("checkbox")).toBeChecked();
  await expect(item("clean-sent").getByRole("checkbox")).toBeChecked();
  await expect(item("clean-gone").getByRole("checkbox")).toBeChecked();
  await expect(item("clean-gone")).toContainText("The folder is already gone.");
  await expect(item("clean-dirty").getByRole("checkbox")).not.toBeChecked();
  await expect(item("clean-dirty")).toContainText("draft.txt");
  await expect(item("clean-fresh")).toHaveCount(0);
  await expect(window.getByTestId("cleanup-cancel")).toBeFocused();
  await expect(window.getByTestId("cleanup-confirm")).toHaveText("Remove 4 worktrees");

  await window.getByTestId("cleanup-confirm").click();
  await expect(window.getByTestId("cleanup-removed").getByRole("listitem")).toHaveCount(4);
  await expectGone(one);
  await expectGone(two);
  await expectGone(sent);
  expect(listed(repo, "gone")).toBe(false);
  expect(listed(repo, "one")).toBe(false);
  expect(hasBranch(repo, "one")).toBe(true);
  expect(existsSync(join(dirty, "draft.txt"))).toBe(true);
  expect(existsSync(fresh)).toBe(true);
  await window.getByTestId("cleanup-cancel").click();
  await expect(worktreeRow(page, "clean-one")).toHaveCount(0);
});

test("the menu of a project offers the cleanup when a worktree looks finished", async ({ signedIn: page }) => {
  const repo = createProject(sandbox, "menu");
  const done = addWorktree(sandbox, repo, "done", { merged: true });
  await openTabs(page, repo.path, done);
  await expect(sidebarRow(page, "local", "done")).toBeVisible();
  await page.getByTestId("tab-group-name").click({ button: "right" });
  await menuItem(page, "Clean up worktrees").click();
  await expect(cleanup(page).getByRole("heading")).toHaveText("Clean up worktrees of menu");
  await expect(cleanup(page).locator('[data-name="menu-done"]')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(cleanup(page)).toHaveCount(0);
});
