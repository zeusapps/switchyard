import type { Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "./app";
import { Repo, Sandbox } from "./repository";

const sandbox = new Sandbox();
test.afterAll(async () => {
  await sandbox.dispose();
});

// The review screenshots are taken only when SWITCHYARD_SCREENSHOT_DIR names a folder.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];

const wipRow = (page: Page) => page.getByTestId("graph").locator("app-graph-row.wip");
const list = (page: Page) => page.getByTestId("file-list");
const sticky = (page: Page) => page.getByTestId("file-group-sticky");

/** 200 modified files in 20 folders, and 60 staged ones. */
function longTree(name: string): Repo {
  const repo = sandbox.create(name);
  for (let index = 0; index < 200; index++) repo.write(`dir${String(index % 20).padStart(2, "0")}/file${String(index).padStart(3, "0")}.txt`, "one\n");
  for (let index = 0; index < 60; index++) repo.write(`staged/s${index}.txt`, "one\n");
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Start");
  for (let index = 0; index < 200; index++) repo.write(`dir${String(index % 20).padStart(2, "0")}/file${String(index).padStart(3, "0")}.txt`, "one\ntwo\n");
  for (let index = 0; index < 60; index++) repo.write(`staged/s${index}.txt`, "one\ntwo\n");
  repo.git("add", "staged");
  return repo;
}

async function openWorkingTree(page: Page, repo: Repo, mode: "path" | "tree") {
  await page.request.post("/api/repositories", { data: { path: repo.path } });
  await expect(wipRow(page)).toBeVisible();
  await wipRow(page).click();
  await expect(page.getByTestId("file-group").first()).toContainText("Unstaged");
  if (mode === "tree") await page.getByTestId("mode-tree").click();
  await expect(list(page)).toBeVisible();
}

const scrollTo = (page: Page, offset: "half" | "end" | number) =>
  list(page).evaluate((element, to) => {
    element.scrollTop = to === "half" ? (element.scrollHeight - element.clientHeight) / 2 : to === "end" ? element.scrollHeight : to;
  }, offset);

for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme });

    for (const mode of ["path", "tree"] as const) {
      const label = mode === "path" ? "list" : "tree";

      test(`in the ${label} the header of a long group stays at the top, and the next header takes its place`, async ({ signedIn: page }) => {
        const repo = longTree(`sticky-${label}-${scheme}`);
        await openWorkingTree(page, repo, mode);

        // Before any scrolling the real header is the first row, so no second one is drawn.
        await expect(sticky(page)).toHaveCount(0);

        await scrollTo(page, mode === "path" ? 2600 : "half");
        await expect(sticky(page)).toBeVisible();
        await expect(sticky(page)).toContainText("Unstaged");
        await expect(page.getByTestId("group-count-sticky")).toHaveText("200 files");
        const top = (await list(page).boundingBox())!.y;
        expect((await sticky(page).boundingBox())!.y).toBeLessThan(top + 4);
        // The sticky header is opaque: the row under it is not read through it.
        expect(await sticky(page).evaluate((element) => getComputedStyle(element).backgroundColor)).not.toMatch(/rgba\(.*, 0\)|transparent/);

        if (folder) {
          mkdirSync(folder, { recursive: true });
          await page.locator("app-details-panel").screenshot({ path: join(folder, `dev-001-${label}-${scheme}.png`) });
        }

        // The next group arrives: the Staged header replaces it.
        // The Unstaged header is the first row, then its 200 files (and 20 folders in the tree), then the Staged header.
        await scrollTo(page, (mode === "path" ? 201 : 221) * 26 + 5);
        await expect(sticky(page)).toContainText("Staged");
        await expect(sticky(page)).not.toContainText("Unstaged");
        await expect(page.getByTestId("unstage-all-sticky")).toBeVisible();
        await expect(page.getByTestId("stage-all-sticky")).toHaveCount(0);

        // Stage all works from the sticky header.
        await scrollTo(page, "half");
        await expect(page.getByTestId("stage-all-sticky")).toBeVisible();
        await page.getByTestId("stage-all-sticky").click();
        await expect(page.getByTestId("file-group")).toHaveCount(1);
        await expect(page.getByTestId("file-group")).toContainText("Staged");
      });
    }

    test("a row that the keyboard moves up to is shown below the sticky header", async ({ signedIn: page }) => {
      const repo = longTree(`sticky-keys-${scheme}`);
      await openWorkingTree(page, repo, "path");
      await scrollTo(page, 2600);
      await expect(sticky(page)).toBeVisible();
      // The first row that shows below the header; the one above it is under the header.
      const bottom = (await sticky(page).boundingBox())!.y + (await sticky(page).boundingBox())!.height;
      const at = await page.getByTestId("file-entry").evaluateAll((rows, edge) => rows.findIndex((row) => row.getBoundingClientRect().top >= edge - 1), bottom);
      expect(at).toBeGreaterThanOrEqual(0);
      const first = page.getByTestId("file-entry").nth(at);
      const name = await first.getByTestId("file-name").textContent();
      await first.click();
      await page.keyboard.press("ArrowUp");
      const cursor = page.locator(".row.cursor");
      await expect(cursor).toBeVisible();
      await expect(cursor).not.toContainText(name!);
      await expect.poll(async () => (await cursor.boundingBox())!.y).toBeGreaterThanOrEqual(bottom - 1);
    });
  });
}
