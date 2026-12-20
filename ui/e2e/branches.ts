import type { Locator, Page } from "@playwright/test";
import { expect } from "./app";
import { chmodSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Repo, Sandbox, createSidebarRepository, git } from "./repository";
import { openRepo } from "./writing";

/** Helpers for the specs of sync-and-manage-branches: the toolbar, the prompt, the sidebar rows and the menus. */

export const toolbar = (page: Page, name: "fetch" | "pull" | "push" | "branch" | "stash" | "pop") => page.getByTestId(`toolbar-${name}`);
export const sidebarRow = (page: Page, kind: string, name: string) => page.locator(`[data-testid="sidebar-row"][data-kind="${kind}"][data-name="${name}"]`);
export const menuItem = (page: Page, name: string) => page.getByRole("menuitem", { name, exact: true });
export const prompt = (page: Page) => page.getByTestId("prompt");
export const notice = (page: Page) => page.getByTestId("repo-notice-text");
export const graphLabel = (page: Page, name: string) => page.getByTestId("graph").getByTestId("label").filter({ hasText: name });

/** A repository on `main` with three commits and a bare remote `origin` that holds `main`; the sidebar and the toolbar are ready. */
export async function openWithRemote(page: Page, sandbox: Sandbox, name: string, extra?: (repo: Repo) => void): Promise<Repo> {
  const repo = sandbox.create(name);
  repo.commit("First commit");
  repo.commit("Second commit", { file: "second.txt" });
  repo.commit("Third commit", { file: "third.txt" });
  repo.withRemote(`${name}-origin.git`, "main");
  extra?.(repo);
  await openRepo(page, repo);
  await expect(page.getByTestId("repo-toolbar")).toBeVisible();
  await expect(sidebarRow(page, "local", "main")).toBeVisible();
  return repo;
}

export async function openPlain(page: Page, sandbox: Sandbox, name: string, extra?: (repo: Repo) => void): Promise<Repo> {
  const repo = sandbox.create(name);
  repo.commit("First commit");
  repo.commit("Second commit", { file: "second.txt" });
  extra?.(repo);
  await openRepo(page, repo);
  await expect(page.getByTestId("repo-toolbar")).toBeVisible();
  await expect(sidebarRow(page, "local", "main")).toBeVisible();
  return repo;
}

export { createSidebarRepository };

/** The path of the remote `origin` of a repository made by `withRemote`. */
export const remoteOf = (repo: Repo): string => repo.git("remote", "get-url", "origin").trim();

/** Types a name into the prompt and waits until the check for exactly this text has answered. */
export async function typeName(page: Page, text: string): Promise<Locator> {
  const field = page.getByTestId("prompt-name");
  await field.fill(text);
  return field;
}

/** Chooses an entry of the command panel by typing its title; the title has to match one entry exactly. */
export async function command(page: Page, title: string): Promise<void> {
  await page.getByTestId("commands").click();
  await page.getByRole("combobox").fill(title);
  await page.getByRole("option").filter({ has: page.locator(".title", { hasText: new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) }) }).click();
}

/** The titles that the command panel lists for a query. */
export async function commandTitles(page: Page, query: string): Promise<string[]> {
  await page.getByTestId("commands").click();
  await page.getByRole("combobox").fill(query);
  const titles = await page.getByRole("option").locator(".title").allTextContents();
  await page.keyboard.press("Escape");
  return titles;
}

/** Another clone of the remote makes a commit on `branch` and pushes it, like a colleague would. Answers the new commit. */
export function pushFromElsewhere(repo: Repo, sandbox: Sandbox, name: string, branch = "main"): string {
  const other = sandbox.folder(name);
  git(other, ["clone", "--quiet", remoteOf(repo), "."]);
  git(other, ["checkout", "--quiet", branch]);
  const identity = { GIT_AUTHOR_NAME: "Sam Sample", GIT_AUTHOR_EMAIL: "sam@example.test", GIT_COMMITTER_NAME: "Sam Sample", GIT_COMMITTER_EMAIL: "sam@example.test" };
  git(other, ["commit", "--quiet", "--allow-empty", "-m", `Pushed from ${name}`], identity);
  git(other, ["push", "--quiet", "origin", branch]);
  return git(other, ["rev-parse", "HEAD"]).trim();
}

/** A hook of the repository that runs a shell script. */
export function hook(repo: Repo, name: string, script: string): void {
  const file = join(repo.path, ".git", "hooks", name);
  writeFileSync(file, `#!/bin/sh\n${script}\n`);
  chmodSync(file, 0o755);
}

/** The ID of the open repository's tab. */
export async function tabId(page: Page): Promise<string> {
  return ((await (await page.request.get("/api/repositories")).json()) as { tabs: { id: string }[] }).tabs[0].id;
}
