import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { Repo, Sandbox } from "./repository";
import { menuItem, notice } from "./branches";
import { barConflicted, barText, bar, conflicting, dragAndDrop, entryOf, gitMayFail, localRow, mergeInApp, open, stubEditor } from "./integration";
import { group, press, wipRow } from "./writing";

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

const showFiles = async (page: Page) => {
  await wipRow(page).click();
  await expect(page.getByTestId("working-tree-summary")).toBeVisible();
};
const conflictedGroup = (page: Page) => group(page, "conflicted");

/** Merges `feature` into `main` in the app, which stops on the conflicts of `conflicting`. */
async function startMerge(page: Page, name: string): Promise<Repo> {
  const repo = await open(page, conflicting(sandbox, name));
  await mergeInApp(page);
  await expect(bar(page)).toBeVisible();
  return repo;
}

/** `feature` has two commits, each in its own file, and `main` changed both files: a rebase stops twice. */
function twoConflicts(name: string): Repo {
  const repo = sandbox.create(name);
  repo.commit("First commit");
  repo.write("a.txt", "one\ntwo\nthree\n");
  repo.write("b.txt", "one\ntwo\nthree\n");
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Add a and b");
  repo.git("switch", "--quiet", "-c", "feature");
  repo.write("a.txt", "one\nfeature a\nthree\n");
  repo.git("commit", "--quiet", "--all", "--message", "Change a on feature");
  repo.write("b.txt", "one\nfeature b\nthree\n");
  repo.git("commit", "--quiet", "--all", "--message", "Change b on feature");
  repo.git("switch", "--quiet", "main");
  repo.write("a.txt", "one\nmain a\nthree\n");
  repo.write("b.txt", "one\nmain b\nthree\n");
  repo.git("commit", "--quiet", "--all", "--message", "Change a and b on main");
  return repo;
}

test.describe("a merge with conflicts", () => {
  test("shows the bar with both branches and the conflicted count, Continue cannot be chosen, and the files are listed as conflicted", async ({ signedIn: page }) => {
    await startMerge(page, "mp-bar");
    await expect(barText(page)).toHaveText("Merging feature into main");
    await expect(barConflicted(page)).toHaveText("2 conflicted files");
    await expect(page.getByTestId("repo-notice")).toHaveCount(0);
    await expect(page.getByTestId("operation-continue")).toBeDisabled();
    await expect(page.getByTestId("operation-abort")).toBeEnabled();
    await showFiles(page);
    await expect(conflictedGroup(page)).toBeVisible();
    await expect(page.getByTestId("conflicted-mark")).toHaveCount(2);
    await expect(entryOf(page, "shared.txt")).toBeVisible();
    await expect(entryOf(page, "other.txt")).toBeVisible();
    // The bar sits below the toolbar and above the graph.
    const toolbar = (await page.getByTestId("repo-toolbar").boundingBox())!;
    const barBox = (await bar(page).boundingBox())!;
    const graph = (await page.getByTestId("graph").boundingBox())!;
    expect(barBox.y).toBeGreaterThanOrEqual(toolbar.y + toolbar.height - 1);
    expect(graph.y).toBeGreaterThanOrEqual(barBox.y + barBox.height - 1);
  });

  test("opens a conflicted file in the editor from a button and from the menu, and nothing else offers it", async ({ signedIn: page }) => {
    const opened = await stubEditor(page);
    await startMerge(page, "mp-editor");
    await showFiles(page);
    const row = entryOf(page, "shared.txt");
    await row.hover();
    await expect(row.getByTestId("stage-file")).toHaveCount(0);
    await expect(row.getByTestId("discard-file")).toHaveCount(0);
    await row.getByTestId("open-in-editor-file").click();
    await expect.poll(() => opened).toEqual(["shared.txt"]);
    await row.click({ button: "right" });
    await menuItem(page, "Open in editor").click();
    await expect.poll(() => opened).toEqual(["shared.txt", "shared.txt"]);
    await row.click({ button: "right" });
    await expect(menuItem(page, "Mark resolved")).toBeVisible();
    await expect(menuItem(page, "Stage")).toHaveCount(0);
    await expect(menuItem(page, "Discard changes")).toHaveCount(0);
  });

  test("a click in the empty middle of a conflicted row opens the diff and does not open the editor (QA-061)", async ({ signedIn: page }) => {
    const opened = await stubEditor(page);
    await startMerge(page, "mp-middle");
    await showFiles(page);
    const row = entryOf(page, "shared.txt");
    await row.hover();
    // The buttons take their own place at the end of the row; the free space of the path is the row's own.
    await row.locator(".path").click({ position: { x: (await row.locator(".path").boundingBox())!.width - 4, y: 6 } });
    await expect(page.getByTestId("diff-status")).toContainText("conflicted");
    expect(opened).toEqual([]);
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`at the narrowest details panel the name of a conflicted row stays visible and opens the diff, and both buttons work (${scheme}, QA-061)`, async ({ openApp }) => {
      const page = await openApp(undefined, { colorScheme: scheme });
      const opened = await stubEditor(page);
      const repo = await startMerge(page, `mp-narrow-${scheme}`);
      await showFiles(page);
      const handle = page.getByRole("separator", { name: "Resize details panel" });
      await handle.focus();
      await page.keyboard.press("Home");
      await expect(handle).toHaveAttribute("aria-valuenow", (await handle.getAttribute("aria-valuemin"))!);
      const row = entryOf(page, "shared.txt");
      await row.hover();
      const open = row.getByTestId("open-in-editor-file");
      const resolve = row.getByTestId("mark-resolved-file");
      // Compact buttons: no text, a name and a tooltip, and they never reach over the file name.
      await expect(open).toHaveAccessibleName("Open shared.txt in the editor");
      await expect(open).toHaveAttribute("title", "Open in editor");
      await expect(resolve).toHaveAttribute("title", "Mark resolved");
      const name = (await row.getByTestId("file-name").boundingBox())!;
      expect(name.width).toBeGreaterThan(20);
      expect((await open.boundingBox())!.x).toBeGreaterThanOrEqual(name.x + name.width - 1);
      expect(await row.getByTestId("file-name").evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
      await row.getByTestId("file-name").click();
      await expect(page.getByTestId("diff-status")).toContainText("conflicted");
      expect(opened).toEqual([]);
      await row.hover();
      await open.click();
      await expect.poll(() => opened).toEqual(["shared.txt"]);
      repo.write("shared.txt", "one\nboth sides\nthree\n");
      await row.hover();
      await resolve.click();
      await expect(barConflicted(page)).toHaveText("1 conflicted file");
    });
  }

  test("says why a file cannot be opened when the backend refuses", async ({ signedIn: page }) => {
    await stubEditor(page, { status: 409, error: "This file type would run, not open. Open it from your editor." });
    await startMerge(page, "mp-refused");
    await showFiles(page);
    await press(entryOf(page, "shared.txt"), "open-in-editor-file");
    await expect(notice(page)).toHaveText("This file type would run, not open. Open it from your editor.");
  });

  test("marks an edited file resolved and the count goes down", async ({ signedIn: page }) => {
    const repo = await startMerge(page, "mp-resolve");
    await showFiles(page);
    repo.write("shared.txt", "one\nboth sides\nthree\n");
    await press(entryOf(page, "shared.txt"), "mark-resolved-file");
    await expect(barConflicted(page)).toHaveText("1 conflicted file");
    await expect(entryOf(page, "shared.txt").getByTestId("conflicted-mark")).toHaveCount(0);
    await expect(conflictedGroup(page)).toHaveCount(1);
    expect(repo.git("status", "--porcelain").split("\n").filter(Boolean).sort()).toEqual(["M  shared.txt", "UU other.txt"]);
    await expect(page.getByTestId("operation-continue")).toBeDisabled();
  });

  test("asks when conflict markers are left, keeps the file conflicted on cancel, and stages it anyway when confirmed", async ({ signedIn: page }) => {
    const repo = await startMerge(page, "mp-markers");
    await showFiles(page);
    await press(entryOf(page, "other.txt"), "mark-resolved-file");
    const question = page.getByTestId("confirmation");
    await expect(question).toContainText("other.txt still has conflict markers");
    await page.getByTestId("confirmation-cancel").click();
    await expect(barConflicted(page)).toHaveText("2 conflicted files");
    expect(repo.git("status", "--porcelain")).toContain("UU other.txt");
    await press(entryOf(page, "other.txt"), "mark-resolved-file");
    await page.getByTestId("confirmation-confirm").click();
    await expect(barConflicted(page)).toHaveText("1 conflicted file");
    expect(repo.git("status", "--porcelain")).toContain("M  other.txt");
  });

  test("continues with git's message and without an editor once every file is resolved, and the bar goes away", async ({ signedIn: page }) => {
    const repo = await startMerge(page, "mp-continue");
    await showFiles(page);
    repo.write("shared.txt", "one\nboth\nthree\n");
    repo.write("other.txt", "one\nboth\nthree\n");
    await press(entryOf(page, "shared.txt"), "mark-resolved-file");
    await press(entryOf(page, "other.txt"), "mark-resolved-file");
    await expect(barConflicted(page)).toHaveText("No conflicted files");
    await expect(page.getByTestId("operation-continue")).toBeEnabled();
    await page.getByTestId("operation-continue").click();
    await expect(bar(page)).toHaveCount(0);
    expect(repo.git("log", "-1", "--format=%s").trim()).toBe("Merge branch 'feature'");
    expect(repo.git("rev-list", "--parents", "-n", "1", "HEAD").trim().split(" ")).toHaveLength(3);
    expect(repo.git("status", "--porcelain").trim()).toBe("");
  });

  test("aborts after a question that says the resolutions are lost, and the branch and files are as they were", async ({ signedIn: page }) => {
    const repo = await startMerge(page, "mp-abort");
    const before = repo.git("rev-parse", "HEAD").trim();
    await showFiles(page);
    repo.write("shared.txt", "one\nboth\nthree\n");
    await press(entryOf(page, "shared.txt"), "mark-resolved-file");
    await expect(barConflicted(page)).toHaveText("1 conflicted file");
    await page.getByTestId("operation-abort").click();
    const question = page.getByTestId("confirmation");
    await expect(question).toContainText("The resolutions made so far will be lost.");
    await page.getByTestId("confirmation-cancel").click();
    await expect(bar(page)).toBeVisible();
    await page.getByTestId("operation-abort").click();
    await page.getByTestId("confirmation-confirm").click();
    await expect(bar(page)).toHaveCount(0);
    expect(repo.git("rev-parse", "HEAD").trim()).toBe(before);
    expect(repo.git("status", "--porcelain").trim()).toBe("");
    expect(repo.git("show", "HEAD:shared.txt")).toBe("one\nmain side\nthree\n");
  });
});

test.describe("a rebase with conflicts", () => {
  test("stops at the first commit, goes on to the second after Continue, and ends after the second", async ({ signedIn: page }) => {
    const repo = await open(page, twoConflicts("mp-rebase"));
    await dragAndDrop(page, localRow(page, "feature"), localRow(page, "main"));
    await menuItem(page, "Rebase feature onto main (feature will be checked out first)").click();
    await expect(barText(page)).toHaveText("Rebasing feature onto main · commit 1 of 2");
    await expect(barConflicted(page)).toHaveText("1 conflicted file");
    await showFiles(page);
    repo.write("a.txt", "one\nresolved a\nthree\n");
    await press(entryOf(page, "a.txt"), "mark-resolved-file");
    await expect(page.getByTestId("operation-continue")).toBeEnabled();
    await page.getByTestId("operation-continue").click();
    await expect(barText(page)).toHaveText("Rebasing feature onto main · commit 2 of 2");
    await expect(barConflicted(page)).toHaveText("1 conflicted file");
    await expect(entryOf(page, "b.txt")).toBeVisible();
    repo.write("b.txt", "one\nresolved b\nthree\n");
    await press(entryOf(page, "b.txt"), "mark-resolved-file");
    await page.getByTestId("operation-continue").click();
    await expect(bar(page)).toHaveCount(0);
    expect(repo.git("log", "--format=%s", "-3").trim().split("\n")).toEqual(["Change b on feature", "Change a on feature", "Change a and b on main"]);
    expect(repo.git("status", "--porcelain").trim()).toBe("");
  });

  test("Abort of a rebase returns the branch to where it was", async ({ signedIn: page }) => {
    const repo = await open(page, twoConflicts("mp-rebase-abort"));
    const feature = repo.git("rev-parse", "feature").trim();
    await dragAndDrop(page, localRow(page, "feature"), localRow(page, "main"));
    await menuItem(page, "Rebase feature onto main (feature will be checked out first)").click();
    await expect(bar(page)).toBeVisible();
    await page.getByTestId("operation-abort").click();
    await expect(page.getByTestId("confirmation")).toContainText("feature goes back to where it was before the rebase");
    await page.getByTestId("confirmation-confirm").click();
    await expect(bar(page)).toHaveCount(0);
    expect(repo.git("rev-parse", "feature").trim()).toBe(feature);
  });
});

test.describe("a merge or rebase started outside the app", () => {
  test("a merge in a terminal that stops on a conflict shows the bar without a manual refresh, and it goes when the terminal aborts", async ({ signedIn: page }) => {
    const repo = await open(page, conflicting(sandbox, "mp-terminal-merge"));
    await expect(bar(page)).toHaveCount(0);
    gitMayFail(repo, "merge", "feature");
    await expect(barText(page)).toHaveText("Merging feature into main", { timeout: 20_000 });
    await expect(barConflicted(page)).toHaveText("2 conflicted files");
    repo.git("merge", "--abort");
    await expect(bar(page)).toHaveCount(0, { timeout: 20_000 });
  });

  test("a rebase in a terminal that stops on a conflict says which commit of how many it stopped at, and follows when it moves on", async ({ signedIn: page }) => {
    const repo = await open(page, twoConflicts("mp-terminal-rebase"));
    repo.git("switch", "--quiet", "feature");
    await expect(localRow(page, "feature").getByRole("img", { name: "checked out" })).toBeVisible();
    gitMayFail(repo, "rebase", "main");
    await expect(barText(page)).toHaveText("Rebasing feature onto main · commit 1 of 2", { timeout: 20_000 });
    repo.write("a.txt", "one\nresolved a\nthree\n");
    repo.git("add", "a.txt");
    await expect(barConflicted(page)).toHaveText("No conflicted files", { timeout: 20_000 });
    gitMayFail(repo, "-c", "core.editor=true", "rebase", "--continue");
    await expect(barText(page)).toHaveText("Rebasing feature onto main · commit 2 of 2", { timeout: 20_000 });
    repo.git("rebase", "--abort");
    await expect(bar(page)).toHaveCount(0, { timeout: 20_000 });
  });
});
