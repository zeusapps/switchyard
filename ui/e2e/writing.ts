import type { Locator, Page } from "@playwright/test";
import { expect } from "./app";
import { Repo } from "./repository";

/** Helpers for the specs of stage-and-commit: the working tree lists, the diff view and the commit box. */

export const graph = (page: Page) => page.getByTestId("graph");
export const wipRow = (page: Page) => graph(page).locator("app-graph-row.wip");
export const entries = (page: Page) => page.getByTestId("file-entry");

/** The entry of a file in the unstaged or the staged group: only the unstaged entries have Stage, only the staged ones have Unstage. */
export function entry(page: Page, group: "unstaged" | "staged", name: string): Locator {
  return entries(page)
    .filter({ has: page.getByTestId("file-name").getByText(name, { exact: true }) })
    .filter({ has: page.getByTestId(group === "staged" ? "unstage-file" : "stage-file") });
}

export async function openRepo(page: Page, repo: Repo): Promise<void> {
  await page.request.post("/api/repositories", { data: { path: repo.path } });
}

/**
 * Waits until the uncommitted changes row can be clicked. The row shows before the history arrives, and a click that lands while the
 * first page is drawn is lost in WebKit on a Mac (the row is redrawn between the press and the release).
 */
export async function waitForWorkingTreeRow(page: Page): Promise<void> {
  await expect(wipRow(page)).toBeVisible();
  await expect(page.getByTestId("graph-loading")).toHaveCount(0);
}

/** Selects the uncommitted changes row of the repository that the page shows. */
export async function selectWorkingTree(page: Page): Promise<void> {
  await waitForWorkingTreeRow(page);
  await wipRow(page).click();
  await expect(wipRow(page)).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("working-tree-summary")).toBeVisible();
}

/** Opens the repository and selects its uncommitted changes row. */
export async function openWorkingTree(page: Page, repo: Repo): Promise<void> {
  await openRepo(page, repo);
  await selectWorkingTree(page);
}

export function commitAll(repo: Repo, message: string): void {
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", message);
}

/** Presses the button of an entry; the buttons show on hover. */
export async function press(row: Locator, testId: string): Promise<void> {
  await row.hover();
  await row.getByTestId(testId).click();
}

export const group = (page: Page, name: "unstaged" | "staged" | "conflicted") => page.locator(`[data-testid="file-group"] [data-group="${name}"]`);

/** The unified line whose text is exactly this one. */
export const codeLine = (page: Page, text: string) => page.locator(".unified-line").filter({ has: page.locator("code", { hasText: new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) }) });

/** The gutter that chooses a line of the unified layout. */
export const gutterOf = (page: Page, text: string) => codeLine(page, text).getByTestId("line-gutter").last();
