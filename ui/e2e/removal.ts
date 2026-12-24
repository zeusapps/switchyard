import type { Page } from "@playwright/test";
import { existsSync } from "node:fs";
import { isAbsolute, join, relative } from "node:path";
import { expect } from "./app";
import { sidebarRow } from "./branches";
import { Repo, Sandbox } from "./repository";

/** Helpers for the specs of the removal of worktrees. Every worktree that goes is one that the test made inside its own sandbox. */

export const removal = (page: Page) => page.getByTestId("removal");
export const cleanup = (page: Page) => page.getByTestId("cleanup");
export const worktreeRow = (page: Page, name: string) => page.locator('[data-testid="sidebar-row"][data-kind="worktree"]').filter({ has: page.getByText(name, { exact: true }) });
export const tabNamed = (page: Page, name: string) => page.getByTestId("tab").filter({ has: page.getByText(name, { exact: true }) });

export function inside(sandbox: Sandbox, path: string): string {
  const way = relative(sandbox.root, path);
  if (!way || way.startsWith("..") || isAbsolute(way)) throw new Error(`${path} is not inside the sandbox of the test`);
  return path;
}

/** A repository `name` on main with one commit. Build output (`node_modules/`, `dist/`) and `.env` are ignored. */
export function createProject(sandbox: Sandbox, name: string): Repo {
  const repo = sandbox.create(name);
  repo.commitFiles("Start the project", { ".gitignore": "node_modules/\ndist/\n.env\n", "readme.md": "The application.\n" });
  return repo;
}

/** A worktree beside the repository on a new branch of the same name; `merged` gives it a commit that main then merges. */
export function addWorktree(sandbox: Sandbox, repo: Repo, branch: string, options: { merged?: boolean } = {}): string {
  const path = inside(sandbox, join(sandbox.root, `${repo.path.split(/[\\/]/).pop()}-${branch}`));
  repo.git("worktree", "add", "--quiet", "-b", branch, path);
  if (options.merged) {
    repo.git("-C", path, "commit", "--quiet", "--allow-empty", "--message", `Work of ${branch}`);
    repo.git("merge", "--no-ff", "--quiet", "--message", `Merge ${branch}`, branch);
  }
  return path;
}

/**
 * A worktree whose branch was pushed, squash merged into main and deleted on the remote: it looks finished, but git does not find
 * its commit in main, so the branch cannot be deleted. The repository needs a remote with main.
 */
export function addSquashMerged(sandbox: Sandbox, repo: Repo, branch: string): string {
  const path = addWorktree(sandbox, repo, branch);
  repo.write(`${relative(repo.path, path)}/${branch}.txt`, "work\n");
  repo.git("-C", path, "add", "--all");
  repo.git("-C", path, "commit", "--quiet", "--message", `Work of ${branch}`);
  repo.git("push", "--quiet", "--set-upstream", "origin", branch);
  repo.git("merge", "--squash", "--quiet", branch);
  repo.git("commit", "--quiet", "--message", `Squash of ${branch}`);
  repo.git("push", "--quiet", "origin", "main");
  repo.git("push", "--quiet", "origin", "--delete", branch);
  return path;
}

export const listed = (repo: Repo, branch: string) => repo.git("worktree", "list", "--porcelain").includes(`branch refs/heads/${branch}\n`);
export const hasBranch = (repo: Repo, branch: string) => repo.git("branch", "--list", branch).trim() !== "";

/** Opens the folders as tabs, one after the other, and waits for the sidebar of the last, which is the active one. */
export async function openTabs(page: Page, ...paths: string[]): Promise<void> {
  for (const path of paths) await page.request.post("/api/repositories", { data: { path } });
  await expect(page.getByTestId("tab")).toHaveCount(paths.length);
  await expect(sidebarRow(page, "local", "main")).toBeVisible();
}

export function expectGone(path: string): Promise<void> {
  return expect.poll(() => existsSync(path)).toBe(false);
}
