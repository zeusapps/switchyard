import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { test, expect } from "./app";
import { Repo, Sandbox } from "./repository";
import { commitAll, entries, entry, graph, group, openRepo, openWorkingTree, selectWorkingTree, waitForWorkingTreeRow, wipRow } from "./writing";

// The menu of the uncommitted changes' row and the ignoring of untracked files, with real git. What `.gitignore` holds byte for
// byte (line ends, special characters, a link) is proved by IgnoreWriteTests.

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

const menuItem = (page: Page, name: string) => page.getByRole("menuitem", { name, exact: true });
const commitRow = (page: Page) => graph(page).locator("app-graph-row:not(.wip)").first();
const confirmation = (page: Page) => page.getByTestId("confirmation");
const ignoreFile = (repo: Repo) => readFileSync(join(repo.path, ".gitignore"), "utf8");
// Takes no lock: a poll must not make the write that it waits for fail on index.lock.
const status = (repo: Repo) => repo.git("--no-optional-locks", "status", "--porcelain", "--untracked-files=all").split("\n").filter(Boolean).sort();

/** A repository with one commit of the given files. */
function committed(name: string, files: Record<string, string> = { "a.txt": "one\n", "b.txt": "one\n" }): Repo {
  const repo = sandbox.create(name);
  for (const [file, text] of Object.entries(files)) repo.write(file, text);
  commitAll(repo, "Start");
  return repo;
}

/** Opens the repository with the commit selected, so that the lists of the uncommitted changes are not shown. */
async function openAtCommit(page: Page, repo: Repo): Promise<void> {
  await openRepo(page, repo);
  await waitForWorkingTreeRow(page);
  await commitRow(page).click();
  await expectCommitSelected(page);
}

async function expectCommitSelected(page: Page): Promise<void> {
  await expect(commitRow(page)).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("summary")).toBeVisible();
  await expect(page.getByTestId("working-tree-summary")).toHaveCount(0);
}

async function openUnselected(page: Page, repo: Repo): Promise<void> {
  await openRepo(page, repo);
  await waitForWorkingTreeRow(page);
  await expect(page.getByTestId("nothing-selected")).toBeVisible();
}

async function openCollapsed(page: Page, repo: Repo): Promise<void> {
  await openAtCommit(page, repo);
  await page.keyboard.press("ControlOrMeta+Alt+B");
  await expect(page.getByTestId("summary")).toBeHidden();
}

async function openRowMenu(page: Page): Promise<void> {
  await wipRow(page).click({ button: "right" });
  await expect(menuItem(page, "Stage all")).toBeVisible();
}

/** Opens the menu of an unstaged entry of the shown lists. */
async function openFileMenu(file: Locator): Promise<void> {
  await file.click({ button: "right" });
  await expect(file.page().getByRole("menuitem", { name: "Copy file path" })).toBeVisible();
}

test.describe("menu of the uncommitted changes", () => {
  test("stages all with a commit selected, which stays selected, and offers no unstaging while nothing is staged", async ({ signedIn: page }) => {
    const repo = committed("menu-stage-all");
    repo.write("a.txt", "two\n");
    repo.write("b.txt", "two\n");
    await openAtCommit(page, repo);

    await openRowMenu(page);
    await expect(page.getByRole("menu").getByRole("menuitem")).toHaveText([/^Stage all/, /^Unstage all/, /^Stash changes/, "Stash with a message…", "Ignore the untracked files", "Discard all"]);
    await expect(menuItem(page, "Unstage all")).toBeDisabled();
    await expect(menuItem(page, "Ignore the untracked files")).toBeDisabled();
    for (const name of ["Stage all", "Stash changes", "Stash with a message…", "Discard all"]) await expect(menuItem(page, name)).toBeEnabled();
    await expectCommitSelected(page);

    await menuItem(page, "Stage all").click();

    await expect.poll(() => status(repo)).toEqual(["M  a.txt", "M  b.txt"]);
    await expectCommitSelected(page);
  });

  test("opens with Shift+F10 on the row and unstages all, with the other entries unavailable", async ({ signedIn: page }) => {
    const repo = committed("menu-keyboard");
    repo.write("a.txt", "two\n");
    repo.git("add", "a.txt");
    await openRepo(page, repo);
    await selectWorkingTree(page);
    await expect(entry(page, "staged", "a.txt")).toBeVisible();

    await page.keyboard.press("Shift+F10");

    await expect(menuItem(page, "Unstage all")).toBeEnabled();
    for (const name of ["Stage all", "Ignore the untracked files", "Discard all"]) await expect(menuItem(page, name)).toBeDisabled();
    await menuItem(page, "Unstage all").click();
    await expect(entry(page, "unstaged", "a.txt")).toBeVisible();
    await expect(group(page, "staged")).toHaveCount(0);
    expect(status(repo)).toEqual([" M a.txt"]);
  });

  test("Discard all asks with the files that would be lost, and discards only after the confirmation", async ({ signedIn: page }) => {
    const repo = committed("menu-discard-all");
    repo.write("a.txt", "two\n");
    repo.write("fresh.txt", "new\n");
    await openAtCommit(page, repo);

    await openRowMenu(page);
    await menuItem(page, "Discard all").click();

    await expect(confirmation(page)).toContainText("Every unstaged change in the working folder will be lost: 2 files.");
    await expect(page.getByTestId("confirmation-items").getByRole("listitem")).toHaveText(["fresh.txt (new file, will be deleted)", "a.txt"]);
    await page.getByTestId("confirmation-cancel").click();
    await expect(confirmation(page)).toHaveCount(0);
    expect(status(repo)).toEqual([" M a.txt", "?? fresh.txt"]);

    await openRowMenu(page);
    await menuItem(page, "Discard all").click();
    await page.getByTestId("confirmation-confirm").click();

    await expect.poll(() => status(repo)).toEqual([]);
    expect(existsSync(join(repo.path, "fresh.txt"))).toBe(false);
  });

  // With a commit selected the lists of the uncommitted changes are not shown, and when a tab opens nothing is selected.
  for (const [state, prepare] of [
    ["a commit is selected", openAtCommit],
    ["nothing is selected", openUnselected],
    ["the details panel is collapsed", openCollapsed],
  ] as const) {
    test(`shows why staging all was refused while ${state}`, async ({ signedIn: page }) => {
      const repo = committed(`menu-stage-refused-${state.replaceAll(" ", "-")}`);
      repo.write("a.txt", "two\n");
      await prepare(page, repo);
      // Another git process holds the index.
      writeFileSync(join(repo.path, ".git", "index.lock"), "");

      await openRowMenu(page);
      await menuItem(page, "Stage all").click();

      await expect(page.getByTestId("repo-notice")).toBeInViewport();
      await expect(page.getByTestId("repo-notice")).toContainText("Could not stage:");
      await expect(page.getByTestId("repo-notice")).toContainText("index.lock");
      await expect(page.getByTestId("write-message")).toHaveCount(0);
      expect(status(repo)).toEqual([" M a.txt"]);
    });
  }

  test("shows why .gitignore was not written while a commit is selected", async ({ signedIn: page }) => {
    const repo = committed("menu-ignore-refused");
    repo.write("fresh.txt", "new\n");
    mkdirSync(join(repo.path, ".gitignore"));
    await openAtCommit(page, repo);

    await openRowMenu(page);
    await menuItem(page, "Ignore the untracked files").click();
    await page.getByTestId("confirmation-confirm").click();

    await expect(page.getByTestId("repo-notice")).toBeInViewport();
    await expect(page.getByTestId("repo-notice")).toContainText("Could not ignore: '.gitignore' is a folder. Nothing was changed.");
    await expectCommitSelected(page);
    expect(status(repo)).toEqual(["?? fresh.txt"]);
  });
});

test.describe("ignoring untracked files", () => {
  test("ignores one file by one line, leaves it on the disk and lists the new .gitignore", async ({ signedIn: page }) => {
    const repo = committed("ignore-file");
    repo.write("logs/run.txt", "run\n");
    repo.write("logs/keep.txt", "keep\n");
    await openWorkingTree(page, repo);

    await openFileMenu(entry(page, "unstaged", "run.txt"));
    await expect(menuItem(page, "Ignore folder logs/")).toBeVisible();
    await expect(menuItem(page, "Ignore *.txt")).toBeVisible();
    await menuItem(page, "Ignore file").click();

    await expect(entry(page, "unstaged", "run.txt")).toHaveCount(0);
    await expect(entry(page, "unstaged", ".gitignore")).toBeVisible();
    await expect(entry(page, "unstaged", "keep.txt")).toBeVisible();
    expect(ignoreFile(repo)).toBe("/logs/run.txt\n");
    expect(existsSync(join(repo.path, "logs", "run.txt"))).toBe(true);
    expect(status(repo)).toEqual(["?? .gitignore", "?? logs/keep.txt"]);
  });

  test("ignores the folder of a file", async ({ signedIn: page }) => {
    const repo = committed("ignore-folder");
    repo.write("logs/run.txt", "run\n");
    repo.write("logs/other.txt", "other\n");
    repo.write("top.txt", "top\n");
    await openWorkingTree(page, repo);

    await openFileMenu(entry(page, "unstaged", "run.txt"));
    await menuItem(page, "Ignore folder logs/").click();

    await expect(entry(page, "unstaged", "run.txt")).toHaveCount(0);
    await expect(entry(page, "unstaged", "other.txt")).toHaveCount(0);
    await expect(entry(page, "unstaged", ".gitignore")).toBeVisible();
    await expect(entry(page, "unstaged", "top.txt")).toBeVisible();
    expect(ignoreFile(repo)).toBe("/logs/\n");
    expect(existsSync(join(repo.path, "logs", "other.txt"))).toBe(true);
  });

  test("ignores every file with the ending, in every folder", async ({ signedIn: page }) => {
    const repo = committed("ignore-ending");
    repo.write("a.log", "a\n");
    repo.write("logs/b.log", "b\n");
    await openWorkingTree(page, repo);

    await openFileMenu(entry(page, "unstaged", "a.log"));
    await menuItem(page, "Ignore *.log").click();

    await expect(entry(page, "unstaged", "a.log")).toHaveCount(0);
    await expect(entry(page, "unstaged", "b.log")).toHaveCount(0);
    await expect(entry(page, "unstaged", ".gitignore")).toBeVisible();
    expect(existsSync(join(repo.path, "a.log")) && existsSync(join(repo.path, "logs", "b.log"))).toBe(true);
  });

  test("ignores several marked files together, one line for each", async ({ signedIn: page }) => {
    const repo = committed("ignore-marked");
    for (const name of ["one.tmp", "two.tmp", "three.tmp"]) repo.write(name, "x\n");
    await openWorkingTree(page, repo);

    await entry(page, "unstaged", "one.tmp").click();
    await entry(page, "unstaged", "two.tmp").click({ modifiers: ["ControlOrMeta"] });
    await openFileMenu(entry(page, "unstaged", "two.tmp"));
    await menuItem(page, "Ignore 2 files").click();

    await expect(entries(page)).toHaveCount(2); // three.tmp and .gitignore
    await expect(entry(page, "unstaged", "three.tmp")).toBeVisible();
    await expect(entry(page, "unstaged", ".gitignore")).toBeVisible();
    expect(ignoreFile(repo).split("\n").filter(Boolean).sort()).toEqual(["/one.tmp", "/two.tmp"]);
  });

  test("offers no folder for a file at the top, and no ignoring for a tracked file", async ({ signedIn: page }) => {
    const repo = committed("ignore-offers");
    repo.write("a.txt", "two\n");
    repo.write("top.txt", "top\n");
    await openWorkingTree(page, repo);

    await openFileMenu(entry(page, "unstaged", "top.txt"));
    await expect(menuItem(page, "Ignore file")).toBeVisible();
    await expect(menuItem(page, "Ignore *.txt")).toBeVisible();
    await expect(page.getByRole("menuitem", { name: /^Ignore folder/ })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);

    await openFileMenu(entry(page, "unstaged", "a.txt"));
    await expect(page.getByRole("menuitem", { name: /^Ignore/ })).toHaveCount(0);
  });

  test("ignores all untracked files after a question, and Cancel changes nothing", async ({ signedIn: page }) => {
    const repo = committed("ignore-all");
    repo.write("a.txt", "two\n");
    for (const name of ["x.tmp", "y.tmp", "sub/z.tmp"]) repo.write(name, "x\n");
    await openAtCommit(page, repo);

    await openRowMenu(page);
    await menuItem(page, "Ignore the untracked files").click();
    await expect(confirmation(page)).toContainText("Ignore 3 untracked files?");
    await expect(confirmation(page)).toContainText(".gitignore at the top of the checkout gets a line for each.");
    await expect(page.getByTestId("confirmation-confirm")).not.toHaveClass(/danger/);
    await expect(page.getByTestId("confirmation-confirm")).toBeFocused();
    await expect(page.getByTestId("confirmation-items").getByRole("listitem")).toHaveText(["sub/z.tmp", "x.tmp", "y.tmp"]);
    await page.getByTestId("confirmation-cancel").click();
    await expect(confirmation(page)).toHaveCount(0);
    expect(existsSync(join(repo.path, ".gitignore"))).toBe(false);

    await openRowMenu(page);
    await menuItem(page, "Ignore the untracked files").click();
    await page.getByTestId("confirmation-confirm").click();

    await expect.poll(() => status(repo)).toEqual([" M a.txt", "?? .gitignore"]);
    await expectCommitSelected(page);
    expect(ignoreFile(repo).split("\n").filter(Boolean).sort()).toEqual(["/sub/z.tmp", "/x.tmp", "/y.tmp"]);
    for (const name of ["x.tmp", "y.tmp", "sub/z.tmp"]) expect(existsSync(join(repo.path, name))).toBe(true);
    await selectWorkingTree(page);
    await expect(entries(page)).toHaveCount(2);
    await expect(entry(page, "unstaged", "a.txt")).toBeVisible();
    await expect(entry(page, "unstaged", ".gitignore")).toBeVisible();
  });

  test("is not answered by the held Enter that chose the entry, and is by a new press", async ({ signedIn: page }) => {
    const repo = committed("ignore-held-enter");
    repo.write("x.tmp", "x\n");
    await openAtCommit(page, repo);
    await openRowMenu(page);
    await menuItem(page, "Ignore the untracked files").focus();

    await page.keyboard.down("Enter");
    await expect(page.getByTestId("confirmation-confirm")).toBeFocused();
    // A key that is still down repeats.
    await page.keyboard.down("Enter");
    await page.keyboard.down("Enter");
    await page.keyboard.up("Enter");
    await expect(confirmation(page)).toBeVisible();
    expect(existsSync(join(repo.path, ".gitignore"))).toBe(false);

    await page.keyboard.press("Enter");

    await expect.poll(() => existsSync(join(repo.path, ".gitignore"))).toBe(true);
  });

  test("does not ignore a .gitignore that is untracked itself", async ({ signedIn: page }) => {
    const repo = committed("ignore-new-gitignore");
    repo.write(".gitignore", "*.bak\n");
    repo.write("other.txt", "x\n");
    await openWorkingTree(page, repo);
    await expect(entry(page, "unstaged", ".gitignore")).toBeVisible();

    await openRowMenu(page);
    await menuItem(page, "Ignore the untracked files").click();
    await expect(confirmation(page)).toContainText("Ignore 1 untracked file?");
    await expect(confirmation(page)).toContainText("The file stays on the disk.");
    await page.getByTestId("confirmation-confirm").click();

    await expect(entry(page, "unstaged", "other.txt")).toHaveCount(0);
    await expect(entry(page, "unstaged", ".gitignore")).toBeVisible();
    expect(ignoreFile(repo)).toBe("*.bak\n/other.txt\n");
  });
});
