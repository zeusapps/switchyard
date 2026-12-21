import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { test, expect } from "./app";
import { Sandbox, createBrokenRemoteHeadRepository, loseObject } from "./repository";

const sandbox = new Sandbox();
test.afterAll(async () => {
  await sandbox.dispose();
});

const rows = (page: Page) => page.getByTestId("graph").locator("app-graph-row");

async function open(page: Page, path: string): Promise<void> {
  await page.request.post("/api/repositories", { data: { path } });
}

test.describe("a repository with a ref that git cannot read", () => {
  test("shows the history and the sidebar without the broken pointer, names it, and Repair points it at main", async ({ signedIn: page }) => {
    const repo = createBrokenRemoteHeadRepository(sandbox, "broken-head");

    await open(page, repo.path);

    await expect(rows(page)).toHaveCount(2);
    await expect(page.getByTestId("sidebar-tree")).toBeVisible();
    await expect(page.locator('[data-testid="sidebar-row"][data-name="origin/main"]')).toBeVisible();
    const notice = page.getByTestId("broken-ref");
    await expect(notice).toHaveCount(1);
    await expect(notice.getByTestId("broken-ref-text")).toHaveText("The default-branch pointer of origin (origin/HEAD) is broken and was skipped.");
    // Nothing repairs it on its own, however often the repository is read.
    await page.reload();
    await expect(page.getByTestId("broken-ref")).toHaveCount(1);

    await notice.getByTestId("broken-ref-repair").click();

    await expect(page.getByTestId("broken-refs")).toHaveCount(0);
    await expect(rows(page)).toHaveCount(2);
    expect(repo.git("symbolic-ref", "refs/remotes/origin/HEAD").trim()).toBe("refs/remotes/origin/main");
  });

  test("names a broken local branch and offers no repair for it", async ({ signedIn: page }) => {
    const repo = createBrokenRemoteHeadRepository(sandbox, "broken-branch");
    writeFileSync(join(repo.path, ".git", "refs", "heads", "old-idea"), "this is not a ref\n");

    await open(page, repo.path);

    const local = page.locator('[data-testid="broken-ref"][data-name="refs/heads/old-idea"]');
    await expect(local.getByTestId("broken-ref-text")).toHaveText("The branch old-idea is broken and was skipped.");
    await expect(local.getByTestId("broken-ref-repair")).toHaveCount(0);
    await expect(page.locator('[data-testid="broken-ref"][data-name="refs/remotes/origin/HEAD"]').getByTestId("broken-ref-repair")).toBeVisible();
    await expect(rows(page)).toHaveCount(2);
  });

  test("the notice goes when the broken ref is fixed outside the app", async ({ signedIn: page }) => {
    const repo = createBrokenRemoteHeadRepository(sandbox, "broken-fixed-outside");
    await open(page, repo.path);
    await expect(page.getByTestId("broken-ref")).toHaveCount(1);

    // Git cannot write over the broken file, so the fix is the content that git's own pointer has.
    writeFileSync(join(repo.path, ".git", "refs", "remotes", "origin", "HEAD"), "ref: refs/remotes/origin/main\n");

    await expect(page.getByTestId("broken-refs")).toHaveCount(0);
  });

  test("an unreadable repository shows git's message in the history and the sidebar, and Try again works after the cause is fixed", async ({ signedIn: page }) => {
    const repo = sandbox.create("unreadable");
    const first = repo.commit("The first commit");
    repo.commit("The second commit");
    // The tip is there and its parent is not: the refs can be listed, but the history cannot be walked.
    const restore = loseObject(repo, first);

    await open(page, repo.path);

    await expect(page.getByTestId("graph-failed")).toContainText("The history could not be read.");
    await expect(page.getByTestId("graph-failed")).toContainText(first);
    await expect(page.getByTestId("graph-failed")).not.toContainText("returned 500");
    await expect(page.getByTestId("sidebar-unreadable")).toContainText("The repository could not be read.");
    await expect(page.getByTestId("sidebar-unreadable")).toContainText(first);
    await expect(page.getByTestId("sidebar-note")).toHaveCount(0);

    restore();
    await page.getByTestId("sidebar-retry").click();

    await expect(page.getByTestId("graph-failed")).toHaveCount(0);
    await expect(page.getByTestId("sidebar-unreadable")).toHaveCount(0);
    await expect(rows(page)).toHaveCount(2);
    await expect(page.getByTestId("sidebar-tree")).toBeVisible();
  });
});
