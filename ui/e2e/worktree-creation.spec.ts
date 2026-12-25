import type { Page } from "@playwright/test";
import { existsSync, readFileSync, symlinkSync } from "node:fs";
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

test("All files shows the links of the working folder, and nothing behind them", async ({ signedIn: page }) => {
  const { source } = linkedProject("listed");
  await page.request.post("/api/repositories", { data: { path: source } });
  await expect(sidebarRow(page, "local", "main")).toBeVisible();
  await selectWorkingTree(page);
  await page.getByTestId("mode-all").click();
  const list = page.getByTestId("file-list");

  const openspec = list.locator(".row").filter({ has: page.getByText("openspec", { exact: true }) });
  await expect(openspec.getByTestId("link-icon")).toBeVisible();
  await expect(openspec.getByTestId("link-target")).toContainText("listed-shared");
  await expect(openspec).not.toHaveAttribute("aria-expanded", /.*/);
  await openspec.click();
  // The one plan.md is the change behind `docs`, a link that git does not ignore; nothing behind `openspec` is listed.
  await expect(list.getByText("plan.md", { exact: true })).toHaveCount(1);
  await openspec.click({ button: "right" });
  await expect(menuItem(page, "Open target folder")).toBeVisible();
  await expect(menuItem(page, "Copy target")).toBeVisible();
  await expect(menuItem(page, "Copy file path")).toBeVisible();
});
