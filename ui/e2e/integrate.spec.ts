import type { Page } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./app";
import { Sandbox, git, type Repo } from "./repository";
import { command, commandTitles, menuItem, notice, remoteOf, toolbar } from "./branches";
import { barText, barConflicted as conflicted, diverged, dragAndDrop, dropMenu, featureAhead, label, localRow, open } from "./integration";

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

const head = (repo: { git(...args: string[]): string }) => repo.git("rev-parse", "HEAD").trim();
const parents = (repo: { git(...args: string[]): string }, ref = "HEAD") => repo.git("rev-list", "--parents", "-n", "1", ref).trim().split(" ").length - 1;

test.describe("fast-forward, merge and rebase from the drop menu", () => {
  test("fast-forwards the target to the dragged branch without a new commit", async ({ signedIn: page }) => {
    const repo = await open(page, featureAhead(sandbox, "ff-run"));
    const feature = repo.git("rev-parse", "feature").trim();
    await dragAndDrop(page, localRow(page, "feature"), localRow(page, "main"));
    await menuItem(page, "Fast-forward main to feature").click();
    await expect.poll(() => head(repo)).toBe(feature);
    expect(repo.git("rev-list", "--count", "main").trim()).toBe("4");
    await expect(page.getByTestId("operation-bar")).toHaveCount(0);
  });

  test("merges with a merge commit and git's own message, also when a fast-forward was possible, and the graph joins the lanes", async ({ signedIn: page }) => {
    const repo = await open(page, featureAhead(sandbox, "mg-run"));
    const feature = repo.git("rev-parse", "feature").trim();
    await dragAndDrop(page, localRow(page, "feature"), localRow(page, "main"));
    await menuItem(page, "Merge feature into main").click();
    await expect.poll(() => parents(repo)).toBe(2);
    expect(repo.git("log", "-1", "--format=%s").trim()).toBe("Merge branch 'feature'");
    expect(repo.git("rev-parse", "HEAD^2").trim()).toBe(feature);
    await expect(page.getByTestId("graph").locator('[data-testid="node"][data-node="merge"]')).toHaveCount(1);
    await expect(page.getByTestId("graph").getByText("Merge branch 'feature'")).toBeVisible();
  });

  test("checks the target out first and says so, then merges there", async ({ signedIn: page }) => {
    const repo = await open(page, diverged(sandbox, "mg-first"));
    await dragAndDrop(page, localRow(page, "main"), localRow(page, "feature"));
    await menuItem(page, "Merge main into feature (feature will be checked out first)").click();
    await expect.poll(() => repo.git("branch", "--show-current").trim()).toBe("feature");
    await expect.poll(() => parents(repo)).toBe(2);
    expect(repo.git("log", "-1", "--format=%s").trim()).toBe("Merge branch 'main' into feature");
    await expect(localRow(page, "feature").getByRole("img", { name: "checked out" })).toBeVisible();
  });

  test("rebases the dragged branch onto the target after checking it out, and the commits are replayed", async ({ signedIn: page }) => {
    const repo = await open(page, diverged(sandbox, "rb-run"));
    const main = repo.git("rev-parse", "main").trim();
    await dragAndDrop(page, localRow(page, "feature"), localRow(page, "main"));
    await menuItem(page, "Rebase feature onto main (feature will be checked out first)").click();
    await expect.poll(() => repo.git("branch", "--show-current").trim()).toBe("feature");
    await expect.poll(() => repo.git("rev-parse", "feature~2").trim()).toBe(main);
    expect(repo.git("log", "--format=%s", "-2").trim().split("\n")).toEqual(["Feature two", "Feature one"]);
    expect(repo.git("rev-parse", "main").trim()).toBe(main);
  });

  test("asks before a rebase that rewrites pushed commits, says how many and that a force push follows, and nothing runs until it is confirmed", async ({ signedIn: page }) => {
    const repo = await open(page, diverged(sandbox, "rb-pushed", (r) => {
      r.withRemote("rb-pushed-origin.git", "main", "feature");
    }));
    const feature = repo.git("rev-parse", "feature").trim();
    await dragAndDrop(page, localRow(page, "feature"), localRow(page, "main"));
    await menuItem(page, "Rebase feature onto main (feature will be checked out first)").click();
    const question = page.getByTestId("confirmation");
    await expect(question).toContainText("2 commits of feature are already on a remote, so feature will need a force push.");
    expect(repo.git("rev-parse", "feature").trim()).toBe(feature);
    await page.getByTestId("confirmation-cancel").click();
    expect(repo.git("rev-parse", "feature").trim()).toBe(feature);
    expect(repo.git("branch", "--show-current").trim()).toBe("main");
    await dragAndDrop(page, localRow(page, "feature"), localRow(page, "main"));
    await menuItem(page, "Rebase feature onto main (feature will be checked out first)").click();
    await page.getByTestId("confirmation-confirm").click();
    await expect.poll(() => repo.git("rev-parse", "feature").trim()).not.toBe(feature);
    expect(repo.git("rev-list", "--count", "origin/feature..feature").trim()).toBe("3");
  });

  test("does not ask when the branch has no pushed commits", async ({ signedIn: page }) => {
    const repo = await open(page, diverged(sandbox, "rb-local", (r) => r.withRemote("rb-local-origin.git", "main")));
    await dragAndDrop(page, localRow(page, "feature"), localRow(page, "main"));
    await menuItem(page, "Rebase feature onto main (feature will be checked out first)").click();
    await expect.poll(() => repo.git("branch", "--show-current").trim()).toBe("feature");
    await expect(page.getByTestId("confirmation")).toHaveCount(0);
  });

  test("a modified file in the way stops the merge with git's message and changes nothing", async ({ signedIn: page }) => {
    const repo = await open(page, diverged(sandbox, "mg-way", (r) => r.commit("Feature file on main", { file: "feature.txt" })));
    // `feature` also adds feature.txt, so an uncommitted change to it is in the way of the merge.
    repo.write("feature.txt", "my own work\n");
    repo.git("add", "feature.txt");
    const before = head(repo);
    await dragAndDrop(page, localRow(page, "feature"), localRow(page, "main"));
    await menuItem(page, "Merge feature into main").click();
    await expect(notice(page)).toContainText("feature.txt");
    expect(head(repo)).toBe(before);
    expect(repo.git("status", "--porcelain").trim()).toBe("M  feature.txt");
    await expect(page.getByTestId("operation-bar")).toHaveCount(0);
  });

  test("refuses when a branch moved after the menu was read, and says to look again", async ({ signedIn: page }) => {
    const repo = await open(page, featureAhead(sandbox, "mg-moved"));
    await dragAndDrop(page, localRow(page, "feature"), localRow(page, "main"));
    await expect(menuItem(page, "Merge feature into main")).toBeVisible();
    repo.git("switch", "--quiet", "feature");
    repo.commit("Moved on", { file: "moved.txt" });
    repo.git("switch", "--quiet", "main");
    const before = head(repo);
    await menuItem(page, "Merge feature into main").click();
    await expect(notice(page)).toContainText("The branches changed; look again.");
    expect(head(repo)).toBe(before);
  });
});

test.describe("integration from the keyboard", () => {
  test("the menu of another branch offers merge, rebase and fast-forward against the checked-out branch, opened with Shift+F10", async ({ signedIn: page }) => {
    const repo = await open(page, diverged(sandbox, "kb-menu"));
    const feature = repo.git("rev-parse", "feature").trim();
    await page.getByTestId("sidebar-tree").focus();
    await page.keyboard.press("ArrowDown");
    // Rows: section, feature, main.
    await expect(localRow(page, "feature")).toHaveAttribute("data-focused", "true");
    await page.keyboard.press("Shift+F10");
    await expect(dropMenu(page).getByRole("menuitem", { name: /into main|onto feature|to feature/ })).toHaveText([
      "Merge feature into main",
      "Rebase main onto feature",
    ]);
    await page.getByRole("menuitem", { name: "Merge feature into main", exact: true }).click();
    await expect.poll(() => parents(repo)).toBe(2);
    expect(repo.git("rev-parse", "HEAD^2").trim()).toBe(feature);
  });

  test("leaves fast-forward out where it cannot run, and offers no integration on the checked-out branch", async ({ signedIn: page }) => {
    await open(page, diverged(sandbox, "kb-ff"));
    await localRow(page, "feature").click({ button: "right" });
    await expect(menuItem(page, "Merge feature into main")).toBeVisible();
    await expect(menuItem(page, "Rebase main onto feature")).toBeVisible();
    await expect(menuItem(page, "Fast-forward main to feature")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await localRow(page, "main").click({ button: "right" });
    await expect(menuItem(page, "Check out")).toHaveCount(0);
    await expect(page.getByRole("menuitem", { name: /Merge|Rebase|Fast-forward/ })).toHaveCount(0);
    await expect(menuItem(page, "Delete")).toHaveCount(0);
  });

  test("a graph label has the same entries, and a remote branch can be merged in", async ({ signedIn: page }) => {
    const repo = await open(page, diverged(sandbox, "kb-remote", (r) => r.withRemote("kb-remote-origin.git", "main", "feature")));
    await label(page, "feature").click({ button: "right" });
    await expect(menuItem(page, "Merge feature into main")).toBeVisible();
    await page.keyboard.press("Escape");
    await localRow(page, "main").click();
    await page.getByTestId("sidebar-row").filter({ hasText: /^feature$/ }).last().click({ button: "right" });
    await expect(menuItem(page, "Merge origin/feature into main")).toBeVisible();
    await menuItem(page, "Merge origin/feature into main").click();
    await expect.poll(() => parents(repo)).toBe(2);
  });

  test("the command panel lists the same actions and runs one after reading what can run", async ({ signedIn: page }) => {
    const repo = await open(page, featureAhead(sandbox, "kb-panel"));
    expect(await commandTitles(page, "feature")).toEqual(expect.arrayContaining(["Merge feature into main", "Rebase main onto feature", "Fast-forward main to feature"]));
    await command(page, "Fast-forward main to feature");
    await expect.poll(() => head(repo)).toBe(repo.git("rev-parse", "feature").trim());
    // Now they are together: choosing merge says so.
    await command(page, "Merge feature into main");
    await expect(notice(page)).toContainText("feature and main are already together.");
  });

  test("the command panel says why a fast-forward cannot run", async ({ signedIn: page }) => {
    await open(page, diverged(sandbox, "kb-panel-no"));
    await command(page, "Fast-forward main to feature");
    await expect(notice(page)).toContainText("main cannot be fast-forwarded to feature");
  });
});

test.describe("pull when diverged", () => {
  test("offers Pull and merge, and Pull and rebase, in the notice, and merges the upstream in", async ({ signedIn: page }) => {
    const { repo } = await prepared(page, "pm-merge");
    await toolbar(page, "pull").click();
    await expect(notice(page)).toContainText("diverged");
    await expect(page.getByTestId("repo-notice-pull-merge")).toBeVisible();
    await expect(page.getByTestId("repo-notice-pull-rebase")).toBeVisible();
    await page.getByTestId("repo-notice-pull-merge").click();
    await expect.poll(() => parents(repo)).toBe(2);
    expect(repo.git("rev-list", "--count", "HEAD..origin/main").trim()).toBe("0");
    await expect(page.getByTestId("repo-notice")).toHaveCount(0);
  });

  test("Pull and rebase replays the branch's own commit on top of the upstream's", async ({ signedIn: page }) => {
    const { repo, theirs } = await prepared(page, "pm-rebase");
    await toolbar(page, "pull").click();
    await page.getByTestId("repo-notice-pull-rebase").click();
    await expect.poll(() => repo.git("rev-parse", "HEAD~1").trim()).toBe(theirs);
    expect(repo.git("log", "-1", "--format=%s").trim()).toBe("Mine");
    expect(parents(repo)).toBe(1);
  });

  test("neither follows pull.rebase silently: the choice made decides", async ({ signedIn: page }) => {
    // Set before the app opens the repository: a read of the app at the moment git replaces the configuration file fails on Windows.
    const { repo } = await prepared(page, "pm-config", false, false, (made) => made.git("config", "pull.rebase", "true"));
    await toolbar(page, "pull").click();
    await page.getByTestId("repo-notice-pull-merge").click();
    await expect.poll(() => parents(repo)).toBe(2);
  });

  test("Pull and merge stops on conflicts as a state with the bar, and the command panel offers both", async ({ signedIn: page }) => {
    const { repo } = await prepared(page, "pm-conflict", true);
    expect((await commandTitles(page, "Pull and")).filter((title) => title.startsWith("Pull and"))).toEqual(["Pull and merge", "Pull and rebase"]);
    await command(page, "Pull and merge");
    await expect(barText(page)).toContainText("Merging");
    await expect(conflicted(page)).toHaveText("1 conflicted file");
    await expect(page.getByTestId("sync-note")).toHaveText("Stopped on conflicts.");
    await expect(page.getByTestId("repo-notice")).toHaveCount(0);
    expect(repo.git("status", "--porcelain").trim()).toContain("UU notes.txt");
  });

  test("Pull and rebase on a diverged branch whose commits a remote branch holds asks first", async ({ signedIn: page }) => {
    const { repo } = await prepared(page, "pm-question", false, true);
    await command(page, "Pull and rebase");
    await expect(page.getByTestId("confirmation")).toContainText("1 commit of main is also on another remote branch, which keeps the old one.");
    await expect(page.getByTestId("confirmation")).not.toContainText("force push");
    await page.getByTestId("confirmation-cancel").click();
    expect(repo.git("branch", "--show-current").trim()).toBe("main");
    await expect(page.getByTestId("operation-bar")).toHaveCount(0);
  });

  /** A repository where `main` has a local commit and its upstream has one from elsewhere; the fetch has brought it in. */
  async function prepared(page: Page, name: string, conflict = false, pushedElsewhere = false, configure?: (repo: Repo) => void) {
    const repo = sandbox.create(name);
    repo.commit("First commit");
    repo.commit("Second commit", { file: "second.txt" });
    repo.withRemote(`${name}-origin.git`, "main");
    configure?.(repo);
    await open(page, repo);
    const other = sandbox.folder(`${name}-sam`);
    git(other, ["clone", "--quiet", remoteOf(repo), "."]);
    const identity = { GIT_AUTHOR_NAME: "Sam Sample", GIT_AUTHOR_EMAIL: "sam@example.test", GIT_COMMITTER_NAME: "Sam Sample", GIT_COMMITTER_EMAIL: "sam@example.test" };
    writeFileSync(join(other, conflict ? "notes.txt" : "theirs.txt"), "theirs\n");
    git(other, ["add", "--all"], identity);
    git(other, ["commit", "--quiet", "-m", "Theirs"], identity);
    git(other, ["push", "--quiet", "origin", "main"], identity);
    const theirs = git(other, ["rev-parse", "HEAD"]).trim();
    repo.write(conflict ? "notes.txt" : "mine.txt", "mine\n");
    repo.git("add", "--all");
    repo.git("commit", "--quiet", "-m", "Mine");
    if (pushedElsewhere) repo.git("push", "--quiet", "origin", "main:mine");
    await toolbar(page, "fetch").click();
    await expect(page.getByTestId("sync-note")).toHaveText("Fetched.");
    return { repo, theirs };
  }
});
