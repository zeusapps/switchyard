import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { test, expect } from "./app";
import { Repo, Sandbox, createDemoRepository } from "./repository";
import { waitForWorkingTreeRow } from "./writing";

const sandbox = new Sandbox();
test.afterAll(async () => sandbox.dispose());

const graph = (page: Page) => page.getByTestId("graph");
const row = (page: Page, subject: string) => graph(page).locator("app-graph-row", { has: page.locator(".subject", { hasText: new RegExp(`^${subject}$`) }) });
const wipRow = (page: Page) => graph(page).locator("app-graph-row.wip");
const selected = (page: Page) => graph(page).locator("app-graph-row.selected");
const fileEntry = (page: Page, name: string) => page.getByTestId("file-entry").filter({ has: page.getByTestId("file-name").getByText(name, { exact: true }) });

async function open(page: Page, repo: Repo) {
  await page.request.post("/api/repositories", { data: { path: repo.path } });
}

function diverged(name: string): Repo {
  const repo = sandbox.create(name);
  repo.commit("Shared base");
  repo.git("branch", "feature/review");
  repo.git("switch", "--quiet", "feature/review");
  repo.write("feature.txt", "feature change\n");
  repo.git("add", "feature.txt");
  repo.git("commit", "--quiet", "-m", "Feature change");
  repo.git("switch", "--quiet", "main");
  repo.write("main.txt", "main change\n");
  repo.git("add", "main.txt");
  repo.git("commit", "--quiet", "-m", "Main change");
  return repo;
}

test.describe("commit comparison", () => {
  test("compares graph rows, names both sides, swaps, uses the merge base and ends when the second row is chosen again", async ({ signedIn: page }) => {
    await open(page, diverged("compare-graph"));
    await expect(row(page, "Main change")).toBeVisible();
    await row(page, "Main change").click();
    await row(page, "Feature change").click({ modifiers: ["ControlOrMeta"] });

    await expect(page.getByTestId("comparison-panel")).toBeVisible();
    await expect(page.getByTestId("comparison-sides")).toContainText("Feature change");
    await expect(page.getByTestId("comparison-sides")).toContainText("Main change");
    await expect(page.getByTestId("comparison-sides")).toContainText("feature/review");
    await expect(page.getByTestId("comparison-sides")).toContainText("main");
    await expect(fileEntry(page, "feature.txt")).toBeVisible();
    await expect(fileEntry(page, "main.txt")).toBeVisible();
    await expect(page.getByTestId("comparison-ancestor")).toContainText("Common ancestor:");
    await expect(row(page, "Feature change").getByTestId("comparison-mark")).toBeVisible();
    await expect(page.getByTestId("subject")).toHaveCount(0); // the single-commit summary gives way to the two-sided header

    const before = await page.getByTestId("comparison-sides").innerText();
    await page.getByTestId("comparison-swap").click();
    await expect.poll(() => page.getByTestId("comparison-sides").innerText()).not.toBe(before);
    await page.getByTestId("comparison-since-split").check();
    await expect(page.getByTestId("comparison-since-split")).toBeChecked();
    await expect(page.getByTestId("file-entry").filter({ hasText: "feature.txt" })).toBeVisible();

    await row(page, "Feature change").click({ modifiers: ["ControlOrMeta"] });
    await expect(page.getByTestId("comparison-panel")).toHaveCount(0);
    await expect(page.getByTestId("subject")).toHaveText("Main change");

    await row(page, "Feature change").click({ modifiers: ["ControlOrMeta"] });
    await graph(page).focus();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("comparison-panel")).toHaveCount(0);
  });

  test("a sidebar branch sets and reveals the second side; a plain graph click ends the comparison", async ({ signedIn: page }) => {
    await open(page, diverged("compare-sidebar"));
    await row(page, "Main change").click();
    await page.locator('[data-testid="sidebar-row"][data-kind="local"][data-name="feature/review"]').click({ modifiers: ["ControlOrMeta"] });

    await expect(page.getByTestId("comparison-panel")).toBeVisible();
    await expect(selected(page).locator(".subject")).toHaveText("Main change");
    await expect(row(page, "Feature change").getByTestId("comparison-mark")).toBeVisible();
    await row(page, "Shared base").click();
    await expect(page.getByTestId("comparison-panel")).toHaveCount(0);
    await expect(selected(page).locator(".subject")).toHaveText("Shared base");
  });

  test("ends when either compared hash disappears from the graph", async ({ signedIn: page }) => {
    const repo = diverged("compare-hash-gone");
    await open(page, repo);
    await row(page, "Main change").click();
    await row(page, "Feature change").click({ modifiers: ["ControlOrMeta"] });
    await expect(page.getByTestId("comparison-panel")).toBeVisible();
    await fileEntry(page, "feature.txt").click();
    await expect(page.getByTestId("diff-view")).toBeVisible();

    repo.git("branch", "--delete", "--force", "feature/review");
    await expect(row(page, "Feature change")).toHaveCount(0);
    await expect(page.getByTestId("comparison-panel")).toHaveCount(0);
    await expect(page.getByTestId("diff-view")).toHaveCount(0);
    await expect(selected(page).locator(".subject")).toHaveText("Main change");

    repo.git("switch", "--quiet", "--create", "temporary");
    repo.commit("Temporary selected");
    repo.git("switch", "--quiet", "main");
    await expect(row(page, "Temporary selected")).toBeVisible();
    await row(page, "Temporary selected").click();
    await row(page, "Main change").click({ modifiers: ["ControlOrMeta"] });
    await expect(page.getByTestId("comparison-panel")).toBeVisible();
    await fileEntry(page, "notes.txt").click();
    await expect(page.getByTestId("diff-view")).toBeVisible();
    repo.git("branch", "--delete", "--force", "temporary");
    await expect(row(page, "Temporary selected")).toHaveCount(0);
    await expect(page.getByTestId("comparison-panel")).toHaveCount(0);
    await expect(page.getByTestId("diff-view")).toHaveCount(0);
    await expect(selected(page).locator(".subject")).toHaveText("Main change");
    await expect(page.getByTestId("subject")).toHaveText("Main change");
    await expect(fileEntry(page, "main.txt")).toBeVisible();
  });

  test("disables since-split for unrelated histories", async ({ signedIn: page }) => {
    const repo = sandbox.create("compare-unrelated");
    repo.commit("First history");
    repo.git("switch", "--quiet", "--orphan", "isolated");
    repo.git("clean", "-fd");
    repo.write("separate.txt", "separate\n");
    repo.git("add", "separate.txt");
    repo.git("commit", "--quiet", "-m", "Unrelated history");
    repo.git("switch", "--quiet", "main");
    await open(page, repo);

    await expect(row(page, "Unrelated history")).toBeVisible();
    await row(page, "Unrelated history").click();
    await row(page, "First history").click({ modifiers: ["ControlOrMeta"] });
    await expect(page.getByTestId("comparison-ancestor")).toContainText("No common ancestor");
    await expect(page.getByTestId("comparison-since-split")).toBeDisabled();
  });

  test("shows no differences for distinct commits with equal trees", async ({ signedIn: page }) => {
    const repo = sandbox.create("compare-equal-trees");
    repo.commit("Tree is unchanged");
    repo.git("commit", "--quiet", "--allow-empty", "-m", "Empty follow-up");
    await open(page, repo);

    await expect(row(page, "Empty follow-up")).toBeVisible();
    await row(page, "Empty follow-up").click();
    await row(page, "Tree is unchanged").click({ modifiers: ["ControlOrMeta"] });
    await expect(page.getByTestId("comparison-panel")).toBeVisible();
    await expect(page.getByTestId("changes-empty")).toHaveText("The compared commits have no differences.");
  });

  test("does not put the uncommitted changes row into a comparison", async ({ signedIn: page }) => {
    const repo = createDemoRepository(sandbox, "compare-wip-row");
    await open(page, repo);
    await waitForWorkingTreeRow(page);
    await row(page, "Prepare version 1.1").click();
    await wipRow(page).click({ modifiers: ["ControlOrMeta"] });
    await expect(page.getByTestId("comparison-panel")).toHaveCount(0);
    await expect(wipRow(page)).toHaveAttribute("aria-selected", "true");
  });
});

test.describe("comparison screenshots", () => {
  test.skip(!process.env["SWITCHYARD_SCREENSHOT_DIR"], "Set SWITCHYARD_SCREENSHOT_DIR to write the review screenshots.");

  for (const theme of ["light", "dark"] as const) {
    test(`${theme} comparison`, async ({ openApp }) => {
      const page = await openApp(undefined, { colorScheme: theme });
      await open(page, diverged(`compare-screen-${theme}`));
      await row(page, "Main change").click();
      await row(page, "Feature change").click({ modifiers: ["ControlOrMeta"] });
      await expect(page.getByTestId("comparison-panel")).toBeVisible();
      await expect(page.getByTestId("file-entry").first()).toBeVisible();
      const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"]!;
      mkdirSync(folder, { recursive: true });
      await page.screenshot({ path: join(folder, `dev-d6-comparison-${theme}.png`) });
    });
  }
});
