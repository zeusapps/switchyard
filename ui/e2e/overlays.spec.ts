import type { Locator, Page } from "@playwright/test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "./app";
import { menuItem, sidebarRow } from "./branches";
import { ringsOf } from "./rings";
import { addSquashMerged, addWorktree, createProject, inside, openTabs, worktreeRow } from "./removal";
import { Sandbox, createLongHistory, createSidebarRepository, git } from "./repository";

const sandbox = new Sandbox();
test.afterAll(async () => sandbox.dispose());
const graph = (page: Page) => page.getByTestId("graph");
const selected = (page: Page) => graph(page).locator("app-graph-row.selected");
const dialog = (page: Page) => page.getByRole("dialog");
const input = (page: Page) => page.getByRole("combobox");
const menu = (page: Page) => page.getByRole("menu");
const item = (page: Page, name: string) => page.getByRole("menuitem", { name, exact: true });
const press = (page: Page) => page.keyboard.press("ControlOrMeta+p");
const open = (page: Page, path: string) => page.request.post("/api/repositories", { data: { path } });
const right = (target: Locator) => target.click({ button: "right" });
const mode = (page: Page) => page.locator("html").getAttribute("data-theme");
const surface = (page: Page) => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--surface").trim());
const command = async (page: Page, title: string) => {
  await press(page);
  await input(page).fill(title);
  await input(page).press("Enter");
};

async function history(page: Page, name: string) {
  const repo = sandbox.create(name);
  const first = repo.commit("Start parser");
  repo.git("branch", "feature/parser");
  repo.git("tag", "v1");
  const second = repo.commit("Improve search", { file: "src/search.ts" });
  await open(page, repo.path);
  await expect(graph(page).locator("app-graph-row")).toHaveCount(2);
  return { repo, first, second };
}

async function diff(page: Page, name: string) {
  const repo = sandbox.create(name);
  const lines = Array.from({ length: 220 }, (_, index) => `export const number${index} = ${index};`);
  for (const stage of ["before", "after"]) {
    lines[0] = lines[219] = `export const stage = "${stage}";`;
    repo.write("src/example.ts", lines.join("\n") + "\n");
    repo.git("add", "--all");
    repo.git("commit", "--quiet", "-m", stage === "before" ? "Start parser" : "Update example");
  }
  await open(page, repo.path);
  await graph(page).getByText("Update example", { exact: true }).click();
  await page.getByTestId("file-entry").first().click();
  await page.getByTestId("diff-fold").first().getByRole("button", { name: "Show all" }).click();
  const viewport = page.getByTestId("diff-viewport");
  await expect.poll(() => viewport.evaluate((el) => el.scrollHeight)).toBeGreaterThan(3000);
  await viewport.evaluate((el) => { el.scrollTop = 1100; });
  await expect(page.getByTestId("diff-line").filter({ hasText: "number60 " }).first()).toBeVisible();
  return viewport;
}

test("commands with no repository, shortcut toggle, outside click and a mode action", async ({ signedIn: page }) => {
  await page.getByTestId("commands").click();
  await expect(input(page)).toBeFocused();
  await expect(dialog(page)).toContainText("Open repository");
  await expect(dialog(page)).not.toContainText("Close tab");
  await expect(dialog(page)).toContainText("Choose dark color theme");
  await press(page);
  await expect(dialog(page)).toBeHidden();
  await press(page);
  await expect(input(page)).toBeFocused();
  await page.mouse.click(10, 10);
  await expect(dialog(page)).toBeHidden();
  await press(page);
  for (const key of ["Tab", "Shift+Tab", "Control+Tab"]) {
    await page.keyboard.press(key);
    await expect(input(page)).toBeFocused();
  }
  await page.keyboard.type("dark");
  await page.keyboard.press("Enter");
  await expect.poll(() => mode(page)).toBe("dark");
});

/** Holds the answer of the references request, which carries the branches, until the returned function is called. */
async function delayBranches(page: Page): Promise<() => void> {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((done) => (release = done));
  await page.route(/\/references(\?|$)/, async (route) => {
    await gate;
    await route.continue();
  });
  return release;
}

test("Enter takes the branch that arrives after the user typed its name, and starts no commit search", async ({ signedIn: page }) => {
  const repo = sandbox.create("command-late-branch");
  repo.commit("First");
  repo.git("branch", "topic-one");
  repo.commit("Second");
  const release = await delayBranches(page);
  await open(page, repo.path);
  await expect(graph(page).locator("app-graph-row")).toHaveCount(2);
  await graph(page).getByText("Second", { exact: true }).click();
  await expect(selected(page)).toContainText("Second");
  await press(page);
  await input(page).fill("topic");
  const marked = dialog(page).getByRole("option", { selected: true });
  await expect(marked).toContainText("Find commits");
  release();
  await expect(dialog(page).getByRole("option").first()).toContainText("topic-one");
  await expect(marked).toContainText("topic-one");
  await page.keyboard.press("Enter");
  await expect(dialog(page)).toBeHidden();
  await expect(selected(page)).toContainText("First");
  await expect(page.getByPlaceholder("Search message, author, email or hash")).toHaveCount(0);
});

test("the marked branch survives external edits and an insertion before it", async ({ signedIn: page }) => {
  const repo = sandbox.create("command-refresh");
  repo.commit("First");
  repo.git("branch", "topic-one");
  repo.commit("Second");
  repo.git("branch", "topic-two");
  const release = await delayBranches(page);
  await open(page, repo.path);
  await graph(page).getByText("First", { exact: true }).click();
  await press(page);
  await input(page).fill("topic");
  const marked = dialog(page).getByRole("option", { selected: true });
  release();
  await expect(marked).toContainText("topic-one");
  await page.keyboard.press("ArrowDown");
  await expect(marked).toContainText("topic-two");
  repo.write("notes.txt", "external edit\n");
  await expect(graph(page).locator("app-graph-row.wip")).toBeVisible();
  await expect(marked).toContainText("topic-two");
  repo.git("branch", "topic-extra", "HEAD~1");
  await expect(dialog(page).getByRole("option").first()).toContainText("topic-extra");
  await expect(marked).toContainText("topic-two");
  await page.keyboard.press("Enter");
  await expect(selected(page)).toContainText("Second");
});

test("a still pointer does not move the mark while branches arrive, and a vertical move over another entry does", async ({ signedIn: page }) => {
  const repo = sandbox.create("command-hover");
  repo.commit("First");
  repo.git("branch", "topic-one");
  repo.git("branch", "topic-two");
  repo.git("branch", "topic-three");
  const release = await delayBranches(page);
  await open(page, repo.path);
  await graph(page).getByText("First", { exact: true }).click();
  await press(page);
  await input(page).fill("topic");
  const options = dialog(page).getByRole("option");
  const marked = dialog(page).getByRole("option", { selected: true });
  await expect(marked).toContainText("Find commits");
  // The pointer rests where the second entry will be once the branches arrive.
  const box = (await options.first().boundingBox())!;
  const x = box.x + box.width / 2;
  await page.mouse.move(x, box.y + box.height * 1.5);
  release();
  await expect(options).toHaveCount(16); // the find entry, three places, three "Check out" commands and the merge, rebase and fast-forward of each branch
  await expect(marked).toContainText("topic-");
  const first = await options.first().textContent();
  await expect(marked).toHaveText(first!);
  // Proves that the resting pointer does not move the mark after the list has grown under it.
  await page.waitForTimeout(300);
  await expect(marked).toHaveText(first!);
  // A real move straight down, along one axis, moves the mark to the entry under the pointer.
  await page.mouse.move(x, box.y + box.height * 2.5, { steps: 4 });
  await expect(marked).toHaveText((await options.nth(2).textContent())!);
});

test("a vertical pointer move over a theme previews it", async ({ openApp }) => {
  const page = await openApp(undefined, { colorScheme: "dark" });
  await page.getByTestId("color-themes").click();
  const options = dialog(page).getByRole("option");
  await expect(dialog(page).getByRole("option", { selected: true })).toContainText("Switchyard");
  const box = (await options.nth(1).boundingBox())!;
  const x = box.x + box.width / 2;
  await page.mouse.move(x, box.y + box.height / 2 - 6);
  await page.mouse.move(x, box.y + box.height / 2 + 6, { steps: 3 });
  await expect(dialog(page).getByRole("option", { selected: true })).toHaveText((await options.nth(1).textContent())!);
});

test("graph focus and place survive dismissal, branch names and 1,001 tags can be searched", async ({ signedIn: page }) => {
  const repo = sandbox.create("command-places");
  const hash = repo.commit("Feature base");
  repo.git("branch", "feature/login");
  repo.commit("Latest");
  git(repo.path, ["update-ref", "--stdin"], {}, Array.from({ length: 1001 }, (_, index) => `create refs/tags/series-${index} ${hash}\n`).join(""));
  await open(page, repo.path);
  await graph(page).getByText("Latest", { exact: true }).click();
  await graph(page).focus();
  await press(page);
  await input(page).press("Escape");
  await expect(graph(page)).toBeFocused();
  await expect(selected(page)).toContainText("Latest");
  await expect(graph(page)).toHaveJSProperty("scrollTop", 0);
  await press(page);
  await input(page).fill("series");
  await expect(dialog(page)).toContainText("952 more matches");
  await expect(dialog(page).getByRole("option")).toHaveCount(50);
  await input(page).press("ArrowUp");
  await expect(dialog(page).getByRole("option", { selected: true })).toBeInViewport();
  await input(page).press("ArrowDown");
  await expect(dialog(page).getByRole("option", { selected: true })).toContainText("series-0");
  await expect(input(page)).toBeFocused();
  await input(page).fill("LOGIN feature");
  await input(page).press("Enter");
  await expect(selected(page)).toContainText("Feature base");
});

test("the question blocks shortcuts, restores a diff on Cancel or Escape, then search opens the graph", async ({ signedIn: page }) => {
  const viewport = await diff(page, "protected-diff");
  const close = page.getByTestId("close-diff");
  await close.focus();
  await page.keyboard.press("ControlOrMeta+w");
  await expect(page.getByTestId("confirm-close")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(dialog(page).getByText("Cancel")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByTestId("confirm-close")).toBeFocused();
  for (const key of ["ControlOrMeta+w", "Control+Tab", "ControlOrMeta+f", "ControlOrMeta+p"]) await page.keyboard.press(key);
  await expect(page.getByTestId("confirm-close")).toBeFocused();
  await expect(dialog(page)).toHaveCount(1);
  await expect(dialog(page)).toContainText("protected-diff");
  await dialog(page).getByText("Cancel").click();
  await expect(close).toBeFocused();
  await page.getByRole("button", { name: "Close protected-diff" }).click();
  await dialog(page).press("Escape");
  await expect(close).toBeFocused();
  await expect(viewport).toHaveJSProperty("scrollTop", 1100);
  await press(page);
  await input(page).press("Escape");
  await expect(viewport).toHaveJSProperty("scrollTop", 1100);
  await expect(page.getByTestId("search-input")).toHaveCount(0);
  await press(page);
  await input(page).fill("parser");
  await expect(dialog(page).getByRole("option")).toHaveCount(1);
  await input(page).press("Enter");
  await expect(page.getByTestId("search-input")).toHaveValue("parser");
  await expect(selected(page)).toContainText("Start parser");
});

test("middle click names another tab, outside removal cancels the question, menu and commands ask too", async ({ signedIn: page }) => {
  await history(page, "other-tab");
  const id = (await (await page.request.get("/api/repositories")).json()).activeId;
  await history(page, "current-tab");
  const tabs = page.getByTestId("tab");
  await expect(tabs).toHaveCount(2);
  await tabs.first().click({ button: "middle" });
  await expect(dialog(page)).toContainText("Close other-tab?");
  await page.keyboard.press("Control+Tab");
  await expect(page.getByTestId("tab").last()).toHaveClass(/active/);
  await page.keyboard.press("Escape");
  await right(tabs.first());
  await item(page, "Close tab").click();
  await expect(dialog(page)).toContainText("Close other-tab?");
  await page.request.delete(`/api/repositories/${id}`);
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByRole("tab", { selected: true })).toContainText("current-tab");
  await right(tabs.first());
  await item(page, "Close tab").click();
  await expect(dialog(page)).toContainText("Close current-tab?");
  await page.keyboard.press("Escape");
  await command(page, "close tab");
  await page.getByTestId("confirm-close").click();
  await expect(tabs).toHaveCount(0);
});

test("themes of the mode in use preview without saving, and a theme of the other mode keeps that mode when it is chosen", async ({ openApp }) => {
  const page = await openApp(undefined, { colorScheme: "dark" });
  await page.getByTestId("color-themes").click();
  await expect(dialog(page).getByRole("option", { selected: true })).toContainText("Switchyard");
  await page.keyboard.press("Tab");
  await expect(dialog(page).getByRole("button", { name: "Light" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(dialog(page).getByRole("button", { name: "Dark" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(input(page)).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(input(page)).toBeFocused();
  const original = await surface(page);
  for (const [name, color] of [["Dracula", "#282a36"], ["Nord", "#2e3440"], ["One Dark Pro", "#282c34"]]) {
    await input(page).fill(name);
    await expect.poll(() => surface(page)).toBe(color);
  }
  await input(page).press("Escape");
  await expect.poll(() => surface(page)).toBe(original);
  await page.reload();
  await expect.poll(() => surface(page)).toBe(original);
  // The startup style already gives the saved color before the app runs. The tab bar adds the shortcut listener when it is created, so its button shows that keys are handled.
  await expect(page.getByTestId("commands")).toBeVisible();
  await command(page, "choose dark color");
  await input(page).fill("Nord");
  await expect.poll(() => surface(page)).toBe("#2e3440");
  await page.emulateMedia({ colorScheme: "light" });
  // The list is of dark themes, so the window shows it as dark mode although the system is light now.
  await expect(dialog(page)).not.toContainText("No preview");
  await expect.poll(() => mode(page)).toBe("dark");
  await expect.poll(() => surface(page)).toBe("#2e3440");
  await dialog(page).getByRole("option").filter({ hasText: "Nord" }).first().click();
  await expect.poll(() => mode(page)).toBe("dark");
  await expect.poll(() => surface(page)).toBe("#2e3440");
  await expect.poll(async () => (await (await page.request.get("/api/preferences")).json()).theme).toBe("dark");
  await page.getByTestId("color-themes").click();
  const current = dialog(page).getByRole("option", { selected: true });
  await expect(current).toContainText("Nord");
  await expect(current).toContainText("Current");
  await expect(current).toBeInViewport();
});

const preferences = async (page: Page) => (await page.request.get("/api/preferences")).json();

test("marking a light theme in dark mode shows it in the window, and Escape brings the dark theme and mode back", async ({ openApp }) => {
  const page = await openApp(undefined, { colorScheme: "dark" });
  await page.getByTestId("theme-dark").click();
  const original = await surface(page);
  await page.getByTestId("color-themes").click();
  await dialog(page).getByRole("button", { name: "Light" }).click();
  await expect.poll(() => mode(page)).toBe("light");
  const seen: string[] = [];
  for (const name of ["Solarized Light", "Catppuccin Latte"]) {
    await input(page).fill(name);
    await expect(dialog(page).getByRole("option").first()).toContainText(name);
    const before = seen.at(-1) ?? original;
    await expect.poll(() => surface(page)).not.toBe(before);
    await expect.poll(() => mode(page)).toBe("light");
    seen.push(await surface(page));
  }
  expect(new Set([original, ...seen]).size).toBe(3);
  await expect(dialog(page)).not.toContainText("No preview");
  await input(page).press("Escape");
  await expect.poll(() => mode(page)).toBe("dark");
  await expect.poll(() => surface(page)).toBe(original);
  await expect.poll(async () => (await preferences(page)).theme).toBe("dark");
  await page.reload();
  await expect.poll(() => mode(page)).toBe("dark");
  await expect.poll(() => surface(page)).toBe(original);
  expect((await preferences(page)).lightTheme).toBe("switchyard");
});

test("choosing a light theme in dark mode switches to light mode and keeps both themes after a restart", async ({ openApp }) => {
  const page = await openApp(undefined, { colorScheme: "dark" });
  await page.getByTestId("theme-dark").click();
  await page.getByTestId("color-themes").click();
  await dialog(page).getByRole("button", { name: "Light" }).click();
  await input(page).fill("Solarized Light");
  await expect.poll(() => surface(page)).toBe("#fdf6e3");
  await input(page).press("Enter");
  await expect(dialog(page)).toBeHidden();
  await expect.poll(() => mode(page)).toBe("light");
  await expect.poll(() => surface(page)).toBe("#fdf6e3");
  await expect.poll(async () => { const saved = await preferences(page); return `${saved.theme}/${saved.lightTheme}`; }).toBe("light/solarized-light");
  await page.reload();
  await expect.poll(() => mode(page)).toBe("light");
  await expect.poll(() => surface(page)).toBe("#fdf6e3");
});

test("a live theme change keeps the same unfolded rows and scroll while recoloring the code", async ({ signedIn: page }) => {
  await page.getByTestId("theme-dark").click();
  const viewport = await diff(page, "live-theme");
  const token = page.getByTestId("diff-line").filter({ hasText: "number60 " }).first().locator(".token").first();
  await expect(token).toHaveAttribute("style", /--token-dark: #/);
  const before = await token.evaluate((el) => getComputedStyle(el).color);
  const line = await token.elementHandle();
  await command(page, "choose dark color");
  await input(page).fill("One Dark Pro");
  await expect.poll(() => token.evaluate((el) => getComputedStyle(el).color)).not.toBe(before);
  await input(page).press("Enter");
  await expect(dialog(page)).toBeHidden();
  await expect.poll(async () => (await (await page.request.get("/api/preferences")).json()).darkTheme).toBe("one-dark-pro");
  expect(await line!.evaluate((el) => el.isConnected)).toBe(true);
  await expect(viewport).toHaveJSProperty("scrollTop", 1100);
  await expect(page.getByTestId("diff-fold")).toHaveCount(0);
});

async function clipboard(page: Page) {
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
      writeText: async (value: string) => { document.body.dataset["copied"] = value; },
    } });
  });
  return (value: string) => expect(page.locator("body")).toHaveAttribute("data-copied", value);
}

test("menu on another commit copies that commit, keyboard addresses the selection, and compare requires two commits", async ({ signedIn: page }) => {
  const copied = await clipboard(page);
  const { first, second } = await history(page, "graph-menu");
  const rows = graph(page).locator("app-graph-row");
  await right(rows.last());
  await expect(menu(page)).toBeVisible();
  await expect(item(page, "Compare with selected commit")).toHaveCount(0);
  await expect(rows.last()).toHaveClass(/menu-target/);
  await right(rows.first());
  await expect(rows.first()).toHaveClass(/menu-target/);
  await expect(page.locator(".menu-target")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.locator(".menu-target")).toHaveCount(0);
  await rows.first().click();
  await graph(page).focus();
  await page.keyboard.press("Shift+F10");
  await expect(item(page, "Copy commit hash")).toBeFocused();
  await expect(item(page, "Compare with selected commit")).toHaveCount(0);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await copied(second.slice(0, 7));
  await expect(graph(page)).toBeFocused();
  await right(rows.last());
  await expect(rows.last()).toHaveClass(/menu-target/);
  await item(page, "Copy commit hash").click();
  await copied(first);
  await expect(selected(page)).toContainText("Improve search");
  await right(rows.last());
  await item(page, "Compare with selected commit").click();
  await expect(page.getByTestId("comparison-panel")).toBeVisible();
});

test("keyboard menus reveal the current item after scrolling and scrolling away dismisses a file menu", async ({ signedIn: page }) => {
  const copied = await clipboard(page);
  const repo = createLongHistory(sandbox, "menu-scroll", 120);
  for (let i = 0; i < 150; i++) repo.write(`file-${String(i).padStart(3, "0")}.txt`, "text\n");
  const hash = repo.commit("Many files");
  git(repo.path, ["update-ref", "--stdin"], {}, Array.from({ length: 60 }, (_, i) => `create refs/tags/tag-${i} ${hash}\n`).join(""));
  await open(page, repo.path);
  const bottom = (list: Locator) => list.evaluate((el) => { el.scrollTop = el.scrollHeight; });
  const commit = graph(page).getByText("Many files", { exact: true });
  await commit.click();
  await graph(page).focus();
  await bottom(graph(page));
  await expect(commit).toHaveCount(0);
  await page.keyboard.press("ContextMenu");
  await expect(item(page, "Copy commit hash")).toBeFocused();
  await expect(selected(page)).toBeInViewport();
  await expect(selected(page)).toHaveClass(/menu-target/);
  await page.keyboard.press("Enter");
  await copied(hash);
  await expect(graph(page)).toBeFocused();

  const files = page.getByTestId("file-list");
  const file = files.getByText("file-001.txt", { exact: true });
  await right(file);
  await expect(menu(page)).toBeVisible();
  await bottom(files);
  await expect(file).toHaveCount(0);
  await expect(menu(page)).toBeHidden();
  await files.focus();
  await page.keyboard.press("Shift+F10");
  await expect(item(page, "Open changes")).toBeFocused();
  await expect(files.locator(".menu-target")).toHaveCount(1);
  await expect(files.locator(".menu-target")).toContainText("file-000.txt");
  await expect(files.locator(".menu-target")).toBeInViewport();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await copied("file-000.txt");
  await expect(files).toBeFocused();
  await expect(files.locator(".menu-target")).toHaveCount(0);

  const tree = page.getByTestId("sidebar-tree");
  const branch = tree.locator('[data-kind="local"][data-name="main"]');
  await branch.click();
  await tree.focus();
  await bottom(tree);
  await expect(branch).not.toBeInViewport();
  await page.keyboard.press("Shift+F10");
  await expect(item(page, "Show in graph")).toBeFocused();
  await expect(branch).toBeInViewport();
  await expect(branch).toHaveClass(/menu-target/);
  await page.keyboard.press("Escape");
  await expect(tree).toBeFocused();
  await expect(selected(page)).toContainText("Many files");
});

test("file menus address the current file by keyboard or mouse and report a refused copy", async ({ signedIn: page }) => {
  const copied = await clipboard(page);
  await history(page, "file-menu");
  await graph(page).locator("app-graph-row").first().click();
  const files = page.getByTestId("file-list");
  await files.focus();
  await page.keyboard.press("Shift+F10");
  await expect(item(page, "Open changes")).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("ControlOrMeta+f");
  await expect(item(page, "Open changes")).toBeFocused();
  await expect(page.getByTestId("search-input")).toHaveCount(0);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await copied("src/search.ts");
  await expect(files).toBeFocused();
  await right(page.getByTestId("file-entry"));
  await item(page, "Copy file name").click();
  await copied("search.ts");
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("denied")) } }));
  await right(page.getByTestId("file-entry"));
  await item(page, "Copy file path").click();
  await expect(page.getByText("Nothing was copied.", { exact: false })).toBeVisible();
  await right(page.getByTestId("file-entry"));
  await item(page, "Open changes").click();
  await expect(page.getByTestId("diff-path")).toHaveText("src/search.ts");
});

test("menus on sidebar items, stashes, tabs and worktrees use their own names and paths", async ({ signedIn: page }) => {
  const copied = await clipboard(page);
  const repo = createSidebarRepository(sandbox, "menu-demo");
  await open(page, repo.path);
  const row = (kind: string, name: string) => page.locator(`[data-testid="sidebar-row"][data-kind="${kind}"][data-name="${name}"]`);
  for (const [kind, name] of [["local", "feature/login"], ["remote-branch", "origin/main"], ["tag", "v1.0"], ["stash", "stash@{0}"]]) {
    await right(row(kind, name));
    await item(page, "Copy name").click();
    await copied(name);
  }
  await row("local", "feature/login").click();
  await page.getByTestId("sidebar-tree").focus();
  await page.keyboard.press("ContextMenu");
  await expect(item(page, "Show in graph")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("sidebar-tree")).toBeFocused();
  await right(row("tag", "v0.1"));
  await item(page, "Show in graph").click();
  await expect(selected(page)).toContainText("Start the project");
  await right(row("remote-branch", "origin/main"));
  await item(page, "Compare with selected commit").click();
  await expect(page.getByTestId("comparison-panel")).toBeVisible();
  await right(graph(page).locator("app-graph-row.stash").first());
  await item(page, "Copy commit hash").click();
  await copied(repo.git("rev-parse", "stash@{0}").trim());
  await right(page.getByTestId("tab"));
  await item(page, "Copy full path").click();
  await copied(repo.path);
  const trees = page.locator('[data-testid="sidebar-row"][data-kind="worktree"]');
  await trees.filter({ hasText: "menu-demo-spike" }).click({ button: "right", force: true });
  await expect(item(page, "Open worktree")).toHaveCount(0);
  await item(page, "Copy full path").click();
  await copied(join(sandbox.root, "menu-demo-spike"));
  await right(trees.filter({ hasText: "menu-demo-review" }));
  await item(page, "Open worktree").click();
  // The second worktree of a repository forms a group with the first one, which names it without the project name.
  await expect(page.getByTestId("tab-group")).toHaveAccessibleName("menu-demo");
  await expect(page.getByRole("tab", { selected: true })).toContainText("review");
});

test("the native menu remains for editing and for a selection under the pointer only", async ({ signedIn: page }) => {
  await history(page, "native-menu");
  const prevented = (target: Locator) => target.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: rect.left + 2, clientY: rect.top + 2 });
    return !element.dispatchEvent(event);
  });
  await page.keyboard.press("ControlOrMeta+f");
  expect(await prevented(page.getByTestId("search-input"))).toBe(false);
  await graph(page).locator("app-graph-row").first().click();
  await page.getByTestId("file-entry").click();
  const text = page.getByTestId("diff-line").first().locator(".token").first();
  await text.evaluate((element) => document.getSelection()!.selectAllChildren(element));
  expect(await prevented(text)).toBe(false);
  expect(await prevented(page.getByTestId("app-name"))).toBe(true);
  await expect(menu(page)).toBeHidden();
});

test("a Mac Ctrl+click opens a menu without selecting the clicked row", async ({ openApp }) => {
  const page = await openApp(async (page) => {
    await page.addInitScript(() => Object.defineProperty(navigator, "platform", { value: "MacIntel" }));
  });
  await history(page, "mac-menu");
  const rows = graph(page).locator("app-graph-row");
  await rows.first().click();
  await rows.last().click({ modifiers: ["Control"] });
  await expect(menu(page)).toBeVisible();
  await expect(selected(page)).toContainText("Improve search");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Meta+p");
  await expect(input(page)).toBeFocused();
  await expect(dialog(page).locator('app-keys[aria-label="Command+W"]').first()).toBeVisible();
});

test("review pictures of the overlays at normal and minimum sizes", async ({ signedIn: page }) => {
  const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
  test.skip(!folder, "Review pictures only");
  await history(page, "switchyard-demo");
  await graph(page).locator("app-graph-row").first().click();
  await expect(page.getByTestId("file-entry")).toBeVisible();
  for (const [size, width, height] of [["normal", 1440, 900], ["minimum", 800, 500]] as const) {
    await page.setViewportSize({ width, height });
    await page.getByTestId(width === 800 ? "theme-light" : "theme-dark").click();
    const shot = (view: string) => page.screenshot({
      path: join(folder!, `dev-007-${size}-${view}.png`),
      mask: [page.locator("dialog .path")], maskColor: "#8995a2",
    });
    await press(page);
    await expect(input(page)).toBeFocused();
    await shot("commands");
    await input(page).press("Escape");
    await page.getByTestId("color-themes").click();
    await expect(input(page)).toBeFocused();
    await shot("themes");
    await input(page).press("Escape");
    await right(graph(page).locator("app-graph-row").last());
    await expect(item(page, "Copy commit hash")).toBeFocused();
    await shot("menu");
    await page.keyboard.press("Escape");
    await page.keyboard.press("ControlOrMeta+w");
    await expect(page.getByTestId("confirm-close")).toBeFocused();
    await shot("question");
    await page.keyboard.press("Escape");
  }
});

test("review pictures of the question with the raccoon and of a light preview in dark mode", async ({ openApp }) => {
  const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
  test.skip(!folder, "Review pictures only");
  const page = await openApp(undefined, { colorScheme: "dark", viewport: { width: 1200, height: 700 } });
  await history(page, "switchyard-demo-review");
  await graph(page).locator("app-graph-row").first().click();
  const shot = (name: string) => page.screenshot({ path: join(folder!, `dev-010-${name}.png`), mask: [page.locator("dialog .path")], maskColor: "#8995a2" });
  const ask = async () => {
    await page.keyboard.press("ControlOrMeta+w");
    await expect(dialog(page).getByTestId("mascot")).toBeVisible();
    await expect(page.getByTestId("steam")).toHaveCount(0);
  };
  await page.getByTestId("theme-dark").click();
  await ask();
  await shot("question-dark");
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();
  await page.getByTestId("theme-light").click();
  await ask();
  await shot("question-light");
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();
  await page.getByTestId("theme-dark").click();
  await expect(page.getByTestId("steam")).toHaveCount(0);
  await page.getByTestId("color-themes").click();
  await dialog(page).getByRole("button", { name: "Light" }).click();
  await input(page).fill("Solarized Light");
  await expect.poll(() => surface(page)).toBe("#fdf6e3");
  await shot("dark-mode-previewing-light");
  await input(page).press("Escape");
});

test("a button of a dialog keeps no room for a hint that it does not show", async ({ signedIn: page }) => {
  await history(page, "button-width");
  await page.keyboard.press("ControlOrMeta+w");
  const confirm = page.getByTestId("confirm-close");
  await expect(confirm).toBeFocused();
  const cancel = dialog(page).getByRole("button", { name: "Cancel" });
  await expect(confirm.locator("app-keys.enter")).toBeVisible();
  // The space before the name of a button and after the last thing that it shows.
  const spaces = (button: Locator) => button.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(element.firstChild!);
    const shown = Array.from(element.querySelectorAll("app-keys"), (keys) => keys.getBoundingClientRect().right);
    return { before: range.getBoundingClientRect().left - box.left, after: box.right - Math.max(range.getBoundingClientRect().right, ...shown) };
  });
  for (const button of [cancel, confirm]) {
    const { before, after } = await spaces(button);
    expect(Math.abs(after - before)).toBeLessThan(1);
  }
});

// Takes the press where no control is: the text, or an empty part of the dialog.
const pressText = (target: Locator) => target.click({ position: { x: 5, y: 5 } });

test("text of a question stays selected after the release, while Enter stays with its button", async ({ signedIn: page }) => {
  await history(page, "select-in-question");
  await page.keyboard.press("ControlOrMeta+w");
  const confirm = page.getByTestId("confirm-close");
  await expect(confirm).toBeFocused();
  const box = (await dialog(page).getByRole("heading").boundingBox())!;
  const middle = box.y + box.height / 2;
  const selection = () => page.evaluate(() => document.getSelection()!.toString());

  // A drag in each direction.
  for (const [from, to] of [[box.x + 1, box.x + box.width - 1], [box.x + box.width - 1, box.x + 1]] as const) {
    await page.mouse.move(from, middle);
    await page.mouse.down();
    await page.mouse.move(to, middle, { steps: 4 });
    await page.mouse.up();
    await expect(confirm).toBeFocused();
    expect(await selection()).toContain("Close");
    await page.mouse.click(box.x + box.width - 1, box.y + box.height + 2);
    await expect.poll(selection).toBe("");
    await expect(confirm).toBeFocused();
  }

  await page.mouse.dblclick(box.x + 10, middle);
  await expect(confirm).toBeFocused();
  expect((await selection()).trim()).toBe("Close");
  await expect(confirm.locator("app-keys.enter")).toBeVisible();

  // A plain click ends the selection, also one on the selected text.
  await page.mouse.click(box.x + 10, middle);
  await expect.poll(selection).toBe("");
  await expect(confirm).toBeFocused();
});

/** What the user sees of a dialog: every button's width and hints, and every ring. Read after the page has drawn. */
const look = async (page: Page) => {
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done))));
  return {
    buttons: await page.locator("dialog button").evaluateAll((found) => found.map((button) => `${button.textContent!.trim()} ${button.getBoundingClientRect().width} ${Array.from(button.querySelectorAll("app-dialog-keys:not([hidden]) app-keys"), (keys) => keys.getAttribute("aria-label")).join("+")}`)),
    rings: await ringsOf(page.locator("dialog")),
  };
};

interface Press {
  name: string;
  /** Where the mouse goes down. Without it, an empty part: the padding at the corner of the dialog. */
  target?: () => Locator;
  /** Brings the focus from where the dialog opens to where this press is about. */
  before?: () => Promise<void>;
  /** A place that the drag passes over on its way to the release. */
  over?: () => Locator;
  /** The release, or the press, is beside the dialog. */
  beside?: "release" | "press";
  /** The field that must keep the focus through all of it. */
  keeps?: () => Locator;
  /** What Enter does after it, when not what it does in this dialog. */
  enter?: () => Promise<void>;
}

interface PressedDialog {
  name: string;
  /** Opens the dialog, with the focus on the control that Enter is to stay with. */
  open: () => Promise<void>;
  /** The places to press. Without a target it is an empty part: the padding at the corner of the dialog. */
  targets: Press[];
  /** Presses Enter and looks that it did what its hint said; then leaves no dialog open. */
  enter: () => Promise<void>;
}

test("no press, hold, release or click of the mouse moves Enter in a dialog", async ({ signedIn: page }) => {
  test.slow();
  const repo = createProject(sandbox, "mouse-rule");
  addWorktree(sandbox, repo, "work");
  repo.write("../mouse-rule-work/new.txt", "new\n");
  // A finished worktree whose branch cannot be deleted: its cleanup has a disabled checkbox.
  repo.withRemote("mouse-rule-origin.git", "main");
  addSquashMerged(sandbox, repo, "squash");
  await openTabs(page, repo.path, inside(sandbox, join(sandbox.root, "mouse-rule-work")));
  await page.getByTestId("tab").first().getByRole("tab").click();
  const window = page.locator("dialog");
  const button = (name: string | RegExp) => () => window.getByRole("button", { name });
  const heading = { name: "text", target: () => window.getByRole("heading") };
  const empty = { name: "an empty part" };
  let branches = 0;
  let tags = 0;
  let typed = "";
  const prompt = (name: string, value: () => string, targets: PressedDialog["targets"]): PressedDialog => ({
    name,
    open: async () => {
      await command(page, "Create branch");
      typed = value();
      await page.getByTestId("prompt-name").fill(typed);
      if (typed) await expect(page.getByTestId("prompt-confirm")).toBeEnabled();
    },
    targets,
    enter: async () => {
      if (typed) {
        await expect(window).toBeHidden();
        await expect(sidebarRow(page, "local", typed)).toBeVisible();
      } else {
        await expect(window).toBeVisible();
        await page.keyboard.press("Escape");
      }
    },
  });
  const dialogs: PressedDialog[] = [
    {
      name: "question",
      open: async () => {
        await page.keyboard.press("ControlOrMeta+w");
        await expect(page.getByTestId("confirm-close")).toBeFocused();
        await page.keyboard.press("Shift+Tab");
        await expect(button("Cancel")()).toBeFocused();
      },
      targets: [{ name: "Cancel", target: button("Cancel") }, { name: "the confirmation", target: () => page.getByTestId("confirm-close") }, heading, empty],
      enter: async () => {
        await expect(window).toBeHidden();
        await expect(page.getByTestId("tab")).toHaveCount(2);
      },
    },
    prompt("prompt with a field", () => `topic-${++branches}`, [{ name: "Cancel", target: button("Cancel") }, { name: "the confirmation", target: () => page.getByTestId("prompt-confirm") }, heading, empty, { name: "a drag past the edge", target: heading.target, beside: "release" }, { name: "a drag into the dialog", target: heading.target, beside: "press" }]),
    prompt("prompt with an empty field", () => "", [{ name: "the disabled button", target: () => page.getByTestId("prompt-confirm"), keeps: () => page.getByTestId("prompt-name") }]),
    {
      name: "tag prompt",
      open: async () => {
        await command(page, "Create tag at the checked-out commit");
        await page.getByTestId("prompt-name").fill(`v-${++tags}`);
        await expect(page.getByTestId("prompt-confirm")).toBeEnabled();
      },
      targets: [{ name: "a drag from the text across a field", target: () => window.locator("p.line"), over: () => page.getByTestId("prompt-message") }],
      enter: async () => await expect(window).toBeHidden(),
    },
    {
      name: "worktree window",
      open: async () => {
        await worktreeRow(page, "mouse-rule-work").click({ button: "right" });
        await menuItem(page, "Remove worktree").click();
        await expect(page.getByTestId("removal-confirm")).toBeVisible();
        await expect(page.getByTestId("removal-cancel")).toBeFocused();
      },
      targets: [
        { name: "Cancel", target: () => page.getByTestId("removal-cancel") },
        { name: "the confirmation", target: () => page.getByTestId("removal-confirm") },
        heading,
        empty,
        { name: "a scrolling part", target: () => window.locator(".scroll") },
      ],
      enter: async () => await expect(window).toBeHidden(),
    },
    {
      name: "cleanup window",
      open: async () => {
        await command(page, "Clean up worktrees");
        await expect(page.getByTestId("cleanup-branches")).toBeDisabled();
        await expect(page.getByTestId("cleanup-cancel")).toBeFocused();
      },
      targets: [
        { name: "a disabled checkbox", target: () => page.getByTestId("cleanup-branches"), keeps: () => page.getByTestId("cleanup-cancel") },
        { name: "the label of a disabled checkbox", target: () => window.getByText("Also delete their merged branches") },
      ],
      enter: async () => await expect(window).toBeHidden(),
    },
    {
      name: "draft settings",
      open: async () => {
        await command(page, "Choose the AI client for commit message drafts");
        await expect(page.getByTestId("draft-settings-save")).toBeEnabled();
        await page.getByTestId("draft-settings-cancel").focus();
      },
      targets: [{ name: "Cancel", target: () => page.getByTestId("draft-settings-cancel") }, { name: "Save", target: () => page.getByTestId("draft-settings-save") }, heading, empty],
      enter: async () => await expect(window).toBeHidden(),
    },
  ];

  for (const dialog of dialogs) {
    for (const press of dialog.targets) {
      await test.step(`${dialog.name}: ${press.name}`, async () => {
        const { name, target } = press;
        await dialog.open();
        await press.before?.();
        const before = await look(page);
        expect(before.buttons.join()).toContain("Esc");
        const unchanged = async () => {
          expect(await look(page)).toEqual(before);
          if (press.keeps) await expect(press.keeps()).toBeFocused();
        };
        const box = (await (target ? target() : window).boundingBox())!;
        const [x, y] = target ? [box.x + 5, box.y + Math.min(box.height / 2, 17)] : [box.x + 4, box.y + 4];
        await page.mouse.move(...(press.beside === "press" ? [5, 5] as const : [x, y] as const));
        await page.mouse.down();
        await unchanged();
        // Away from the target, and still in the dialog: on its title, which a drag from the text selects.
        const title = (await window.getByRole("heading").boundingBox())!;
        if (press.over) {
          const over = (await press.over().boundingBox())!;
          await page.mouse.move(over.x + over.width / 2, over.y + over.height / 2);
          await unchanged();
        }
        await page.mouse.move(...(press.beside === "release" ? [5, 5] as const : [title.x + title.width / 2, title.y + title.height / 2] as const), { steps: 3 });
        await unchanged();
        await page.mouse.up();
        await expect(window).toBeVisible();
        await unchanged();
        // A whole click and a double click, where they do not carry a button out.
        if (!press.beside && !name.startsWith("Cancel") && !name.startsWith("Save") && name !== "the confirmation") {
          await page.mouse.click(x, y);
          await unchanged();
          if (press.keeps) {
            await page.mouse.dblclick(x, y);
            await unchanged();
            expect(await page.evaluate(() => document.getSelection()!.toString())).toBe("");
          }
        }
        await page.keyboard.press("Enter");
        await (press.enter ?? dialog.enter)();
      });
    }
  }
});

test("Enter while the mouse is down does not run a removal that refuses Enter", async ({ signedIn: page }) => {
  const repo = createProject(sandbox, "refuse-held");
  const path = addWorktree(sandbox, repo, "work");
  repo.write("../refuse-held-work/new.txt", "new\n");
  await openTabs(page, repo.path, path);
  await worktreeRow(page, "refuse-held-work").click({ button: "right" });
  await menuItem(page, "Remove worktree").click();
  const confirm = page.getByTestId("removal-confirm");
  await expect(confirm).toHaveText("Remove and lose this work");
  await page.keyboard.press("Tab");
  while (!(await confirm.evaluate((element) => element === document.activeElement))) await page.keyboard.press("Tab");
  const box = (await dialog(page).getByRole("heading").boundingBox())!;
  await page.mouse.move(box.x + 5, box.y + box.height / 2);
  await page.mouse.down();

  await page.keyboard.press("Enter");

  await expect(confirm).toBeFocused();
  await expect(confirm).toBeVisible();
  await page.mouse.up();
  expect(existsSync(path)).toBe(true);
});

for (const keys of ["Shift+Enter", "Control+Enter"]) {
  for (const view of ["removal", "cleanup"] as const) {
    test(`${keys} does not run a ${view} that loses work`, async ({ signedIn: page }) => {
      const repo = createProject(sandbox, `${view}-${keys.split("+")[0]!.toLowerCase()}`);
      const path = addWorktree(sandbox, repo, "work", { merged: true });
      repo.write(`../${view}-${keys.split("+")[0]!.toLowerCase()}-work/new.txt`, "new\n");
      const name = `${view}-${keys.split("+")[0]!.toLowerCase()}-work`;
      await openTabs(page, repo.path);
      if (view === "removal") {
        await worktreeRow(page, name).click({ button: "right" });
        await menuItem(page, "Remove worktree").click();
      } else {
        await command(page, "Clean up worktrees");
        await page.locator(`dialog [data-name="${name}"]`).getByRole("checkbox").check();
      }
      const confirm = page.getByTestId(`${view}-confirm`);
      await expect(confirm).toContainText("lose");
      await page.keyboard.press("Tab");
      while (!(await confirm.evaluate((element) => element === document.activeElement))) await page.keyboard.press("Tab");

      await page.keyboard.press(keys);
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done))));

      expect(await confirm.count()).toBe(1);
      await expect(confirm).toBeFocused();
      expect(existsSync(path)).toBe(true);
    });
  }
}

test("a click or a selection in a prompt keeps the caret of its field, and the text can still be selected", async ({ signedIn: page }) => {
  await history(page, "click-in-prompt");
  await command(page, "Create branch");
  const name = page.getByTestId("prompt-name");
  const heading = dialog(page).getByRole("heading");
  await name.fill("topic");
  await name.evaluate((el: HTMLInputElement) => el.setSelectionRange(2, 2));

  await pressText(heading);
  await expect(name).toBeFocused();
  await page.keyboard.type("-");
  await expect(name).toHaveValue("to-pic");

  // A drag over the text selects it, and it stays selected so that it can be copied.
  const box = (await heading.boundingBox())!;
  await page.mouse.move(box.x + 1, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 1, box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
  const selection = () => page.evaluate(() => document.getSelection()!.toString());
  expect(await selection()).toContain("branch");
  // The next click, also one on the selected text, gives the field its focus back.
  await heading.click();
  await expect(name).toBeFocused();
  await page.keyboard.type("-");
  await expect(name).toHaveValue("to--pic");

  // Tab goes on from the field too, while text is selected.
  const focused = () => page.evaluate(() => `${document.activeElement!.getAttribute("data-testid")} ${document.activeElement!.getAttribute("aria-label")}`);
  await page.keyboard.press("Tab");
  const next = await focused();
  await page.keyboard.press("Shift+Tab");
  await expect(name).toBeFocused();
  await page.mouse.move(box.x + 1, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 1, box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
  expect(await selection()).toContain("branch");
  await page.keyboard.press("Tab");
  expect(await focused()).toBe(next);
  await page.keyboard.press("Shift+Tab");
  await expect(name).toBeFocused();

  // Enter submits while the text is still selected, and the hint says so.
  await page.mouse.move(box.x + 1, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 1, box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
  expect(await selection()).toContain("branch");
  await expect(page.getByTestId("prompt-confirm").locator("app-keys.enter")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(dialog(page)).toHaveCount(0);
  await expect(sidebarRow(page, "local", "to--pic")).toBeVisible();
});

test("Enter works while the mouse is still down on the text of a question", async ({ signedIn: page }) => {
  await history(page, "enter-while-down");
  await page.keyboard.press("ControlOrMeta+w");
  await expect(page.getByTestId("confirm-close")).toBeFocused();
  const box = (await dialog(page).getByRole("heading").boundingBox())!;
  await page.mouse.move(box.x + 5, box.y + box.height / 2);
  await page.mouse.down();

  await page.keyboard.press("Enter");

  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByTestId("tab")).toHaveCount(0);
  await page.mouse.up();
});
