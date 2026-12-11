import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { test, expect } from "./app";
import { LEE, Repo, Sandbox, createDemoRepository, createLongHistory, createSidebarRepository } from "./repository";

const sandbox = new Sandbox();
test.afterAll(async () => {
  await sandbox.dispose();
});

const graph = (page: Page) => page.getByTestId("graph");
const row = (page: Page, subject: string) => graph(page).locator("app-graph-row", { has: page.locator(".subject", { hasText: new RegExp(`^${subject}$`) }) });
const selected = (page: Page) => graph(page).locator("app-graph-row.selected");
const entry = (page: Page, kind: string, name: string) => page.locator(`[data-testid="sidebar-row"][data-kind="${kind}"][data-name="${name}"]`);
const tabs = (page: Page) => page.getByTestId("tab");

async function open(page: Page, path: string) {
  await page.request.post("/api/repositories", { data: { path } });
}

async function openDemo(page: Page, name: string) {
  const repo = createDemoRepository(sandbox, name);
  await open(page, repo.path);
  await expect(row(page, "Prepare version 1.1")).toBeVisible();
  return repo;
}

/** Counts the requests that read a part of a repository, so that a test can tell whether the interface reloaded it. */
function countReads(page: Page) {
  const counts = { graph: 0, status: 0, references: 0, check: [] as string[] };
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (/\/graph$/.test(path)) counts.graph++;
    else if (/\/status$/.test(path)) counts.status++;
    else if (/\/references$/.test(path)) counts.references++;
    else if (/\/check$/.test(path) && request.method() === "POST") counts.check.push(path.split("/")[3]);
  });
  return counts;
}

test.describe("refresh on outside changes", () => {
  test("a commit made in a terminal shows with the moved branch label", async ({ signedIn: page }) => {
    const repo = await openDemo(page, "refresh-commit");

    repo.commit("Commit from a terminal");

    await expect(row(page, "Commit from a terminal")).toBeVisible();
    await expect(row(page, "Commit from a terminal").getByTestId("label").first()).toContainText("main");
    await expect(row(page, "Prepare version 1.1").getByTestId("label").filter({ hasText: /^main$/ })).toHaveCount(0);
    await expect(entry(page, "local", "main").getByTestId("ahead")).toBeVisible();
  });

  test("a branch or tag that is created, moved or deleted shows in the sidebar and the labels", async ({ signedIn: page }) => {
    const repo = await openDemo(page, "refresh-refs");
    await expect(entry(page, "local", "wip-ideas")).toBeVisible();

    repo.git("branch", "feature/new-idea");
    repo.git("tag", "v2.0", "HEAD~1");
    await expect(entry(page, "local", "feature/new-idea")).toBeVisible();
    await expect(entry(page, "tag", "v2.0")).toBeVisible();
    await expect(row(page, "Merge the login branch").getByTestId("label").filter({ hasText: "v2.0" })).toHaveCount(1);

    repo.git("branch", "--force", "feature/new-idea", "HEAD~2");
    await expect(row(page, "Speed up the start of the application").getByTestId("label").filter({ hasText: "feature/new-idea" })).toHaveCount(1);

    repo.git("branch", "--delete", "wip-ideas");
    repo.git("tag", "--delete", "v2.0");
    await expect(entry(page, "local", "wip-ideas")).toHaveCount(0);
    await expect(entry(page, "tag", "v2.0")).toHaveCount(0);
    await expect(row(page, "Start the project").getByTestId("label").filter({ hasText: "wip-ideas" })).toHaveCount(0);
  });

  test("an edited tracked file and a new untracked file show on the uncommitted changes row", async ({ signedIn: page }) => {
    const repo = createDemoRepository(sandbox, "refresh-status");
    repo.git("reset", "--quiet", "--hard");
    repo.git("clean", "--force", "--quiet");
    await open(page, repo.path);
    await expect(row(page, "Prepare version 1.1")).toBeVisible();
    await expect(page.locator("app-graph-row.wip")).toHaveCount(0);

    repo.write("notes.txt", "edited\n");
    await expect(page.getByTestId("wip-modified")).toHaveText("1");

    repo.write("fresh.txt", "new\n");
    await expect(page.getByTestId("wip-added")).toHaveText("1");
  });

  test("changes to ignored files do not reload anything", async ({ signedIn: page }) => {
    const repo = sandbox.create("refresh-ignored");
    repo.write(".gitignore", "build/\n");
    repo.commit("Ignore the build output");
    await open(page, repo.path);
    await expect(row(page, "Ignore the build output")).toBeVisible();
    const reads = countReads(page);

    mkdirSync(join(repo.path, "build"));
    for (let file = 0; file < 5; file++) writeFileSync(join(repo.path, "build", `out-${file}.bin`), "x");
    await page.waitForTimeout(3500); // the watcher waits 300 ms, and at most 2 s, before it looks

    expect(reads).toMatchObject({ graph: 0, status: 0, references: 0 });
    await expect(page.locator("app-graph-row.wip")).toHaveCount(0);
  });

  test("a burst of file changes updates the view once it settles, not once for each file", async ({ signedIn: page }) => {
    const repo = sandbox.create("refresh-burst");
    repo.commit("First");
    await open(page, repo.path);
    await expect(row(page, "First")).toBeVisible();
    const reads = countReads(page);

    for (let file = 0; file < 40; file++) {
      writeFileSync(join(repo.path, `generated-${file}.txt`), `${file}\n`);
      await page.waitForTimeout(25);
    }

    await expect(page.getByTestId("wip-added")).toHaveText("40");
    await page.waitForTimeout(2500);
    expect(reads.status).toBeGreaterThanOrEqual(1);
    expect(reads.status).toBeLessThanOrEqual(3);
    expect(reads.graph).toBe(0);
  });

  test("a commit in another worktree shows in both tabs", async ({ signedIn: page }) => {
    const main = createSidebarRepository(sandbox, "refresh-trees");
    await open(page, main.path);
    await expect(entry(page, "tag", "v1.0")).toBeVisible();
    await page.locator('[data-testid="sidebar-row"][data-kind="worktree"]', { hasText: "refresh-trees-review" }).click();
    await expect(tabs(page)).toHaveCount(2);
    await expect(tabs(page).nth(1)).toHaveClass(/active/);
    await expect(row(page, "Update the changelog")).toBeVisible();
    await tabs(page).first().locator("button.select").click();
    await expect(row(page, "Update the changelog")).toBeVisible();

    let clock = Date.parse("2026-12-01T08:00:00Z");
    const review = new Repo(join(main.path, "..", "refresh-trees-review"), () => (clock += 3_600_000));
    review.commit("Commit in the other worktree", { author: LEE });

    await expect(row(page, "Commit in the other worktree")).toBeVisible(); // this tab is active
    await tabs(page).nth(1).locator("button.select").click();
    await expect(row(page, "Commit in the other worktree")).toBeVisible(); // the tab that was in the background
    await expect(row(page, "Commit in the other worktree").getByTestId("label").first()).toContainText("review/pass-1");
  });
});

test.describe("coming back to the foreground", () => {
  test("only the active tab is checked, once for each return, and the answer is not applied", async ({ signedIn: page }) => {
    const first = await openDemo(page, "foreground-a");
    void first;
    await open(page, createDemoRepository(sandbox, "foreground-b").path);
    await expect(tabs(page)).toHaveCount(2);
    await expect(tabs(page).nth(1)).toHaveClass(/active/);
    const list = (await (await page.request.get("/api/repositories")).json()) as { activeId: string };
    const reads = countReads(page);

    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect.poll(() => reads.check.length).toBe(1);
    expect(reads.check).toEqual([list.activeId]);

    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect.poll(() => reads.check.length).toBe(2);
    await page.waitForTimeout(500);
    // a check that finds nothing new causes no reload
    expect(reads).toMatchObject({ graph: 0, status: 0, references: 0 });
  });
});

test.describe("keeping the user's place", () => {
  test("the selected commit stays selected and the commit at the top of the list stays at the top", async ({ signedIn: page }) => {
    const repo = createLongHistory(sandbox, "place-keep", 800);
    await open(page, repo.path);
    await expect(row(page, "Commit 800")).toBeVisible();
    await graph(page).evaluate((element) => element.scrollTo({ top: 26 * 115 }));
    await row(page, "Commit 685").click();
    await expect(page.getByTestId("subject")).toHaveText("Commit 685");
    const hash = await page.getByTestId("hash").innerText();
    await graph(page).evaluate((element) => element.scrollTo({ top: 26 * 230 + 10 })); // part of the way into row 230
    await expect(row(page, "Commit 570")).toBeVisible(); // drawn after the scroll event that also saves the place

    repo.commit("Commit from outside");
    repo.commit("A second commit from outside");

    // the same commit stays at the top, two rows lower in the new list
    await expect.poll(async () => Math.floor((await graph(page).evaluate((element) => element.scrollTop)) / 26)).toBe(232);
    await expect(async () => {
      const area = (await graph(page).boundingBox())!;
      const top = (await row(page, "Commit 570").boundingBox())!;
      expect(Math.abs(top.y - area.y)).toBeLessThan(26);
    }).toPass();
    await expect(page.getByTestId("hash")).toHaveText(hash);
    await graph(page).evaluate((element) => element.scrollTo({ top: 26 * 117 }));
    await expect(selected(page)).toContainText("Commit 685");
  });

  test("a list at its very top shows a new commit there", async ({ signedIn: page }) => {
    const repo = createLongHistory(sandbox, "place-top", 300);
    await open(page, repo.path);
    await expect(row(page, "Commit 300")).toBeVisible();

    repo.commit("Newest commit");

    await expect(row(page, "Newest commit")).toBeVisible();
    await expect.poll(() => graph(page).evaluate((element) => element.scrollTop)).toBeLessThan(5);
  });

  test("a selected commit that became unreachable is not selected any more, and the details panel says so", async ({ signedIn: page }) => {
    const repo = await openDemo(page, "place-gone");
    repo.git("switch", "--quiet", "--create", "temporary");
    repo.commit("Temporary work");
    repo.git("switch", "--quiet", "main");
    await expect(row(page, "Temporary work")).toBeVisible();
    await row(page, "Temporary work").click();
    await expect(page.getByTestId("subject")).toHaveText("Temporary work");

    repo.git("branch", "--delete", "--force", "temporary");

    await expect(row(page, "Temporary work")).toHaveCount(0);
    await expect(page.getByTestId("nothing-selected")).toBeVisible();
    await expect(selected(page)).toHaveCount(0);
  });

  test("an open search keeps its text and its matches are updated", async ({ signedIn: page }) => {
    const repo = await openDemo(page, "place-search");
    await graph(page).focus();
    await page.keyboard.press("ControlOrMeta+f");
    await page.getByTestId("search-input").fill("lee@example.test");
    await expect(page.getByTestId("search-result")).toHaveText("1 of 2");
    await page.getByTestId("search-input").press("Enter");
    await expect(page.getByTestId("search-result")).toHaveText("2 of 2");

    repo.commit("Another change by Lee", { author: LEE });

    await expect(row(page, "Another change by Lee")).toHaveClass(/match/);
    await expect(page.getByTestId("search-input")).toHaveValue("lee@example.test");
    await expect(page.getByTestId("search-result")).toHaveText("3 of 3");
    await expect(selected(page)).toContainText("Fix the layout of the header");
  });

  test("the sidebar filter stays and applies to new entries", async ({ signedIn: page }) => {
    const repo = await openDemo(page, "place-filter");
    await page.getByTestId("sidebar-filter").fill("login");
    await expect(entry(page, "local", "feature/login")).toBeVisible();

    repo.git("branch", "feature/login-two");
    repo.git("branch", "unrelated");

    await expect(entry(page, "local", "feature/login-two")).toBeVisible();
    await expect(entry(page, "local", "unrelated")).toHaveCount(0);
    await expect(page.getByTestId("sidebar-filter")).toHaveValue("login");
  });

  test("a graph that was left shows the same place when its tab is opened again", async ({ signedIn: page }) => {
    const long = createLongHistory(sandbox, "place-tab-long", 600);
    await open(page, long.path);
    await expect(row(page, "Commit 600")).toBeVisible();
    await open(page, createDemoRepository(sandbox, "place-tab-other").path);
    await expect(tabs(page)).toHaveCount(2);
    await expect(tabs(page).nth(1)).toHaveClass(/active/); // the tab that was just opened is active, and a click before that would be overridden
    await tabs(page).first().locator("button.select").click();
    await expect(row(page, "Commit 600")).toBeVisible();
    await graph(page).evaluate((element) => element.scrollTo({ top: 26 * 200 }));
    await expect(row(page, "Commit 400")).toBeVisible(); // drawn after the scroll event that also saves the place

    await tabs(page).nth(1).locator("button.select").click();
    await expect(row(page, "Prepare version 1.1")).toBeVisible();
    await tabs(page).first().locator("button.select").click();

    await expect(row(page, "Commit 400")).toBeVisible();
    await expect.poll(() => graph(page).evaluate((element) => element.scrollTop)).toBeGreaterThan(26 * 190);
  });
});

test.describe("refresh failures", () => {
  test("a failed refresh keeps the last good graph and shows git's message, then recovers with the next change", async ({ signedIn: page }) => {
    const repo = await openDemo(page, "refresh-failure");
    const head = join(repo.path, ".git", "HEAD");

    writeFileSync(head, "this is not a reference\n");
    await expect(page.getByTestId("refresh-error")).toBeVisible();
    await expect(row(page, "Prepare version 1.1")).toBeVisible();

    writeFileSync(head, "ref: refs/heads/main\n");
    await expect(page.getByTestId("refresh-error")).toHaveCount(0);
    appendFileSync(join(repo.path, "notes.txt"), "more\n");
    await expect(row(page, "Prepare version 1.1")).toBeVisible();
  });
});
