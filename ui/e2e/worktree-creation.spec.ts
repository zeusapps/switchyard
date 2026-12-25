import type { Page } from "@playwright/test";
import { existsSync, readFileSync, renameSync, symlinkSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./app";
import { menuItem, sidebarRow } from "./branches";
import { addWorktree, createProject, inside, openTabs, tabNamed, worktreeRow } from "./removal";
import { silentServer } from "./silent-server";
import { Repo, Sandbox, removeFolder } from "./repository";
import { selectWorkingTree } from "./writing";

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

const window = (page: Page) => page.getByTestId("create");
const active = (page: Page, name: string) => expect(page.locator('[data-testid="tab"].active')).toContainText(name);
const newFolder = (repo: Repo, name: string) => inside(sandbox, `${repo.path}-worktrees/${name}`);
const head = (repo: Repo, path: string) => repo.git("-C", path, "rev-parse", "HEAD").trim();

/** A project whose `openspec` and `docs` are links to a shared folder in one worktree; git ignores the first. */
function linkedProject(name: string): { repo: Repo; source: string; shared: string } {
  const repo = createProject(sandbox, name);
  repo.commitFiles("Ignore the shared folder", { ".gitignore": "node_modules/\nopenspec\nopenspec/\n" });
  const source = addWorktree(sandbox, repo, "source");
  const shared = sandbox.folder(`${name}-shared`);
  repo.write(`../${name}-shared/plan.md`, "Plan\n");
  symlinkSync(shared, join(source, "openspec"), "junction");
  symlinkSync(shared, join(source, "docs"), "junction");
  return { repo, source, shared };
}

test("a name and Enter make the worktree from the default branch with the chosen link, and the choice is kept", async ({ signedIn: page }) => {
  const { repo, shared } = linkedProject("enter");
  await openTabs(page, repo.path);

  await page.getByTestId("sidebar-new-worktree").click();
  const dialog = window(page);
  await expect(dialog.getByRole("heading")).toHaveText("New worktree of enter");
  const name = dialog.getByTestId("create-name");
  await expect(name).toBeFocused();
  await expect(dialog.getByTestId("create-action")).toContainText("Starts from main at");
  await expect(dialog.getByTestId("create-link")).toHaveCount(2);
  await expect(dialog.getByTestId("create-link").filter({ hasText: "docs" })).toContainText("Git does not ignore this path");
  await expect(dialog.getByRole("checkbox", { name: "openspec" })).not.toBeChecked();
  await dialog.getByRole("checkbox", { name: "openspec" }).check();
  await name.fill("feature/ABC-123");
  await expect(dialog.getByTestId("create-action")).toContainText(`New branch feature/ABC-123 from main at ${head(repo, repo.path).slice(0, 7)}`);
  await expect(dialog.getByTestId("create-folder")).toHaveValue(/enter-worktrees[\\/]ABC-123$/);
  await name.press("Enter");

  await expect(dialog).toHaveCount(0);
  await active(page, "ABC-123");
  const path = newFolder(repo, "ABC-123");
  expect(readFileSync(join(path, "openspec", "plan.md"), "utf8")).toBe("Plan\n");
  expect(existsSync(join(path, "docs"))).toBe(false);
  expect(readFileSync(join(shared, "plan.md"), "utf8")).toBe("Plan\n");

  // The next time the same link is chosen.
  await page.getByTestId("sidebar-new-worktree").click();
  await expect(dialog.getByRole("checkbox", { name: "openspec" })).toBeChecked();
  await expect(dialog.getByRole("checkbox", { name: "docs" })).not.toBeChecked();
});

test("Escape makes nothing, bad names and a branch that another worktree has are explained", async ({ signedIn: page }) => {
  const repo = createProject(sandbox, "refused");
  addWorktree(sandbox, repo, "work");
  await openTabs(page, repo.path);
  const dialog = window(page);
  const name = dialog.getByTestId("create-name");

  await sidebarRow(page, "local", "main").click({ button: "right" });
  await menuItem(page, "New worktree from here").click();
  await expect(name).toHaveValue("main");
  await expect(name).toBeFocused();
  await name.fill("two words");
  await expect(dialog.getByTestId("create-problem")).not.toBeEmpty();
  await expect(dialog.getByTestId("create-confirm")).toBeDisabled();
  await name.press("Enter");
  await expect(dialog).toHaveCount(1);
  await name.fill("work");
  await expect(dialog.getByTestId("create-action")).toContainText("work is checked out in the worktree refused-work.");
  await dialog.getByTestId("create-open-holder").click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId("tab")).toHaveCount(2);
  await active(page, "work");

  // A worktree whose folder is gone is not offered to be opened.
  const gone = addWorktree(sandbox, repo, "gone");
  await removeFolder(inside(sandbox, gone));
  await page.getByTestId("sidebar-new-worktree").click();
  await name.fill("gone");
  await expect(dialog.getByTestId("create-action")).toContainText("whose folder is gone. Use Forget on it in the Worktrees section");
  await expect(dialog.getByTestId("create-open-holder")).toHaveCount(0);
  await page.keyboard.press("Escape");

  await worktreeRow(page, "refused").click();
  await page.getByTestId("sidebar-new-worktree").click();
  await name.fill("never");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(existsSync(`${repo.path}-worktrees`)).toBe(false);
  expect(repo.git("branch", "--list", "never").trim()).toBe("");
});

test("the start is fetched first, and a fetch that fails is not passed over without a choice", async ({ signedIn: page }) => {
  const repo = createProject(sandbox, "fetching");
  repo.withRemote("fetching-origin.git", "main");
  repo.git("remote", "set-url", "origin", join(sandbox.root, "no-such-remote.git"));
  await openTabs(page, repo.path);
  const dialog = window(page);
  const name = dialog.getByTestId("create-name");

  await page.getByTestId("sidebar-new-worktree").click();
  await name.fill("offline");
  await name.press("Enter");
  await expect(dialog.getByTestId("create-fetch-failed")).toContainText("origin could not be fetched");
  await expect(dialog.getByTestId("create-confirm")).toBeDisabled();
  expect(existsSync(`${repo.path}-worktrees`)).toBe(false);
  await dialog.getByTestId("create-fetch-old").click();
  await expect(dialog.getByTestId("create-action")).toContainText("New branch offline from origin/main at");
  await name.press("Enter");

  await expect(dialog).toHaveCount(0);
  await active(page, "offline");
});

test("a remote that never answers does not stop a worktree from the last known state", async ({ signedIn: page }) => {
  const repo = createProject(sandbox, "silent");
  repo.withRemote("silent-origin.git", "main");
  const server = await silentServer();
  try {
    repo.git("remote", "set-url", "origin", server.url);
    await openTabs(page, repo.path);
    const dialog = window(page);
    const name = dialog.getByTestId("create-name");

    await page.getByTestId("sidebar-new-worktree").click();
    await name.fill("patient");
    await expect(dialog.getByTestId("create-fetching")).toBeVisible();
    await dialog.getByTestId("create-fetch-old").click();
    await expect(dialog.getByTestId("create-old")).toBeVisible();
    await name.press("Enter");

    await expect(dialog).toHaveCount(0);
    await active(page, "patient");
  } finally {
    await server.close();
  }
});

test("the menus of a commit, a remote branch, a tab and the command panel open the window", async ({ signedIn: page }) => {
  const repo = createProject(sandbox, "places");
  repo.commitFiles("Second", { "second.txt": "2\n" });
  const first = repo.git("rev-parse", "HEAD~1").trim();
  repo.git("branch", "feature/cart", first);
  repo.withRemote("places-origin.git", "main", "feature/cart");
  repo.git("branch", "--delete", "--force", "feature/cart");
  await openTabs(page, repo.path);
  const dialog = window(page);

  await page.getByTestId("graph").getByText("Start the project").click({ button: "right" });
  await menuItem(page, "New worktree from here").click();
  await expect(dialog.getByTestId("create-action")).toContainText(`Starts from commit ${first.slice(0, 7)}`);
  await expect(dialog.getByTestId("create-fetching")).toHaveCount(0);
  await page.keyboard.press("Escape");

  await tabNamed(page, "places").locator(".label").click({ button: "right" });
  await menuItem(page, "New worktree").click();
  await expect(dialog.getByTestId("create-name")).toBeFocused();
  await page.keyboard.press("Escape");

  await page.keyboard.press("ControlOrMeta+p");
  await page.getByRole("combobox").fill("New worktree");
  await page.getByRole("combobox").press("Enter");
  await expect(dialog.getByTestId("create-name")).toBeFocused();
  await page.keyboard.press("Escape");

  await sidebarRow(page, "remote-branch", "origin/feature/cart").click({ button: "right" });
  await menuItem(page, "New worktree from here").click();
  await expect(dialog.getByTestId("create-name")).toHaveValue("feature/cart");
  await expect(dialog.getByTestId("create-action")).toContainText("New branch feature/cart that tracks origin/feature/cart");
  await page.setViewportSize({ width: 600, height: 500 });
  await expect(dialog.getByTestId("create-confirm")).toBeInViewport({ ratio: 1 });
  await dialog.getByTestId("create-name").press("Enter");
  await expect(dialog).toHaveCount(0);
  await active(page, "cart");
  expect(head(repo, newFolder(repo, "cart"))).toBe(first);
});

/** The row of All files with exactly this name. */
const listRow = (page: Page, name: string) => page.getByTestId("file-list").locator(".row").filter({ has: page.getByText(name, { exact: true }) });

/** Whether the links that the tests make are junctions, which git takes for folders, and not symbolic links. */
const junctions = process.platform === "win32";

test("a link to a folder opens like a folder in All files, its files are read only, and nothing is discarded through a link", async ({ signedIn: page }) => {
  const { repo, source, shared } = linkedProject("listed");
  repo.write("../listed-shared/notes/guide.md", "# Guide\n\nRead **me** behind the link.\n");
  // A link inside the target. It does not point at a parent: `git status` itself would walk that without end through `docs`.
  symlinkSync(sandbox.folder("listed-other"), join(shared, "notes", "up"), "junction");
  repo.write("../listed-source/own.txt", "my own file\n");
  try {
    await page.request.post("/api/repositories", { data: { path: source } });
    await expect(sidebarRow(page, "local", "main")).toBeVisible();
    await selectWorkingTree(page);
    await page.getByTestId("mode-all").click();
    const list = page.getByTestId("file-list");

    const openspec = listRow(page, "openspec");
    await expect(openspec.getByTestId("link-icon")).toBeVisible();
    await expect(openspec.getByTestId("link-target")).toContainText("listed-shared");
    await expect(openspec).toHaveAttribute("aria-expanded", "false");
    await openspec.click({ button: "right" });
    await expect(menuItem(page, "Open target folder")).toBeVisible();
    await expect(menuItem(page, "Copy target")).toBeVisible();
    await page.keyboard.press("Escape");

    // `docs` is a link that git does not ignore. Git for Windows goes into a junction and lists its files as changes, so the folder
    // starts open and shows each of them once. A symbolic link elsewhere is one change itself, which stays beside its closed folder.
    if (junctions) {
      const docs = listRow(page, "docs");
      await expect(docs).toHaveAttribute("aria-expanded", "true");
      await expect(list.getByText("plan.md", { exact: true })).toHaveCount(1);
      await docs.click();
    } else {
      await expect(list.getByTestId("file-folder").filter({ has: page.getByText("docs", { exact: true }) })).toHaveAttribute("aria-expanded", "false");
      await expect(list.getByTestId("file-entry").filter({ has: page.getByText("docs", { exact: true }) })).toHaveCount(1);
    }
    await expect(list.getByText("plan.md", { exact: true })).toHaveCount(0);

    await openspec.click();
    await expect(openspec).toHaveAttribute("aria-expanded", "true");
    await listRow(page, "notes").click();
    const guide = listRow(page, "guide.md");
    await expect(guide).toHaveCount(1);
    // The link inside the target is one row that does not open.
    await expect(listRow(page, "up").getByTestId("entry-type")).toHaveText("link");
    await expect(listRow(page, "up")).not.toHaveAttribute("aria-expanded", /.*/);
    await guide.hover();
    await expect(guide.locator("button")).toHaveCount(0);
    await guide.click();
    await expect(page.getByTestId("diff-path")).toHaveText("openspec/notes/guide.md");
    await expect(page.getByTestId("diff-target")).toHaveText("In the working folder, behind the link openspec");
    await expect(page.getByTestId("markdown-document").locator("strong")).toHaveText("me");
    await expect(page.getByTestId("choice-bar")).toHaveCount(0);
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => undefined);
    await page.getByTestId("copy-path").click();
    await expect(page.getByTestId("copy-path")).toHaveText("Copied");
    await guide.click({ button: "right" });
    for (const item of ["Open file", "Copy file path", "Open target folder", "Copy target"]) await expect(menuItem(page, item)).toBeVisible();
    for (const item of ["Stage", "Discard changes", "Open in editor"]) await expect(menuItem(page, item)).toHaveCount(0);
    await page.keyboard.press("Escape");

    // The target is read again when its folder is opened.
    repo.write("../listed-shared/notes/later.txt", "later\n");
    await listRow(page, "notes").click();
    await listRow(page, "notes").click();
    await expect(listRow(page, "later.txt")).toHaveCount(1);

    // A staged file keeps the uncommitted changes, and so the list, when the discard takes everything else.
    if (!junctions) {
      repo.write("../listed-source/kept.txt", "kept\n");
      repo.git("-C", source, "add", "kept.txt");
      // All files lists it twice: with its change in the staged group, and as an unchanged file of the working folder in the unstaged
      // group. Between the write and `git add` it is one row too, an untracked one.
      await expect(page.locator('[id^="file-row-staged:"]').filter({ has: page.getByText("kept.txt", { exact: true }) })).toHaveCount(1);
      await expect(page.getByTestId("file-entry-unchanged").filter({ has: page.getByText("kept.txt", { exact: true }) })).toHaveCount(1);
    }
    await page.getByTestId("discard-all").click();
    await page.getByTestId("confirmation-confirm").click();
    if (junctions) {
      await expect(page.getByTestId("write-message")).toContainText("behind the link 'docs'");
      expect(readFileSync(join(source, "own.txt"), "utf8")).toBe("my own file\n");
    } else {
      // Nothing is behind a link for git: the link itself and the own file are discarded, and the target keeps its files.
      await expect.poll(() => existsSync(join(source, "docs")) || existsSync(join(source, "own.txt"))).toBe(false);
      await expect(page.getByTestId("file-group").filter({ hasText: "Unstaged" }).getByTestId("group-count")).toHaveText("0 files");
    }
    expect(readFileSync(join(shared, "plan.md"), "utf8")).toBe("Plan\n");
    expect(readFileSync(join(shared, "notes", "guide.md"), "utf8")).toContain("behind the link");

    // A target that goes while its folder is open: the row says so, and nothing behind it stays.
    unlinkSync(join(shared, "notes", "up"));
    await removeFolder(inside(sandbox, join(shared, "notes")));
    await openspec.click();
    await expect(openspec).toHaveAttribute("aria-expanded", "false");
    await openspec.click();
    await expect(openspec).toHaveAttribute("aria-expanded", "true");
    // The new read has arrived: it still lists `plan.md`, and the folder that went is not in it.
    await expect(list.getByText("plan.md", { exact: true })).toHaveCount(1);
    await expect(listRow(page, "notes")).toHaveCount(0);
    await expect(guide).toHaveCount(0);
  } finally {
    // The links go first, so that no clean-up follows one.
    for (const link of [join(source, "openspec"), join(source, "docs"), join(shared, "notes", "up")]) if (existsSync(link)) unlinkSync(link);
  }
});

test("without changes, All files of the checked-out commit shows the ignored link and opens the files behind it", async ({ signedIn: page }) => {
  const repo = createProject(sandbox, "clean");
  repo.commitFiles("Ignore the shared documents", { ".gitignore": "docs\ndocs/\n" });
  const source = addWorktree(sandbox, repo, "source");
  const shared = sandbox.folder("clean-shared");
  repo.write("../clean-shared/doc-1.md", "# Shared document\n\nText.\n");
  symlinkSync(shared, join(source, "docs"), "junction");
  try {
    await page.request.post("/api/repositories", { data: { path: source } });
    await expect(sidebarRow(page, "local", "main")).toBeVisible();
    const commit = (subject: string) => page.getByTestId("graph").getByText(subject, { exact: true });
    await commit("Ignore the shared documents").click();
    await page.getByTestId("mode-all").click();

    const docs = listRow(page, "docs");
    await expect(docs).toHaveAttribute("aria-expanded", "false");
    await expect(docs.getByTestId("link-target")).toContainText("clean-shared");
    await docs.click({ button: "right" });
    await expect(menuItem(page, "Open target folder")).toBeVisible();
    await page.keyboard.press("Escape");
    await docs.click();
    await listRow(page, "doc-1.md").click();
    await expect(page.getByTestId("diff-path")).toHaveText("docs/doc-1.md");
    await expect(page.getByTestId("diff-target")).toHaveText("In the working folder, behind the link docs");
    await expect(page.getByTestId("diff-status")).toHaveCount(0);
    await expect(page.getByTestId("markdown-document")).toContainText("Shared document");

    // Another commit is another version: it has no links of the working folder.
    await page.getByTestId("close-diff").click();
    await commit("Start the project").click();
    await expect(listRow(page, "readme.md")).toHaveCount(1);
    await expect(listRow(page, "docs")).toHaveCount(0);

    // With a change the links are in the uncommitted changes, and not in the commit.
    await commit("Ignore the shared documents").click();
    await expect(listRow(page, "docs")).toHaveCount(1);
    repo.write("../clean-source/own.txt", "my own file\n");
    await expect(page.getByTestId("graph").getByText("Uncommitted changes")).toBeVisible();
    await expect(listRow(page, "docs")).toHaveCount(0);

    // A target that goes while a folder below the link is open: the link stays as a row that says so, readable also in a narrow window.
    repo.write("../clean-shared/sub/deep.md", "deep\n");
    await selectWorkingTree(page);
    await docs.click();
    await listRow(page, "sub").click();
    await expect(listRow(page, "deep.md")).toHaveCount(1);
    renameSync(shared, `${shared}-away`);
    repo.write("../clean-source/second.txt", "second\n");
    await expect(docs.getByTestId("link-missing")).toBeVisible();
    repo.write("../clean-source/third.txt", "third\n");
    await expect(listRow(page, "third.txt")).toHaveCount(1);
    await expect(docs.getByTestId("link-missing")).toBeVisible();
    await page.setViewportSize({ width: 600, height: 700 });
    await expect.poll(() => docs.getByTestId("file-name").evaluate((name) => name.scrollWidth <= name.clientWidth)).toBe(true);
  } finally {
    unlinkSync(join(source, "docs"));
  }
});
