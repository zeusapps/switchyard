import type { Page } from "@playwright/test";
import { test, expect } from "./app";
import { Sandbox, createDemoRepository } from "./repository";

const sandbox = new Sandbox();
test.afterAll(async () => {
  await sandbox.dispose();
});

const graph = (page: Page) => page.getByTestId("graph");
const row = (page: Page, subject: string) => graph(page).locator("app-graph-row", { has: page.locator(".subject", { hasText: new RegExp(`^${subject}$`) }) });
const matches = (page: Page) => graph(page).locator("app-graph-row.match");
const selected = (page: Page) => graph(page).locator("app-graph-row.selected");
const input = (page: Page) => page.getByTestId("search-input");
const result = (page: Page) => page.getByTestId("search-result");

async function openDemo(page: Page, name: string) {
  const repo = createDemoRepository(sandbox, name);
  await page.request.post("/api/repositories", { data: { path: repo.path } });
  await expect(row(page, "Prepare version 1.1")).toBeVisible();
  return repo;
}

async function search(page: Page, text: string) {
  await graph(page).focus();
  await page.keyboard.press("ControlOrMeta+f");
  await expect(input(page)).toBeFocused();
  await input(page).fill(text);
}

test.describe("searching the graph", () => {
  test("Ctrl+F finds text that is only in a message body, highlights the match, counts it and selects it", async ({ signedIn: page }) => {
    await openDemo(page, "search-body");

    await search(page, "TALLER than the page"); // the body of "Fix the layout of the header", not its subject

    await expect(result(page)).toHaveText("1 of 1");
    await expect(matches(page)).toHaveCount(1);
    await expect(selected(page)).toHaveClass(/match/);
    await expect(selected(page)).toContainText("Fix the layout of the header");
    await expect(page.getByTestId("subject")).toHaveText("Fix the layout of the header");
    await expect(page.getByTestId("search-next")).toBeEnabled();
  });

  test("finds by author name, author email and a hash prefix, and marks every match", async ({ signedIn: page }) => {
    const repo = await openDemo(page, "search-author");

    await search(page, "sam sample"); // two commits
    await expect(result(page)).toHaveText("1 of 2");
    await expect(matches(page)).toHaveCount(2);
    await expect(selected(page)).toHaveCount(1);

    await input(page).fill("LEE@example");
    await expect(result(page)).toHaveText("1 of 2");
    await expect(row(page, "Fix the layout of the header")).toHaveClass(/match/);
    await expect(row(page, "Speed up the start of the application")).toHaveClass(/match/);
    await expect(matches(page)).toHaveCount(2);

    const hash = repo.git("rev-parse", "HEAD").trim();
    await input(page).fill(hash.slice(0, 6));
    await expect(result(page)).toHaveText("1 of 1");
    await expect(selected(page)).toContainText("Prepare version 1.1");
  });

  test("Enter and Shift+Enter go to the next and previous match and wrap at the ends", async ({ signedIn: page }) => {
    await openDemo(page, "search-steps");
    await search(page, "lee@example.test"); // newest first: "Speed up the start of the application", then "Fix the layout of the header"
    await expect(result(page)).toHaveText("1 of 2");
    await expect(selected(page)).toContainText("Speed up the start of the application");
    await expect(page.getByTestId("search-previous")).toHaveAttribute("title", "Previous match (Shift+Enter)");
    await expect(page.getByTestId("search-next")).toHaveAttribute("title", "Next match (Enter)");
    await expect(page.getByTestId("search-close")).toHaveAttribute("title", "Close search (Esc)");

    await input(page).press("Enter");
    await expect(result(page)).toHaveText("2 of 2");
    await expect(selected(page)).toContainText("Fix the layout of the header");
    await input(page).press("Enter"); // wraps to the first
    await expect(result(page)).toHaveText("1 of 2");
    await input(page).press("Shift+Enter"); // wraps to the last
    await expect(result(page)).toHaveText("2 of 2");
    await expect(selected(page)).toContainText("Fix the layout of the header");
    await page.getByTestId("search-previous").click();
    await expect(result(page)).toHaveText("1 of 2");
    await page.getByTestId("search-next").click();
    await expect(result(page)).toHaveText("2 of 2");
    await expect(input(page)).toBeVisible();
  });

  test("says that nothing was found and leaves the selection alone", async ({ signedIn: page }) => {
    await openDemo(page, "search-none");
    await row(page, "Add the settings page").click();
    await expect(selected(page)).toContainText("Add the settings page");

    await search(page, "no commit has this text");

    await expect(result(page)).toHaveText("Nothing found");
    await expect(selected(page)).toContainText("Add the settings page");
    await expect(matches(page)).toHaveCount(0);
    await expect(page.getByTestId("search-next")).toBeDisabled();
  });

  test("Escape closes the search and its highlights, and the selected commit stays selected", async ({ signedIn: page }) => {
    await openDemo(page, "search-close");
    await search(page, "sam sample");
    await expect(result(page)).toHaveText("1 of 2");
    await input(page).press("Enter");
    await expect(result(page)).toHaveText("2 of 2");
    await expect(selected(page)).toHaveCount(1);
    const subject = await selected(page).locator(".subject").innerText();

    await input(page).press("Escape");

    await expect(input(page)).toHaveCount(0);
    await expect(matches(page)).toHaveCount(0);
    await expect(page.getByTestId("subject")).toHaveText(subject);
    await expect(selected(page)).toHaveCount(1);
  });

  test("a match that is far from the view is scrolled into view", async ({ openApp }) => {
    const page = await openApp(undefined, { viewport: { width: 1200, height: 420 } });
    await openDemo(page, "search-scroll");
    // the viewport shows about 12 rows: the oldest commit is below the fold
    await search(page, "Start the project");
    await expect(selected(page)).toBeVisible();
    await expect(page.getByTestId("subject")).toHaveText("Start the project");
    await expect(async () => {
      const box = (await selected(page).boundingBox())!;
      const area = (await graph(page).boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(area.y + area.height + 1);
    }).toPass();
  });
});
