import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { test, expect } from "./app";
import { LEE, Repo, Sandbox, createDemoRepository, createLongHistory, createSidebarRepository } from "./repository";
import { selectWorkingTree, wipRow } from "./writing";

const sandbox = new Sandbox();
test.afterAll(async () => {
  await sandbox.dispose();
});

const graph = (page: Page) => page.getByTestId("graph");
const row = (page: Page, subject: string) => graph(page).locator("app-graph-row", { has: page.locator(".subject", { hasText: new RegExp(`^${subject}$`) }) });
const selected = (page: Page) => graph(page).locator("app-graph-row.selected");
const entry = (page: Page, kind: string, name: string) => page.locator(`[data-testid="sidebar-row"][data-kind="${kind}"][data-name="${name}"]`);
const fileEntry = (page: Page, name: string) => page.getByTestId("file-entry").filter({ has: page.getByTestId("file-name").getByText(name, { exact: true }) });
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
      // Not a wait: the writes are spread out, so that they are a burst as a build makes one.
      await page.waitForTimeout(25);
    }

    await expect(page.getByTestId("wip-added")).toHaveText("40");
    // Proves that no further read follows.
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

  test("a commit made in another worktree keeps the selected commit and the place", async ({ signedIn: page }) => {
    const repo = createLongHistory(sandbox, "place-worktree", 800);
    const linked = join(repo.path, "..", "place-worktree-side");
    repo.git("worktree", "add", "--quiet", "-b", "side", linked);
    await open(page, repo.path);
    await open(page, linked);
    await expect(tabs(page)).toHaveCount(2);
    await expect(tabs(page).nth(1)).toHaveClass(/active/);
    await tabs(page).first().locator("button.select").click();
    await expect(tabs(page).first()).toHaveClass(/active/);
    await expect(row(page, "Commit 800")).toBeVisible();
    await graph(page).evaluate((element) => element.scrollTo({ top: 26 * 115 }));
    await row(page, "Commit 685").click();
    await expect(page.getByTestId("subject")).toHaveText("Commit 685");
    const hash = await page.getByTestId("hash").innerText();
    await graph(page).evaluate((element) => element.scrollTo({ top: 26 * 230 + 10 }));
    await expect(row(page, "Commit 570")).toBeVisible(); // drawn after the scroll event that also saves the place

    let clock = Date.parse("2026-12-01T08:00:00Z");
    new Repo(linked, () => (clock += 3_600_000)).commit("Commit from the other worktree");

    await expect.poll(async () => Math.floor((await graph(page).evaluate((element) => element.scrollTop)) / 26)).toBe(231);
    await expect(page.getByTestId("hash")).toHaveText(hash);
    await graph(page).evaluate((element) => element.scrollTo({ top: 26 * 116 }));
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

test.describe("refreshing the open working tree diff", () => {
  test("rereads the file list and open diff on status changes while keeping the top new-side line", async ({ signedIn: page }) => {
    const repo = sandbox.create("refresh-open-diff");
    const baseLines = Array.from({ length: 120 }, (_, index) => `line-${index + 1}`);
    repo.write("long.txt", `${baseLines.join("\n")}\n`);
    repo.git("add", "long.txt");
    repo.git("commit", "--quiet", "-m", "Long file");
    const edited = [...baseLines];
    edited[29] = "changed line";
    repo.write("long.txt", `${edited.join("\n")}\n`);

    let releaseFirstDiff!: () => void;
    let firstDiffStarted!: () => void;
    const firstDiffGate = new Promise<void>((resolve) => { releaseFirstDiff = resolve; });
    const firstDiffRequest = new Promise<void>((resolve) => { firstDiffStarted = resolve; });
    let diffRequests = 0;
    await page.route(/\/changes\/diff\?/, async (route) => {
      if (++diffRequests === 1) {
        firstDiffStarted();
        await firstDiffGate;
      }
      await route.continue();
    });

    await open(page, repo.path);
    await expect(row(page, "Long file")).toBeVisible();
    await selectWorkingTree(page);
    await expect(fileEntry(page, "long.txt")).toBeVisible();
    await fileEntry(page, "long.txt").click();
    await expect(page.getByTestId("diff-view")).toBeVisible();
    await firstDiffRequest;
    await expect(page.getByTestId("diff-loading")).toBeVisible();
    releaseFirstDiff();
    await expect(page.getByTestId("diff-view")).toHaveAttribute("data-status", "ready");
    await page.getByTestId("layout-unified").click();
    await page.getByTestId("whole-file").check();
    await expect(page.getByTestId("diff-line").filter({ hasText: "line-50" })).toBeVisible();

    const viewport = page.getByTestId("diff-viewport");
    // Line 48 is the 49th row: the hunk header of the working tree diff is a row above it.
    await viewport.evaluate((element) => element.scrollTo({ top: 49 * 20 }));
    const anchor = async () => {
      const bounds = await viewport.boundingBox();
      return viewport.locator("[data-new-line]").evaluateAll((nodes, top) => {
        const visible = nodes
          .map((node) => ({ node, box: node.getBoundingClientRect() }))
          .filter(({ box }) => box.top >= top && box.top < top + 50)
          .sort((a, b) => a.box.top - b.box.top)[0]?.node;
        return visible ? { number: visible.getAttribute("data-new-line"), text: visible.textContent?.trim() ?? "" } : null;
      }, bounds!.y);
    };
    const positionLineAtTop = async (number: number) => {
      const line = viewport.locator(`[data-new-line="${number}"]`).first();
      const { max, step } = await viewport.evaluate((scroll) => ({ max: scroll.scrollHeight - scroll.clientHeight, step: Math.max(100, Math.floor(scroll.clientHeight / 2)) }));
      for (let top = 0; top <= max && await line.count() === 0; top += step) {
        await viewport.evaluate(async (scroll, offset) => {
          scroll.scrollTop = offset;
          await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        }, top);
      }
      await expect(line).toBeAttached();
      await line.evaluate((line) => {
        const scroll = line.closest<HTMLElement>("cdk-virtual-scroll-viewport")!;
        const row = line.closest<HTMLElement>(".diff-row")!;
        scroll.scrollTop += row.getBoundingClientRect().top - scroll.getBoundingClientRect().top;
      });
    };
    await expect.poll(anchor).toEqual({ number: "48", text: "line-48" });

    const firstRefresh = page.waitForResponse((response) => response.url().includes("/changes/diff?") && new URL(response.url()).searchParams.get("kind") === "unstaged");
    repo.write("long.txt", `${edited.slice(20).join("\n")}\n`);
    const firstRefreshResponse = await firstRefresh;
    expect(firstRefreshResponse.ok()).toBe(true);
    const firstRefreshDiff = await firstRefreshResponse.json() as { lines: string[] };
    expect(firstRefreshDiff.lines).toContain("line-68");
    await expect.poll(anchor).toEqual({ number: "48", text: "line-68" });
    await expect(fileEntry(page, "long.txt")).toBeVisible();

    const other = sandbox.create("refresh-open-diff-other-tab");
    other.commit("Other tab");
    await open(page, other.path);
    await expect(tabs(page)).toHaveCount(2);
    await tabs(page).nth(1).locator("button.select").click();
    await expect(row(page, "Other tab")).toBeVisible();
    await tabs(page).first().locator("button.select").click();
    await expect(page.getByTestId("diff-view")).toHaveAttribute("data-status", "ready");
    await positionLineAtTop(65);
    const beforeSecondRefreshAnchor = { number: "65", text: "line-85" };
    await expect.poll(anchor).toEqual(beforeSecondRefreshAnchor);

    const secondRefresh = page.waitForResponse((response) => response.url().includes("/changes/diff?") && new URL(response.url()).searchParams.get("kind") === "unstaged");
    repo.write("long.txt", `${edited.slice(20).join("\n")}\nadded at the end\n`);
    const secondRefreshResponse = await secondRefresh;
    expect(secondRefreshResponse.ok()).toBe(true);
    const secondRefreshDiff = await secondRefreshResponse.json() as { lines: string[] };
    expect(secondRefreshDiff.lines).toContain("added at the end");
    await expect.poll(anchor).toEqual(beforeSecondRefreshAnchor);

    await page.getByTestId("layout-side-by-side").click();
    await positionLineAtTop(65);
    const sideAnchor = { number: "65", text: "line-85" };
    await expect.poll(anchor).toEqual(sideAnchor);
    const markers = page.locator("[data-testid='diff-overview'] .overview-marker");
    const markerCount = await markers.count();
    expect(markerCount).toBeGreaterThan(0);
    const thirdRefresh = page.waitForResponse((response) => response.url().includes("/changes/diff?") && new URL(response.url()).searchParams.get("kind") === "unstaged");
    const thirdEdit = [...edited.slice(20)];
    thirdEdit[90] = "changed far below";
    repo.write("long.txt", `${thirdEdit.join("\n")}\nadded at the end\n`);
    const thirdResponse = await thirdRefresh;
    expect(thirdResponse.ok()).toBe(true);
    await expect.poll(anchor).toEqual(sideAnchor);
    await expect.poll(() => markers.count()).toBeGreaterThan(markerCount);
  });

  test("keeps the diff open and says the file has no changes any more when it becomes clean", async ({ signedIn: page }) => {
    const repo = sandbox.create("refresh-open-diff-clean");
    repo.write("change.txt", "base\n");
    repo.git("add", "change.txt");
    repo.git("commit", "--quiet", "-m", "Base file");
    repo.write("change.txt", "working change\n");
    await open(page, repo.path);
    await expect(row(page, "Base file")).toBeVisible();
    await selectWorkingTree(page);
    await fileEntry(page, "change.txt").click();
    await expect(page.getByTestId("diff-view")).toBeVisible();

    repo.write("change.txt", "base\n");
    await expect(page.getByTestId("diff-special")).toHaveAttribute("data-kind", "unchanged");
    await expect(page.getByTestId("diff-special")).toContainText("This file has no changes any more.");
    await expect(page.getByTestId("diff-view")).toBeVisible();
    await expect(wipRow(page)).toHaveCount(0);
  });

  test("shows the file under Staged and keeps the open unstaged diff with its no-changes note", async ({ signedIn: page }) => {
    const repo = sandbox.create("refresh-staged-move");
    repo.write("change.txt", "base\n");
    repo.git("add", "change.txt");
    repo.git("commit", "--quiet", "-m", "Base file");
    repo.write("change.txt", "working change\n");
    await open(page, repo.path);
    await expect(row(page, "Base file")).toBeVisible();
    await selectWorkingTree(page);
    await fileEntry(page, "change.txt").click();
    await expect(page.getByTestId("diff-view")).toBeVisible();
    await expect(page.getByTestId("diff-line").first()).toBeVisible();
    const diffResults: { kind: string; target: string | null }[] = [];
    page.on("response", (response) => {
      if (response.url().includes("/changes/diff?")) {
        void response.json().then((answer: { kind: string }) => diffResults.push({ kind: answer.kind, target: new URL(response.url()).searchParams.get("kind") }));
      }
    });

    repo.git("add", "change.txt");
    expect(repo.git("status", "--short").trim()).toBe("M  change.txt");
    await expect(page.locator('[data-testid="file-group"] [data-group="staged"]')).toHaveText("Staged");
    await expect.poll(() => diffResults.length).toBeGreaterThan(0);
    await expect.poll(() => diffResults.at(-1)).toMatchObject({ kind: "unchanged", target: "unstaged" });
    await expect(page.getByTestId("diff-special")).toHaveAttribute("data-kind", "unchanged");
    await expect(page.getByTestId("diff-view")).toBeVisible();
  });

  test("does not reread or move the scroll of an immutable commit diff after an unrelated status notice", async ({ signedIn: page }) => {
    const repo = sandbox.create("refresh-immutable-diff");
    const lines = Array.from({ length: 120 }, (_, index) => `immutable-${index + 1}`);
    repo.write("long.txt", `${lines.join("\n")}\n`);
    repo.git("add", "long.txt");
    repo.git("commit", "--quiet", "-m", "Long history file");
    const changed = [...lines];
    changed[2] = "committed change";
    repo.write("long.txt", `${changed.join("\n")}\n`);
    repo.git("add", "long.txt");
    repo.git("commit", "--quiet", "-m", "Commit diff");
    await open(page, repo.path);
    await expect(row(page, "Commit diff")).toBeVisible();
    await row(page, "Commit diff").click();
    await fileEntry(page, "long.txt").click();
    await expect(page.getByTestId("diff-view")).toBeVisible();
    await page.getByTestId("whole-file").check();
    const viewport = page.getByTestId("diff-viewport");
    // Line 48 is the 49th row: the hunk header of the working tree diff is a row above it.
    await viewport.evaluate((element) => element.scrollTo({ top: 49 * 20 }));
    const visibleAnchor = async () => {
      const bounds = await viewport.boundingBox();
      return viewport.locator("[data-new-line]").evaluateAll((nodes, top) => {
        const visible = nodes
          .map((node) => ({ node, box: node.getBoundingClientRect() }))
          .filter(({ box }) => box.top >= top && box.top < top + 50)
          .sort((a, b) => a.box.top - b.box.top)[0]?.node;
        return visible?.getAttribute("data-new-line") ?? null;
      }, bounds!.y);
    };
    const beforeRefresh = await visibleAnchor();
    expect(beforeRefresh).not.toBeNull();
    let diffReads = 0;
    let statusReads = 0;
    page.on("request", (request) => {
      if (request.url().includes("/changes/diff?")) diffReads++;
      if (/\/status(?:\?|$)/.test(new URL(request.url()).pathname)) statusReads++;
    });

    repo.write("unrelated.txt", "outside change\n");
    await expect.poll(() => statusReads).toBeGreaterThan(0);
    await expect.poll(visibleAnchor).toBe(beforeRefresh);
    expect(diffReads).toBe(0); // requests begin after the diff was opened
    await expect(page.getByTestId("diff-view")).toBeVisible();
  });
});
