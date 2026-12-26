import type { Page } from "@playwright/test";
import { expect } from "./app";
import { addWorktree, createProject, openTabs, worktreeRow } from "./removal";
import { Repo, Sandbox } from "./repository";

/** Helpers for the specs of the agent badge. */

export interface Shop {
  repo: Repo;
  login: string;
  search: string;
}

/** A project with two linked worktrees, `<name>-fix-login` (with a folder `src`) and `<name>-search`, opened as tabs; the main tab is active. */
export async function openShop(page: Page, sandbox: Sandbox, name: string): Promise<Shop> {
  const repo = createProject(sandbox, name);
  repo.commitFiles("Add the page", { "src/login.ts": "export const login = 1;\n" });
  const login = addWorktree(sandbox, repo, "fix-login");
  const search = addWorktree(sandbox, repo, "search");
  await openTabs(page, login, search, repo.path);
  return { repo, login, search };
}

export const rowBadge = (page: Page, worktree: string) => worktreeRow(page, worktree).getByTestId("worktree-agent");
export const tabBadge = (page: Page, folder: string) => page.locator(`[data-testid="tab"][title$="${folder}"]`).getByTestId("tab-agent");

/** The window loses the focus and gets it back, which reads the list at once. */
export async function refocus(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.hasFocus = () => false;
    window.dispatchEvent(new Event("blur"));
    Reflect.deleteProperty(document, "hasFocus");
    window.dispatchEvent(new Event("focus"));
  });
}

/** Reads the list again until `check` holds. The backend keeps an answer for a few seconds, so one read can be too early. */
export async function afterReading(page: Page, check: () => Promise<void>): Promise<void> {
  await expect(async () => {
    await refocus(page);
    await check();
  }).toPass({ intervals: [500], timeout: 20_000 });
}
