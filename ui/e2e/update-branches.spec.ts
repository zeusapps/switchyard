import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { Sandbox, git } from "./repository";
import type { Repo } from "./repository";
import { command, menuItem, notice, openWithRemote, pushFromElsewhere, remoteOf, sidebarRow, toolbar } from "./branches";
import { openRepo } from "./writing";

// Pull, Push and Update all branches for branches that are not checked out (step 8h).

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

const note = (page: Page) => page.getByTestId("sync-note");
const behind = (page: Page, branch: string) => sidebarRow(page, "local", branch).getByTestId("behind");
const hash = (repo: Repo, ref: string) => repo.git("rev-parse", ref).trim();
const current = (repo: Repo) => repo.git("branch", "--show-current").trim();

/** A branch with the same name on the remote, made from main, which stays checked out. */
function branch(repo: Repo, name: string): void {
  repo.git("branch", name);
  repo.git("push", "--quiet", "--set-upstream", "origin", name);
}

/** A commit of the user's own on a branch; main is checked out again afterwards. */
function commitOn(repo: Repo, name: string, file: string): void {
  repo.git("switch", "--quiet", name);
  repo.commit(`Mine on ${name}`, { file });
  repo.git("switch", "--quiet", "main");
}

/** A repository with `feature` one commit behind its upstream and `main` checked out. Answers the upstream's commit. */
async function featureBehind(page: Page, name: string, extra?: (repo: Repo) => void): Promise<{ repo: Repo; theirs: string }> {
  let theirs = "";
  const repo = await openWithRemote(page, sandbox, name, (r) => {
    branch(r, "feature");
    theirs = pushFromElsewhere(r, sandbox, `${name}-sam`, "feature");
    r.git("fetch", "--quiet");
    extra?.(r);
  });
  await expect(behind(page, "feature")).toHaveText("↓1");
  return { repo, theirs };
}

async function openMenu(page: Page, branchName: string): Promise<void> {
  await sidebarRow(page, "local", branchName).click({ button: "right" });
  await expect(page.getByRole("menu")).toBeVisible();
}

test("Pull in a branch's menu moves only that branch and leaves the uncommitted changes", async ({ signedIn: page }) => {
  const { repo, theirs } = await featureBehind(page, "ub-menu", (r) => r.write("notes.txt", "dirty\n"));
  const main = hash(repo, "main");
  await openMenu(page, "feature");
  await expect(page.getByRole("menuitem").filter({ hasText: /^(Check out|Pull|Push|Rename|Delete)/ })).toHaveText(["Check out", "Check out and pull", "Pull", "Push", "Rename", "Delete"]);
  await menuItem(page, "Pull").click();
  await expect(note(page)).toHaveText("feature: Fast-forwarded.");
  await expect(behind(page, "feature")).toHaveCount(0);
  expect(hash(repo, "feature")).toBe(theirs);
  expect(hash(repo, "main")).toBe(main);
  expect(current(repo)).toBe("main");
  expect(repo.git("status", "--porcelain").trim()).toBe("M notes.txt");
});

test("the behind count pulls on a click without selecting, and keeps the keyboard and the row's name as they were", async ({ signedIn: page }) => {
  const { repo, theirs } = await featureBehind(page, "ub-count");
  await expect(behind(page, "feature")).toHaveAttribute("title", "Pull feature: 1 commit behind");
  await expect(behind(page, "feature")).toHaveAttribute("tabindex", "-1");
  await expect(sidebarRow(page, "local", "feature")).toHaveAccessibleName("feature 1 behind");
  await page.getByTestId("sidebar-tree").focus();
  const focused = await page.getByTestId("sidebar-tree").getAttribute("aria-activedescendant");
  await behind(page, "feature").click();
  await expect(note(page)).toHaveText("feature: Fast-forwarded.");
  await expect(behind(page, "feature")).toHaveCount(0);
  await expect(page.getByTestId("sidebar-tree")).toBeFocused();
  expect(await page.getByTestId("sidebar-tree").getAttribute("aria-activedescendant")).toBe(focused);
  await expect(page.getByTestId("graph").locator('app-graph-row[aria-selected="true"]')).toHaveCount(0);
  expect(hash(repo, "feature")).toBe(theirs);
  expect(current(repo)).toBe("main");
});

test("a double click on the behind count pulls once and checks nothing out", async ({ signedIn: page }) => {
  const { repo, theirs } = await featureBehind(page, "ub-double");
  let pulls = 0;
  let checkouts = 0;
  page.on("request", (request) => {
    if (request.method() !== "POST") return;
    if (request.url().endsWith("/sync")) pulls++;
    else if (request.url().includes("/checkout")) checkouts++;
  });
  await behind(page, "feature").dblclick();
  await expect(note(page)).toHaveText("feature: Fast-forwarded.");
  expect(hash(repo, "feature")).toBe(theirs);
  expect([pulls, checkouts, current(repo)]).toEqual([1, 0, "main"]);
});

test("a diverged branch offers Check out, and after it Pull and merge and Pull and rebase", async ({ signedIn: page }) => {
  const { repo } = await featureBehind(page, "ub-diverged", (r) => commitOn(r, "feature", "mine.txt"));
  const mine = hash(repo, "feature");
  await behind(page, "feature").click();
  await expect(notice(page)).toContainText("The branch 'feature' has diverged");
  await expect(page.getByTestId("repo-notice-pull-merge")).toHaveCount(0);
  expect(hash(repo, "feature")).toBe(mine);
  await page.getByTestId("repo-notice-checkout").click();
  await expect(page.getByTestId("repo-notice")).toHaveCount(0);
  await toolbar(page, "pull").click();
  await expect(page.getByTestId("repo-notice-pull-merge")).toBeVisible();
  await expect(page.getByTestId("repo-notice-pull-rebase")).toBeVisible();
  expect(current(repo)).toBe("feature");
});

test("Push of a branch that is not checked out moves only its remote branch", async ({ signedIn: page }) => {
  const repo = await openWithRemote(page, sandbox, "ub-push", (r) => {
    branch(r, "feature");
    commitOn(r, "feature", "mine.txt");
    r.commit("Unpushed on main", { file: "main.txt" });
  });
  const remoteMain = git(remoteOf(repo), ["rev-parse", "main"]).trim();
  await command(page, "Push feature");
  await expect(note(page)).toHaveText("feature: Pushed.");
  expect(git(remoteOf(repo), ["rev-parse", "feature"]).trim()).toBe(hash(repo, "feature"));
  expect(git(remoteOf(repo), ["rev-parse", "main"]).trim()).toBe(remoteMain);
  expect(current(repo)).toBe("main");
});

test("a rejected push of another branch offers Check out and a force push of that branch", async ({ signedIn: page }) => {
  const { repo } = await featureBehind(page, "ub-rejected", (r) => commitOn(r, "feature", "mine.txt"));
  const main = hash(repo, "main");
  const remoteMain = git(remoteOf(repo), ["rev-parse", "main"]).trim();
  await openMenu(page, "feature");
  await menuItem(page, "Push").click();
  await expect(notice(page)).toContainText("feature: ");
  await expect(page.getByTestId("repo-notice-pull")).toHaveCount(0);
  await expect(page.getByTestId("repo-notice-checkout")).toBeVisible();
  await page.getByTestId("repo-notice-force").click();
  await expect(page.getByTestId("confirmation")).toContainText("Force push feature to origin/feature?");
  await expect(page.getByTestId("confirmation-items")).toContainText("Pushed from ub-rejected-sam");
  await page.getByTestId("confirmation-confirm").click();
  await expect(note(page)).toHaveText("feature: Pushed.");
  expect(git(remoteOf(repo), ["rev-parse", "feature"]).trim()).toBe(hash(repo, "feature"));
  expect(git(remoteOf(repo), ["rev-parse", "main"]).trim()).toBe(remoteMain);
  expect([current(repo), hash(repo, "main")]).toEqual(["main", main]);
});

test("Check out and pull checks the branch out at its upstream's commit", async ({ signedIn: page }) => {
  const { repo, theirs } = await featureBehind(page, "ub-checkout-pull");
  await openMenu(page, "feature");
  await menuItem(page, "Check out and pull").click();
  await expect.poll(() => hash(repo, "feature")).toBe(theirs);
  expect(current(repo)).toBe("feature");
});

test("Check out and pull pulls nothing when the checkout is refused", async ({ signedIn: page }) => {
  const repo = await openWithRemote(page, sandbox, "ub-refused", (r) => {
    branch(r, "feature");
    commitOn(r, "feature", "shared.txt");
    r.git("push", "--quiet", "origin", "feature");
    pushFromElsewhere(r, sandbox, "ub-refused-sam", "feature");
    r.git("fetch", "--quiet");
    r.write("shared.txt", "in the way\n");
  });
  const before = [hash(repo, "feature"), hash(repo, "main")];
  await openMenu(page, "feature");
  await menuItem(page, "Check out and pull").click();
  await expect(notice(page)).toContainText("shared.txt");
  expect([hash(repo, "feature"), hash(repo, "main")]).toEqual(before);
  expect(current(repo)).toBe("main");
  await expect(behind(page, "feature")).toHaveText("↓1");
});

test("a branch that another worktree has is pulled there, and that worktree's tab follows", async ({ signedIn: page }) => {
  let folder = "";
  const { repo, theirs } = await featureBehind(page, "ub-worktree", (r) => {
    folder = sandbox.folder("ub-worktree-wt");
    r.git("worktree", "add", "--quiet", folder, "feature");
  });
  await openRepo(page, { path: folder } as Repo);
  const tabs = page.getByTestId("tab-list").getByRole("tab");
  // The tabs of one repository form a group; the worktree's tab comes second.
  await tabs.nth(1).click();
  await expect(toolbar(page, "pull").getByTestId("toolbar-behind")).toHaveText("1");
  await tabs.first().click();
  // The tab becomes active when the server answers; a menu of the other tab's branches would close then.
  await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
  await openMenu(page, "feature");
  await expect(menuItem(page, "Check out and pull")).toHaveCount(0);
  await menuItem(page, "Pull in worktree ub-worktree-wt").click();
  await expect(note(page)).toHaveText("feature: Fast-forwarded.");
  expect(git(folder, ["rev-parse", "HEAD"]).trim()).toBe(theirs);
  expect(git(folder, ["status", "--porcelain"]).trim()).toBe("");
  expect(current(repo)).toBe("main");
  await tabs.nth(1).click();
  await expect(toolbar(page, "pull").getByTestId("toolbar-behind")).toHaveCount(0);
  await expect(page.getByTestId("graph")).toContainText("Pushed from ub-worktree-sam");
});

test("a diverged branch of another worktree offers to open that worktree", async ({ signedIn: page }) => {
  await featureBehind(page, "ub-held", (r) => {
    commitOn(r, "feature", "mine.txt");
    r.git("worktree", "add", "--quiet", sandbox.folder("ub-held-wt"), "feature");
  });
  await behind(page, "feature").click();
  await expect(notice(page)).toContainText("diverged");
  await expect(page.getByTestId("repo-notice-checkout")).toHaveCount(0);
  await page.getByTestId("repo-notice-open-worktree").click();
  await expect(page.getByTestId("tab-list").getByRole("tab", { selected: true })).toContainText("wt");
});

test("Update all branches moves what is only behind and names what it left out", async ({ signedIn: page }) => {
  const theirs: Record<string, string> = {};
  const repo = await openWithRemote(page, sandbox, "ub-all", (r) => {
    for (const name of ["feature/a", "feature/b", "ABC-101"]) branch(r, name);
    for (const name of ["main", "feature/a", "feature/b", "ABC-101"]) theirs[name] = pushFromElsewhere(r, sandbox, `ub-all-sam-${name.replace("/", "-")}`, name);
    commitOn(r, "feature/b", "mine.txt");
    r.git("worktree", "add", "--quiet", sandbox.folder("ub-all-wt"), "ABC-101");
  });
  const kept = [hash(repo, "feature/b"), hash(repo, "ABC-101")];
  await page.getByTestId("toolbar-pull-menu").click();
  await menuItem(page, "Update all branches").click();
  await expect(note(page)).toHaveText("Updated 2 branches.");
  await expect(page.getByTestId("left-out").getByRole("listitem")).toHaveText(["ABC-101checked out in worktree ub-all-wt", "feature/bhas diverged"]);
  expect([hash(repo, "main"), hash(repo, "feature/a")]).toEqual([theirs["main"], theirs["feature/a"]]);
  expect([hash(repo, "feature/b"), hash(repo, "ABC-101")]).toEqual(kept);
  await page.getByTestId("repo-notice-dismiss").click();
  await expect(page.getByTestId("repo-notice")).toHaveCount(0);
});

test("with a detached HEAD Pull is disabled and Update all branches can be chosen", async ({ signedIn: page }) => {
  const { repo, theirs } = await featureBehind(page, "ub-detached", (r) => r.git("switch", "--quiet", "--detach"));
  await expect(toolbar(page, "pull")).toHaveAttribute("aria-disabled", "true");
  await command(page, "Update all branches");
  await expect(note(page)).toHaveText("Updated 1 branch.");
  await expect(page.getByTestId("repo-notice")).toHaveCount(0);
  expect(hash(repo, "feature")).toBe(theirs);
});
