import type { Locator, Page } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "./app";
import { Sandbox, createLongHistory, createSidebarRepository, git } from "./repository";

const sandbox = new Sandbox();
test.afterAll(async () => {
  await sandbox.dispose();
});

const graph = (page: Page) => page.getByTestId("graph");
const selected = (page: Page) => graph(page).locator("app-graph-row.selected");
const tabs = (page: Page) => page.getByTestId("tab");
const entry = (page: Page, kind: string, name: string) => page.locator(`[data-testid="sidebar-row"][data-kind="${kind}"][data-name="${name}"]`);
const folder = (page: Page, key: string) => page.locator(`[data-testid="sidebar-row"][data-key="folder:${key}"]`);
const section = (page: Page, title: string) => page.locator('[data-testid="sidebar-row"][data-kind="section"]', { hasText: title });
const count = (row: Locator) => row.getByTestId("sidebar-count");

async function open(page: Page, path: string) {
  await page.request.post("/api/repositories", { data: { path } });
}

async function openSidebarRepo(page: Page, name: string) {
  const repo = createSidebarRepository(sandbox, name);
  await open(page, repo.path);
  await expect(section(page, "Tags")).toBeVisible();
  return repo;
}

test.describe("the sidebar sections", () => {
  test("lists local branches in folders with the checked-out branch, ahead and behind counts and a lost upstream", async ({ signedIn: page }) => {
    await openSidebarRepo(page, "sb-local");

    await expect(count(section(page, "Local branches"))).toHaveText("7");
    const main = entry(page, "local", "main");
    await expect(main).toHaveAttribute("aria-current", "true");
    await expect(main.getByTestId("ahead")).toHaveText("↑2");
    await expect(main.getByTestId("behind")).toHaveCount(0);
    const login = entry(page, "local", "feature/login");
    await expect(login.getByTestId("behind")).toHaveText("↓1");
    await expect(login.getByTestId("ahead")).toHaveCount(0);
    await expect(entry(page, "local", "hotfix/old-bug").getByTestId("upstream-gone")).toBeVisible();
    // a branch with no upstream shows no counts and no mark
    await expect(entry(page, "local", "release/1.0").getByTestId("ahead")).toHaveCount(0);
    await expect(entry(page, "local", "release/1.0").getByTestId("upstream-gone")).toHaveCount(0);
  });

  test("groups names with a slash into folders", async ({ signedIn: page }) => {
    await openSidebarRepo(page, "sb-folders");

    const group = folder(page, "local:feature");
    await expect(group).toBeVisible();
    await expect(group).toHaveAttribute("aria-expanded", "true");
    // The leaves show the part after the slash and are indented below the folder.
    const leaf = entry(page, "local", "feature/signup");
    await expect(leaf.locator(".label")).toHaveText("signup");
    const indent = async (row: Locator) => (await row.boundingBox())!.x + parseFloat(await row.evaluate((element) => getComputedStyle(element).paddingLeft));
    await expect.poll(async () => (await indent(leaf)) - (await indent(group))).toBeGreaterThan(0);
  });

  test("lists remotes with their branches, stashes newest first, tags, and a section with no entries at zero", async ({ signedIn: page }) => {
    await openSidebarRepo(page, "sb-others");

    await expect(entry(page, "remote", "origin")).toBeVisible();
    await expect(entry(page, "remote-branch", "origin/main")).toBeVisible();
    await expect(entry(page, "remote-branch", "origin/feature/login")).toBeVisible();
    await expect(count(section(page, "Remotes"))).toHaveText("2");
    const stashes = page.locator('[data-testid="sidebar-row"][data-kind="stash"]');
    await expect(stashes).toHaveCount(2);
    await expect(stashes.first()).toContainText("Rework the header");
    await expect(stashes.nth(1)).toContainText("Try a different parser");
    await expect(count(section(page, "Tags"))).toHaveText("3");
    await expect(entry(page, "tag", "v1.0")).toBeVisible();
    await expect(page.getByTestId("sidebar-note")).toHaveCount(0);
  });

  test("a repository without branches, stashes or tags shows zero counts and no error", async ({ signedIn: page }) => {
    const repo = sandbox.create("sb-empty");
    repo.commit("Only commit");
    await open(page, repo.path);

    await expect(section(page, "Stashes")).toBeVisible();
    for (const title of ["Remotes", "Stashes", "Tags"]) await expect(count(section(page, title))).toHaveText("0");
    await expect(count(section(page, "Worktrees"))).toHaveText("1"); // the repository's own
    await expect(count(section(page, "Local branches"))).toHaveText("1");
    await expect(page.getByRole("alert")).toHaveCount(0);
  });

  test("lists worktrees with the checked-out branch, the full path on hover, the one this tab shows, and a missing one", async ({ signedIn: page }) => {
    await openSidebarRepo(page, "sb-worktrees");

    await expect(count(section(page, "Worktrees"))).toHaveText("3");
    const rows = page.locator('[data-testid="sidebar-row"][data-kind="worktree"]');
    await expect(rows).toHaveCount(3);
    const here = rows.filter({ hasText: "sb-worktrees" }).first();
    await expect(here).toHaveAttribute("aria-current", "true");
    const review = rows.filter({ hasText: "sb-worktrees-review" });
    await expect(review).toContainText("review/pass-1");
    await expect(review).toHaveAttribute("title", /sb-worktrees-review/);
    const spike = rows.filter({ hasText: "sb-worktrees-spike" });
    await expect(spike.getByTestId("worktree-missing")).toBeVisible();
    await expect(spike).toHaveAttribute("aria-disabled", "true");
  });
});

test.describe("collapsing", () => {
  test("a collapsed section and a collapsed folder stay collapsed after a reload, for that repository only", async ({ signedIn: page }) => {
    await openSidebarRepo(page, "sb-collapse-a");
    await section(page, "Tags").click();
    await expect(entry(page, "tag", "v1.0")).toHaveCount(0);
    await expect(count(section(page, "Tags"))).toHaveText("3");
    await folder(page, "local:feature").click();
    await expect(entry(page, "local", "feature/login")).toHaveCount(0);
    // The reload could read the state before the saves have arrived, so wait until the server holds both collapses.
    const id = ((await (await page.request.get("/api/repositories")).json()) as { tabs: { id: string }[] }).tabs[0].id;
    await expect
      .poll(async () => {
        const stored = (await (await page.request.get(`/api/repositories/${id}/sidebar-state`)).json()) as { collapsedSections: string[]; collapsedFolders: string[] };
        return stored.collapsedSections.length > 0 && stored.collapsedFolders.length > 0;
      })
      .toBe(true);

    await page.reload();
    await expect(section(page, "Tags")).toBeVisible();

    await expect(entry(page, "tag", "v1.0")).toHaveCount(0);
    await expect(entry(page, "local", "feature/login")).toHaveCount(0);
    await expect(entry(page, "local", "main")).toBeVisible();
    await section(page, "Tags").click();
    await expect(entry(page, "tag", "v1.0")).toBeVisible();

    // another repository starts with everything open
    const other = createSidebarRepository(sandbox, "sb-collapse-b");
    await open(page, other.path);
    await expect(tabs(page)).toHaveCount(2);
    await expect(entry(page, "local", "feature/login")).toBeVisible();
    await expect(entry(page, "tag", "v1.0")).toBeVisible();
  });
});

test.describe("collapsing right before a reload", () => {
  test("two sections that were collapsed while the first save still ran are both collapsed afterwards", async ({ signedIn: page }) => {
    // The first save never ends and never reaches the server, so the second change still waits for it when the page reloads.
    await page.addInitScript(() => {
      const send = window.fetch.bind(window);
      let held = false;
      window.fetch = (input, init) => {
        if (held || init?.method !== "PUT" || !String(input).endsWith("/sidebar-state")) return send(input, init);
        held = true;
        return new Promise<Response>(() => undefined);
      };
    });
    await page.reload();
    await openSidebarRepo(page, "sb-quick-reload");
    await section(page, "Tags").click();
    await section(page, "Stashes").click();
    await expect(section(page, "Stashes")).toHaveAttribute("aria-expanded", "false");

    await page.reload();
    await expect(section(page, "Tags")).toBeVisible();

    // The first save carried the first section alone, so both can only come from the second one.
    await expect(section(page, "Tags")).toHaveAttribute("aria-expanded", "false");
    await expect(section(page, "Stashes")).toHaveAttribute("aria-expanded", "false");
  });
});

test.describe("the sidebar filter", () => {
  test("keeps entries whose names contain the text, ignoring case, opens what has matches, and restores the layout when cleared", async ({ signedIn: page }) => {
    await openSidebarRepo(page, "sb-filter");
    await section(page, "Local branches").click(); // collapsed by the user
    await expect(entry(page, "local", "main")).toHaveCount(0);
    const filter = page.getByTestId("sidebar-filter");

    await filter.fill("LOGIN");

    await expect(entry(page, "local", "feature/login")).toBeVisible();
    await expect(entry(page, "local", "main")).toHaveCount(0);
    await expect(entry(page, "remote-branch", "origin/feature/login")).toBeVisible();
    await expect(count(section(page, "Local branches"))).toHaveText("1");
    await expect(count(section(page, "Remotes"))).toHaveText("1");
    await expect(count(section(page, "Tags"))).toHaveText("0");
    await expect(count(section(page, "Stashes"))).toHaveText("0");

    await filter.press("Escape");

    await expect(filter).toHaveValue("");
    await expect(entry(page, "tag", "v1.0")).toBeVisible();
    await expect(entry(page, "local", "main")).toHaveCount(0); // still collapsed, as the user left it
    await expect(count(section(page, "Local branches"))).toHaveText("7");
  });
});

test.describe("jumping from the sidebar", () => {
  test("choosing a branch or tag selects its commit and scrolls it into view", async ({ signedIn: page }) => {
    const repo = createLongHistory(sandbox, "sb-jump", 600);
    const old = repo.git("rev-parse", "HEAD~500").trim();
    repo.git("tag", "old-release", old);
    repo.git("branch", "feature/early", repo.git("rev-parse", "HEAD~300").trim());
    await open(page, repo.path);
    await expect(entry(page, "tag", "old-release")).toBeVisible();

    await entry(page, "tag", "old-release").click();

    await expect(selected(page)).toContainText("Commit 100");
    await expect(page.getByTestId("subject")).toHaveText("Commit 100");
    await expect(async () => {
      const box = (await selected(page).boundingBox())!;
      const area = (await graph(page).boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(area.y);
      expect(box.y + box.height).toBeLessThanOrEqual(area.y + area.height + 1);
    }).toPass();

    // already selected but scrolled away: choosing it again brings it back
    await graph(page).evaluate((element) => element.scrollTo({ top: 0 }));
    await expect(selected(page)).toHaveCount(0);
    await entry(page, "tag", "old-release").click();
    await expect(selected(page)).toContainText("Commit 100");

    await entry(page, "local", "feature/early").click();
    await expect(page.getByTestId("subject")).toHaveText("Commit 300");
    await expect(selected(page)).toContainText("Commit 300");
  });

  test("choosing a stash selects its row", async ({ signedIn: page }) => {
    await openSidebarRepo(page, "sb-stash");

    await page.locator('[data-testid="sidebar-row"][data-kind="stash"]').first().click();

    await expect(selected(page)).toHaveAttribute("data-kind", "stash");
    await expect(page.getByTestId("stash-name")).toHaveText("stash@{0}");
  });

  test("choosing a worktree opens it in its own tab, or makes its tab active, and a missing one does nothing", async ({ signedIn: page }) => {
    await openSidebarRepo(page, "sb-open-worktree");
    await expect(tabs(page)).toHaveCount(1);
    const review = page.locator('[data-testid="sidebar-row"][data-kind="worktree"]', { hasText: "sb-open-worktree-review" });

    await review.click();

    await expect(tabs(page)).toHaveCount(2);
    await expect(tabs(page).nth(1)).toHaveClass(/active/);
    await expect(tabs(page).nth(1).locator(".label")).toHaveText("review"); // the two worktrees form a group
    // the new tab's sidebar marks its own worktree as the one it shows
    await expect(page.locator('[data-testid="sidebar-row"][data-kind="worktree"]', { hasText: "sb-open-worktree-review" })).toHaveAttribute("aria-current", "true");

    await tabs(page).first().locator("button.select").click();
    await expect(tabs(page).first()).toHaveClass(/active/);
    await review.click();
    await expect(tabs(page)).toHaveCount(2);
    await expect(tabs(page).nth(1)).toHaveClass(/active/);

    await tabs(page).first().locator("button.select").click();
    await page.locator('[data-testid="sidebar-row"][data-kind="worktree"]', { hasText: "sb-open-worktree-spike" }).click({ force: true });
    await expect(tabs(page)).toHaveCount(2);
    await expect(tabs(page).first()).toHaveClass(/active/);
  });

  test("a worktree whose tab was closed opens again in a new tab", async ({ signedIn: page }) => {
    await openSidebarRepo(page, "sb-reopen-worktree");
    const review = page.locator('[data-testid="sidebar-row"][data-kind="worktree"]', { hasText: "sb-reopen-worktree-review" });

    await review.click();
    await expect(tabs(page)).toHaveCount(2);
    await tabs(page).nth(1).getByRole("button", { name: /^Close/ }).click();
    await page.getByTestId("confirm-close").click();
    await expect(tabs(page)).toHaveCount(1);
    await expect(tabs(page).first()).toHaveClass(/active/);

    await review.click();
    await expect(tabs(page)).toHaveCount(2);
    await expect(tabs(page).nth(1)).toHaveClass(/active/);
    await expect(tabs(page).nth(1).locator(".label")).toHaveText("review");
  });
});

test.describe("the sidebar keyboard", () => {
  test("arrows move, Enter chooses, Left and Right collapse and expand", async ({ signedIn: page }) => {
    await openSidebarRepo(page, "sb-keyboard");
    const tree = page.getByTestId("sidebar-tree");
    await tree.focus();
    const focused = page.locator('[data-testid="sidebar-row"][data-focused="true"]');
    await expect(focused).toContainText("Local branches");

    await page.keyboard.press("ArrowLeft"); // collapses the section
    await expect(entry(page, "local", "main")).toHaveCount(0);
    await expect(section(page, "Local branches")).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.press("ArrowRight");
    await expect(entry(page, "local", "main")).toBeVisible();
    await page.keyboard.press("ArrowRight"); // into the section
    await expect(focused).toHaveAttribute("data-name", "feature");
    await page.keyboard.press("ArrowLeft"); // the folder is open, so it collapses
    await expect(entry(page, "local", "feature/login")).toHaveCount(0);
    await page.keyboard.press("ArrowRight");
    await expect(entry(page, "local", "feature/login")).toBeVisible();

    // Move down to main, then choose it. Each press waits for the focus to move before the next, so a slow machine cannot overshoot.
    let name = await focused.getAttribute("data-name");
    for (let step = 0; step < 20 && name !== "main"; step++) {
      await page.keyboard.press("ArrowDown");
      await expect(focused).not.toHaveAttribute("data-name", name!);
      name = await focused.getAttribute("data-name");
    }
    await expect(focused).toHaveAttribute("data-name", "main");
    await page.keyboard.press("Enter");
    await expect(selected(page)).toContainText("Update the changelog");

    await page.keyboard.press("End");
    await expect(focused).toHaveAttribute("data-name", "v1.1");
    await page.keyboard.press("Home");
    await expect(focused).toContainText("Local branches");
  });
});

test.describe("a sidebar taller than the window", () => {
  /** A long history with many branches on its newest commit, so the sidebar overflows several times over. */
  function manyBranches(name: string, branches: number) {
    const repo = createLongHistory(sandbox, name, 300);
    const commands = Array.from({ length: branches }, (_, index) => `create refs/heads/topic/branch-${String(index).padStart(3, "0")} HEAD\n`).join("");
    git(repo.path, ["update-ref", "--stdin"], {}, commands);
    return repo;
  }

  /** The shell stays inside the window: the page does not scroll, the status bar is on the bottom edge and no pane is taller than the area. */
  async function expectShellInWindow(page: Page) {
    await expect(async () => {
      const size = page.viewportSize()!;
      const measured = await page.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      return {
        scrollHeight: document.documentElement.scrollHeight,
        bodyScroll: document.body.scrollTop + document.documentElement.scrollTop,
        footerBottom: box("footer").bottom,
        footerTop: box("footer").top,
        sidebarBottom: box("app-sidebar").bottom,
        mainBottom: box("app-main-view").bottom,
        graphBottom: box('[data-testid="graph"]').bottom,
      };
      });
      expect(measured.scrollHeight).toBeLessThanOrEqual(size.height);
      expect(measured.bodyScroll).toBe(0);
      expect(measured.footerBottom).toBeLessThanOrEqual(size.height);
      for (const bottom of [measured.sidebarBottom, measured.mainBottom, measured.graphBottom]) expect(bottom).toBeLessThanOrEqual(measured.footerTop + 1);
    }).toPass();
  }

  test("the sidebar and the graph each scroll inside the window, and the graph renders only what fits", async ({ signedIn: page }) => {
    const repo = manyBranches("tall-sidebar", 150);
    await open(page, repo.path);
    await expect(entry(page, "local", "main")).toBeVisible();
    await expect(graph(page).locator("app-graph-row").first()).toBeVisible();
    await expectShellInWindow(page);

    // The tree is taller than its pane and scrolls on its own, down to the last row.
    const tree = page.getByTestId("sidebar-tree");
    await expect.poll(() => tree.evaluate((node) => node.scrollHeight > node.clientHeight * 3)).toBe(true);
    await tree.evaluate((node) => (node.scrollTop = node.scrollHeight));
    await expect(section(page, "Worktrees")).toBeInViewport();
    await expectShellInWindow(page);

    // The graph renders about a viewport of rows, not all of them, and its last commit can be reached.
    await expect.poll(() => graph(page).locator("app-graph-row").count()).toBeLessThan(100);
    await graph(page).focus();
    await page.keyboard.press("End");
    const last = graph(page).locator("app-graph-row", { has: page.locator(".subject", { hasText: /^Commit 1$/ }) });
    await expect(last).toBeInViewport({ ratio: 1 });
    await expect(async () => {
      const box = (await last.boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual((await page.locator("footer").boundingBox())!.y + 1);
    }).toPass();
    await expectShellInWindow(page);
  });

  test("the shell stays inside the window after a tab switch", async ({ signedIn: page }) => {
    const tall = manyBranches("tall-tabs", 100);
    const small = createLongHistory(sandbox, "small-tabs", 30);
    await open(page, tall.path);
    await expect(entry(page, "local", "main")).toBeVisible();
    await open(page, small.path);
    await expect(tabs(page)).toHaveCount(2);
    await tabs(page).filter({ hasText: "small-tabs" }).click();
    await expect(graph(page).locator("app-graph-row").first()).toBeVisible();
    await expectShellInWindow(page);

    await tabs(page).filter({ hasText: "tall-tabs" }).click();
    await expect(entry(page, "local", "main")).toBeVisible();
    await expectShellInWindow(page);
    const tree = page.getByTestId("sidebar-tree");
    await expect.poll(() => tree.evaluate((node) => node.scrollHeight > node.clientHeight)).toBe(true);
  });
});

test.describe("screenshots for review", () => {
  test.skip(!process.env["SWITCHYARD_SCREENSHOT_DIR"], "Set SWITCHYARD_SCREENSHOT_DIR to write the review screenshots.");
  const dir = process.env["SWITCHYARD_SCREENSHOT_DIR"];

  for (const theme of ["light", "dark"] as const) {
    test(`a sidebar taller than the window in the ${theme} theme`, async ({ openApp }) => {
      const page = await openApp(undefined, { colorScheme: theme });
      const repo = createLongHistory(sandbox, `shots-tall-${theme}`, 300);
      git(repo.path, ["update-ref", "--stdin"], {}, Array.from({ length: 150 }, (_, index) => `create refs/heads/topic/branch-${String(index).padStart(3, "0")} HEAD\n`).join(""));
      await open(page, repo.path);
      await expect(entry(page, "local", "main")).toBeVisible();
      await page.getByTestId(`theme-${theme}`).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await page.getByTestId("sidebar-tree").evaluate((node) => (node.scrollTop = node.scrollHeight / 2));
      await graph(page).focus();
      await page.keyboard.press("End");
      await expect(graph(page).locator("app-graph-row", { has: page.locator(".subject", { hasText: /^Commit 1$/ }) })).toBeInViewport({ ratio: 1 });
      await page.mouse.move(700, 800);
      await page.screenshot({ path: `${dir}/dev-d10-tall-sidebar-1440-${theme}.png` });
    });

    test(`the sidebar, the filter and the search in the ${theme} theme`, async ({ openApp }) => {
      const page = await openApp(undefined, { colorScheme: theme });
      const repo = createSidebarRepository(sandbox, `shots-${theme}/sidebar-app`);
      repo.write("notes.txt", "A change that is not committed\n");
      await open(page, repo.path);
      await expect(section(page, "Tags")).toBeVisible();
      await page.getByTestId(`theme-${theme}`).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await page.getByTestId("sidebar-tree").focus();
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      await page.mouse.move(700, 800);
      await page.screenshot({ path: `${dir}/dev-d9-sidebar-${theme}.png` });

      await page.getByTestId("sidebar-filter").fill("e");
      await page.getByTestId("sidebar-filter").fill("re");
      await page.mouse.move(700, 800);
      await page.screenshot({ path: `${dir}/dev-d9-sidebar-filter-${theme}.png` });
      await page.getByTestId("sidebar-filter").press("Escape");

      await graph(page).focus();
      await page.keyboard.press("ControlOrMeta+f");
      await page.getByTestId("search-input").fill("the");
      await expect(page.getByTestId("search-result")).not.toHaveText("");
      await expect(page.getByTestId("search-result")).toContainText("of");
      await page.mouse.move(700, 800);
      await page.screenshot({ path: `${dir}/dev-d9-graph-search-${theme}.png` });
    });
  }
});

test.describe("the mark for uncommitted changes in a worktree", () => {
  const worktree = (page: Page, name: string) => page.locator('[data-testid="sidebar-row"][data-kind="worktree"]', { hasText: name });
  const mark = (row: Locator) => row.getByTestId("worktree-changes");
  const foreground = (page: Page) => page.evaluate(() => void window.dispatchEvent(new Event("focus")));

  test("is on each worktree with changes, follows its tab, and is read again when the window comes back", async ({ signedIn: page }) => {
    const repo = createSidebarRepository(sandbox, "sb-marks");
    const review = join(repo.path, "..", "sb-marks-review");
    writeFileSync(join(review, "one.txt"), "one\n");
    writeFileSync(join(review, "two.txt"), "two\n");
    await open(page, repo.path);

    const row = worktree(page, "sb-marks-review");
    await expect(mark(row)).toHaveAccessibleName("2 changed files");
    await expect(mark(row)).toHaveAttribute("title", "2 changed files");
    await expect(row).toHaveAccessibleName(/2 changed files/);
    // The clean one and the one without its folder have no mark.
    await expect(page.getByTestId("worktree-changes")).toHaveCount(1);

    // No watcher looks at a worktree without a tab: coming back to the window reads it again.
    writeFileSync(join(review, "three.txt"), "three\n");
    await foreground(page);
    await expect(mark(row)).toHaveAccessibleName("3 changed files");
    git(review, ["clean", "--force", "--quiet"]);
    await foreground(page);
    await expect(page.getByTestId("worktree-changes")).toHaveCount(0);

    // With a tab the mark follows the tab's number at once, also for a tab in the background.
    await row.click();
    await expect(tabs(page)).toHaveCount(2);
    const main = page.locator('[data-testid="sidebar-row"][data-kind="worktree"]', { hasText: "sb-marks" }).filter({ hasNotText: "sb-marks-" });
    await expect(row).toHaveAttribute("aria-current", "true");
    repo.write("new.txt", "new\n");
    await expect(mark(main)).toHaveAccessibleName("1 changed file");
    await expect(tabs(page).first().getByTestId("tab-changes")).toHaveAccessibleName("1 changed file");

    // The number stays when the tab closes.
    await tabs(page).first().getByRole("button", { name: /^Close/ }).click();
    await page.getByTestId("confirm-close").click();
    await expect(tabs(page)).toHaveCount(1);
    await expect(mark(main)).toHaveAccessibleName("1 changed file");
  });

  const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
  for (const theme of ["light", "dark"] as const) {
    test(`pictures of the sidebar mark in the ${theme} theme`, async ({ openApp }) => {
      test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");
      const page = await openApp(undefined, { colorScheme: theme });
      const repo = createSidebarRepository(sandbox, `app-${theme}`);
      writeFileSync(join(repo.path, "..", `app-${theme}-review`, "one.txt"), "one\n");
      await open(page, repo.path);
      await page.getByTestId(`theme-${theme}`).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(page.getByTestId("worktree-changes")).toHaveCount(1);
      await section(page, "Worktrees").scrollIntoViewIfNeeded();
      await page.mouse.move(700, 600);
      await page.locator("app-sidebar").screenshot({ path: `${folder}/step9-sidebar-mark-${theme}.png` });
    });
  }
});
