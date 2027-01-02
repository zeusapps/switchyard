import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { test, expect, executable, shortcutModifier, start, stop, type Running } from "./app";
import { Sandbox, createDemoRepository, git, removeFolder } from "./repository";

const sandbox = new Sandbox();
test.afterAll(async () => {
  await sandbox.dispose();
});

const tabs = (page: Page) => page.getByTestId("tab");
const subjects = (page: Page) => page.getByTestId("graph").locator(".subject");

/** A repository with one commit whose subject is `subject`. */
function simple(name: string, subject = `Commit in ${name}`, parent?: string) {
  const repo = sandbox.create(parent ? join(parent, name) : name);
  repo.commit(subject);
  return repo;
}

/**
 * Answers the folder dialog with the folder in `dialog.folder`, or with a cancel when it is null, by opening it the way the dialog does.
 * The real dialog needs a window, which tests do not start.
 */
async function answerDialog(page: Page, folder: string | null = null) {
  const dialog = { folder };
  await page.route("**/api/repositories/dialog", async (route) => {
    if (dialog.folder === null) return route.fulfill({ json: { outcome: "cancelled", id: null, refusal: null, message: null } });
    try {
      const response = await page.context().request.post("/api/repositories", { data: { path: dialog.folder } });
      return await route.fulfill({ response });
    } catch {
      // The test ended while the request was in flight.
    }
  });
  return dialog;
}

async function order(page: Page): Promise<string[]> {
  const list = (await (await page.request.get("/api/repositories")).json()) as { tabs: { name: string }[] };
  return list.tabs.map((tab) => tab.name);
}

test.describe("opening a repository", () => {
  test("the empty main view, the tab bar and the shortcut open the folder dialog", async ({ signedIn: page }) => {
    const repo = simple("opened-by-dialog");
    const dialog = await answerDialog(page, repo.path);

    await expect(page.getByTestId("no-repository")).toBeVisible();
    await page.getByTestId("open-repository").click();
    await expect(tabs(page)).toHaveCount(1);
    await expect(tabs(page).first()).toHaveAttribute("title", repo.path);
    await expect(subjects(page).first()).toHaveText("Commit in opened-by-dialog");

    await page.getByTestId("open-tab").click();
    await expect(tabs(page)).toHaveCount(1); // the same folder: its tab is only activated

    const other = simple("opened-by-shortcut");
    dialog.folder = other.path;
    await page.keyboard.press("ControlOrMeta+o");
    await expect(tabs(page)).toHaveCount(2);
    await expect(page.getByRole("tab", { selected: true })).toContainText("opened-by-shortcut");
    await expect(subjects(page).first()).toHaveText("Commit in opened-by-shortcut");
  });

  test("the shortcut asks for the folder dialog wherever the focus is, and on a keyboard without Latin letters", async ({ signedIn: page }) => {
    const repo = simple("shortcut-focus");
    await page.request.post("/api/repositories", { data: { path: repo.path } });
    await expect(tabs(page)).toHaveCount(1);
    await expect(subjects(page).first()).toHaveText("Commit in shortcut-focus");

    let requests = 0;
    await page.route("**/api/repositories/dialog", (route) => {
      requests++;
      return route.fulfill({ json: { outcome: "cancelled", id: null, refusal: null, message: null } });
    });
    const places = [page.getByTestId("graph"), page.getByTestId("sidebar-filter"), page.locator("body")];
    await page.getByTestId("graph").focus();
    await page.keyboard.press("ControlOrMeta+f");
    await expect(page.getByTestId("search-input")).toBeFocused();
    places.push(page.getByTestId("search-input"));

    for (const place of places) {
      await place.focus();
      const before = requests;
      await page.keyboard.press("ControlOrMeta+o");
      await expect.poll(() => requests).toBe(before + 1);
    }

    // A Cyrillic layout reports another character for the same physical key.
    const before = requests;
    await page.getByTestId("sidebar-filter").dispatchEvent("keydown", { key: "\u0449", code: "KeyO", ...shortcutModifier, bubbles: true, cancelable: true });
    await expect.poll(() => requests).toBe(before + 1);
  });

  test("Ctrl+F opens the search on a Cyrillic layout, and Ctrl+Z on an AZERTY layout does not close the tab", async ({ signedIn: page }) => {
    const repo = simple("shortcut-layouts");
    await page.request.post("/api/repositories", { data: { path: repo.path } });
    await expect(tabs(page)).toHaveCount(1);
    await expect(subjects(page).first()).toHaveText("Commit in shortcut-layouts");

    await page.getByTestId("graph").focus();
    await page.getByTestId("graph").dispatchEvent("keydown", { key: "\u0430", code: "KeyF", ...shortcutModifier, bubbles: true, cancelable: true });
    await expect(page.getByTestId("search-input")).toBeFocused();

    // On AZERTY the key labelled Z has the code KeyW.
    await page.getByTestId("search-input").dispatchEvent("keydown", { key: "z", code: "KeyW", ...shortcutModifier, bubbles: true, cancelable: true });
    await expect(tabs(page)).toHaveCount(1);
    await page.getByTestId("search-input").dispatchEvent("keydown", { key: "w", code: "KeyZ", ...shortcutModifier, bubbles: true, cancelable: true });
    await page.getByTestId("confirm-close").click();
    await expect(tabs(page)).toHaveCount(0);
  });

  test("a run without a window says that the dialog is not available", async ({ signedIn: page }) => {
    await expect(page.getByTestId("no-repository")).toBeVisible(); // the interface is up and listens for the shortcut
    await page.keyboard.press("ControlOrMeta+o");

    await expect(page.getByTestId("open-message")).toContainText("The folder dialog is not available");
    await expect(tabs(page)).toHaveCount(0);
  });

  test("cancelling the dialog opens nothing and keeps the active tab", async ({ signedIn: page }) => {
    const repo = simple("stays-active");
    await page.request.post("/api/repositories", { data: { path: repo.path } });
    await expect(tabs(page)).toHaveCount(1);
    await answerDialog(page, null);

    await page.getByTestId("open-tab").click();

    await expect(tabs(page)).toHaveCount(1);
    await expect(page.getByRole("tab", { selected: true })).toContainText("stays-active");
    await expect(page.getByTestId("open-message")).toHaveCount(0);
  });

  test("a folder inside a working tree opens the top folder, and an open working tree is only activated", async ({ signedIn: page }) => {
    const first = simple("top-folder");
    const second = simple("other-folder");
    mkdirSync(join(first.path, "inner", "deeper"), { recursive: true });
    await page.request.post("/api/repositories", { data: { path: join(first.path, "inner", "deeper") } });
    await page.request.post("/api/repositories", { data: { path: second.path } });
    await expect(tabs(page)).toHaveCount(2);
    await expect(tabs(page).first()).toHaveAttribute("title", first.path);

    await answerDialog(page, first.path);
    await page.getByTestId("open-tab").click();

    await expect(tabs(page)).toHaveCount(2);
    await expect(page.getByRole("tab", { selected: true })).toContainText("top-folder");
  });

  test("a folder that is not a repository, a bare repository and a git folder are refused with their messages", async ({ signedIn: page }) => {
    const repo = simple("refused-neighbour");
    const plain = sandbox.folder("plain-folder");
    const bare = sandbox.folder("bare-one.git");
    git(bare, ["init", "--quiet", "--bare"]);

    const dialog = await answerDialog(page, plain);
    await page.getByTestId("open-repository").click();
    await expect(page.getByTestId("open-message")).toContainText("not a git repository");

    dialog.folder = bare;
    await page.getByTestId("open-repository").click();
    await expect(page.getByTestId("open-message")).toContainText("Bare repositories and git folders cannot be opened");
    // The next answer has the same text, so the old message is dismissed first: it cannot be taken for the new one, or come back after the dismissal.
    await page.getByTestId("open-message").getByRole("button", { name: "Dismiss" }).click();
    await expect(page.getByTestId("open-message")).toHaveCount(0);

    dialog.folder = join(repo.path, ".git");
    await page.getByTestId("open-repository").click();
    await expect(page.getByTestId("open-message")).toContainText("Bare repositories and git folders cannot be opened");
    await expect(tabs(page)).toHaveCount(0);

    await page.getByTestId("open-message").getByRole("button", { name: "Dismiss" }).click();
    await expect(page.getByTestId("open-message")).toHaveCount(0);
  });

  test("browsing a repository does not change any file in it", async ({ signedIn: page }) => {
    const repo = createDemoRepository(sandbox, "unchanged");
    const files = () => {
      const found: string[] = [];
      const walk = (folder: string) => {
        for (const entry of readdirSync(folder, { withFileTypes: true })) {
          const path = join(folder, entry.name);
          const info = statSync(path);
          found.push(`${path} ${entry.isDirectory() ? "dir" : info.size} ${info.mtimeMs}`);
          if (entry.isDirectory()) walk(path);
        }
      };
      walk(repo.path);
      return found.sort();
    };
    const before = files();

    await page.request.post("/api/repositories", { data: { path: repo.path } });
    await expect(subjects(page).first()).toBeVisible();
    await page.getByTestId("graph").locator("app-graph-row").nth(3).click();
    await expect(page.getByTestId("summary")).toBeVisible();
    await page.waitForTimeout(800); // the watcher and its checks have had time to run

    expect(files()).toEqual(before);
  });
});

test.describe("repository tabs", () => {
  test("switching by click and by Ctrl+Tab and Ctrl+Shift+Tab shows that repository", async ({ signedIn: page }) => {
    for (const name of ["switch-a", "switch-b", "switch-c"]) await page.request.post("/api/repositories", { data: { path: simple(name).path } });
    await expect(tabs(page)).toHaveCount(3);
    await expect(page.getByRole("tab", { selected: true })).toContainText("switch-c");
    await expect(subjects(page).first()).toHaveText("Commit in switch-c");

    await tabs(page).first().getByRole("tab").click();
    await expect(subjects(page).first()).toHaveText("Commit in switch-a");

    await page.keyboard.press("Control+Tab");
    await expect(page.getByRole("tab", { selected: true })).toContainText("switch-b");
    await expect(subjects(page).first()).toHaveText("Commit in switch-b");
    // The next tab is chosen from the active one, which changes when the backend's list comes back. A key pressed before that starts from the old tab.
    await page.keyboard.press("Control+Shift+Tab");
    await expect(page.getByRole("tab", { selected: true })).toContainText("switch-a");
    await page.keyboard.press("Control+Shift+Tab");
    await expect(page.getByRole("tab", { selected: true })).toContainText("switch-c");
    await expect(subjects(page).first()).toHaveText("Commit in switch-c");
  });

  test("closing the active tab activates its neighbour, and the last one leaves the empty view", async ({ signedIn: page }) => {
    for (const name of ["close-a", "close-b", "close-c"]) await page.request.post("/api/repositories", { data: { path: simple(name).path } });
    await expect(tabs(page)).toHaveCount(3);
    await expect(page.getByRole("tab", { selected: true })).toContainText("close-c"); // the last one opened is active, and a click before that would be overridden
    await tabs(page).nth(1).getByRole("tab").click();
    await expect(page.getByRole("tab", { selected: true })).toContainText("close-b");

    await page.getByRole("button", { name: "Close close-b" }).click();
    await page.getByTestId("confirm-close").click();
    await expect(tabs(page)).toHaveCount(2);
    await expect(page.getByRole("tab", { selected: true })).toContainText("close-c");

    await page.keyboard.press("ControlOrMeta+w");
    await page.getByTestId("confirm-close").click();
    await expect(tabs(page)).toHaveCount(1);
    await expect(page.getByRole("tab", { selected: true })).toContainText("close-a");
    await page.keyboard.press("ControlOrMeta+w");
    await page.getByTestId("confirm-close").click();

    await expect(tabs(page)).toHaveCount(0);
    await expect(page.getByTestId("no-repository")).toBeVisible();
  });

  test("two folders with the same name show their parent folders", async ({ signedIn: page }) => {
    const first = simple("same-name", "One", "parent-one");
    const second = simple("same-name", "Two", "parent-two");
    await page.request.post("/api/repositories", { data: { path: first.path } });
    await page.request.post("/api/repositories", { data: { path: second.path } });

    await expect(tabs(page).nth(0)).toContainText("parent-one");
    await expect(tabs(page).nth(1)).toContainText("parent-two");
    const unique = simple("unique-name");
    await page.request.post("/api/repositories", { data: { path: unique.path } });
    await expect(tabs(page).nth(2).locator(".parent")).toHaveCount(0);
  });

  test("tabs can be reordered by dragging and with the keyboard, and the backend keeps the order", async ({ signedIn: page }) => {
    for (const name of ["order-a", "order-b", "order-c"]) await page.request.post("/api/repositories", { data: { path: simple(name).path } });
    await expect(tabs(page)).toHaveCount(3);
    await expect(page.getByRole("tab", { selected: true })).toContainText("order-c");

    const from = (await tabs(page).nth(2).boundingBox())!;
    const to = (await tabs(page).nth(0).boundingBox())!;
    await page.mouse.move(from.x + 30, from.y + 15);
    await page.mouse.down();
    for (let step = 1; step <= 20; step++) await page.mouse.move(from.x + 30 - ((from.x - to.x + 10) * step) / 20, from.y + 15);
    await page.mouse.up();
    await expect.poll(() => order(page)).toEqual(["order-c", "order-a", "order-b"]);
    await expect(tabs(page).first()).toContainText("order-c");

    await page.keyboard.press("Control+Shift+PageDown");
    await expect.poll(() => order(page)).toEqual(["order-a", "order-c", "order-b"]);
    await expect(tabs(page).nth(1)).toContainText("order-c");
  });
});

test.describe("remembered tabs", () => {
  test("the tabs, their order and the active tab come back after a restart, and a folder that is gone says so", async ({ browser }) => {
    const repos = ["remember-a", "remember-b", "remember-c"].map((name) => simple(name));
    const dataDirectory = sandbox.folder("restart-data");

    const open = async (running: Running) => {
      const context = await browser.newContext({ baseURL: new URL(running.connectUrl).origin });
      const page = await context.newPage();
      await page.goto(running.connectUrl);
      return { context, page };
    };

    let running = await start(dataDirectory);
    let { context, page } = await open(running);
    for (const repo of repos) await page.request.post("/api/repositories", { data: { path: repo.path } });
    await expect(tabs(page)).toHaveCount(3);
    await expect(page.getByRole("tab", { selected: true })).toContainText("remember-c"); // the last one opened is active, and a click before that would be overridden
    await tabs(page).nth(1).getByRole("tab").click();
    await expect(page.getByRole("tab", { selected: true })).toContainText("remember-b");
    await context.close();
    await stop(running);

    // The last folder disappears while the app is closed.
    await removeFolder(repos[2].path);
    running = await start(dataDirectory);
    ({ context, page } = await open(running));

    await expect(tabs(page)).toHaveCount(3);
    await expect(tabs(page).nth(0)).toContainText("remember-a");
    await expect(tabs(page).nth(1)).toContainText("remember-b");
    await expect(tabs(page).nth(2)).toContainText("remember-c");
    await expect(page.getByRole("tab", { selected: true })).toContainText("remember-b");
    await expect(subjects(page).first()).toHaveText("Commit in remember-b");

    await tabs(page).nth(2).getByRole("tab").click();
    await expect(page.getByTestId("tab-missing")).toContainText("The folder no longer exists");
    await expect(tabs(page).nth(2)).toHaveAttribute("data-state", "missing");
    await tabs(page).nth(0).getByRole("tab").click();
    await expect(subjects(page).first()).toHaveText("Commit in remember-a");
    await tabs(page).nth(2).getByRole("tab").click();
    await page.getByTestId("close-tab").click();
    await expect(tabs(page)).toHaveCount(2);
    await context.close();
    await stop(running);
  });

  test("a repository that git refuses shows git's message in its tab", async ({ browser }) => {
    const repo = simple("refused-later");
    const dataDirectory = sandbox.folder("refused-data");
    let running = await start(dataDirectory);
    let context = await browser.newContext({ baseURL: new URL(running.connectUrl).origin });
    let page = await context.newPage();
    await page.goto(running.connectUrl);
    await page.request.post("/api/repositories", { data: { path: repo.path } });
    await expect(tabs(page)).toHaveCount(1);
    await context.close();
    await stop(running);

    await removeFolder(join(repo.path, ".git")); // the folder exists but is not a repository any more
    running = await start(dataDirectory);
    context = await browser.newContext({ baseURL: new URL(running.connectUrl).origin });
    page = await context.newPage();
    await page.goto(running.connectUrl);

    await expect(tabs(page)).toHaveCount(1);
    await expect(tabs(page).first()).toHaveAttribute("data-state", "error");
    await expect(page.getByTestId("tab-error-message")).toContainText("not a git repository");
    await expect(page.getByTestId("close-tab")).toBeVisible();
    await context.close();
    await stop(running);
  });
});

test.describe("a folder from a second launch", () => {
  function secondLaunch(backend: Running, folder: string): number | null {
    const result = spawnSync(executable, ["--no-window", "--data-dir", backend.dataDirectory, folder], { timeout: 30_000, windowsHide: true });
    return result.status;
  }

  test("opens as the active tab", async ({ signedIn: page, backend }) => {
    const repo = simple("second-launch");

    expect(secondLaunch(backend, repo.path)).toBe(0);

    await expect(tabs(page)).toHaveCount(1);
    await expect(page.getByRole("tab", { selected: true })).toContainText("second-launch");
  });

  test("a folder that cannot be opened is explained in the window", async ({ signedIn: page, backend }) => {
    const plain = sandbox.folder("second-launch-plain");

    expect(secondLaunch(backend, plain)).toBe(0);

    await expect(page.getByTestId("open-message")).toContainText("not a git repository");
    await expect(page.getByTestId("open-message")).toContainText("second-launch-plain");
  });
});

test.describe("the open button in the tab bar", () => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 800, height: 500 },
  ]) {
    for (const theme of ["light", "dark"] as const) {
      test(`shares the centre line of the tab labels at ${viewport.width} wide in the ${theme} theme`, async ({ openApp }) => {
        const page = await openApp(undefined, { viewport, colorScheme: theme });
        const repo = simple(`aligned-${theme}-${viewport.width}`);
        await page.request.post("/api/repositories", { data: { path: repo.path } });
        await expect(tabs(page)).toHaveCount(1);
        await page.getByTestId(`theme-${theme}`).click();
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

        const centre = async (selector: ReturnType<Page["locator"]>) => {
          const box = (await selector.boundingBox())!;
          return box.y + box.height / 2;
        };
        const button = page.getByTestId("open-tab");
        await expect(async () => {
          const bar = (await page.locator("header").boundingBox())!;
          expect(Math.abs((await centre(button)) - (await centre(tabs(page).first().locator(".label"))))).toBeLessThanOrEqual(1);
          const box = (await button.boundingBox())!;
          expect(box.y).toBeGreaterThanOrEqual(bar.y);
          expect(box.y + box.height).toBeLessThanOrEqual(bar.y + bar.height);
        }).toPass();

        const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
        if (folder && viewport.width === 1440) {
          await page.mouse.move(700, 600);
          await page.screenshot({ path: `${folder}/dev-d14-tabbar-${theme}.png`, clip: { x: 0, y: 0, width: 1440, height: 80 } });
        }
      });
    }
  }
});

/**
 * A project with worktrees beside it, in a folder of its own so that every test can call it `Project`. The repository is the test's
 * own: only its worktrees are ever removed.
 */
function project(name: string, ...worktrees: string[]) {
  const repo = simple("Project", "Start the project", name);
  const paths = worktrees.map((worktree) => {
    const path = join(repo.path, "..", "Project-worktrees", worktree);
    repo.git("worktree", "add", "--quiet", "-b", worktree, path);
    return path;
  });
  return { repo, paths };
}

async function openAll(page: Page, ...paths: string[]): Promise<void> {
  const before = await tabs(page).count();
  for (const path of paths) await page.request.post("/api/repositories", { data: { path } });
  await expect(tabs(page)).toHaveCount(before + paths.length);
}

const labels = (page: Page) => tabs(page).locator(".label");
const group = (page: Page) => page.getByTestId("tab-group");
const groupName = (page: Page) => page.getByTestId("tab-group-name");
const tabNamed = (page: Page, name: string) => tabs(page).filter({ has: page.locator(".label", { hasText: name }) });
const selectedTab = (page: Page) => page.getByRole("tab", { selected: true });

/** Drags by the mouse from the middle of `from` to the point `to`, a share of the width of `target`. */
async function drag(page: Page, from: Locator, target: Locator, to: number): Promise<void> {
  const start = (await from.boundingBox())!;
  const end = (await target.boundingBox())!;
  const x = start.x + Math.min(start.width / 2, 30);
  const y = start.y + start.height / 2;
  const goal = end.x + end.width * to;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let step = 1; step <= 20; step++) await page.mouse.move(x + ((goal - x) * step) / 20, y);
  await page.mouse.up();
  // The drop is over when no element follows the pointer any more.
  await expect(page.locator(".cdk-drag-preview")).toHaveCount(0);
}

/** Whether the whole element lies inside the visible part of the tab bar. */
async function inView(page: Page, element: Locator): Promise<boolean> {
  const view = (await page.getByTestId("tab-list").boundingBox())!;
  const box = (await element.boundingBox())!;
  return box.x >= view.x - 0.5 && box.x + box.width <= view.x + view.width + 0.5;
}

test.describe("worktree tabs", () => {
  test("the worktrees of a project form a group with its name, short names and a mark for changes", async ({ signedIn: page }) => {
    const { repo, paths } = project("grouped", "Project-fix", "ABC-101");
    await openAll(page, repo.path);
    await expect(labels(page)).toHaveText(["Project"]); // only the main worktree: a plain tab
    await expect(group(page)).toHaveCount(0);

    const other = simple("Unrelated");
    await openAll(page, other.path, ...paths);

    await expect(group(page)).toHaveCount(1);
    await expect(group(page)).toHaveAccessibleName("Project");
    await expect(groupName(page)).toHaveText("Project");
    await expect(group(page).locator(".label")).toHaveText(["Main", "fix", "ABC-101"]);
    await expect(labels(page)).toHaveText(["Main", "fix", "ABC-101", "Unrelated"]);
    await expect(tabNamed(page, "ABC-101")).toHaveAttribute("title", paths[1]);
    await expect(page.getByTestId("tab-changes")).toHaveCount(0);

    // The project name is not a tab and takes no focus.
    await expect(page.getByRole("tab")).toHaveCount(4);
    await expect(groupName(page)).not.toHaveAttribute("tabindex");

    // Another program changes a worktree whose tab is not active.
    await expect(selectedTab(page)).toContainText("ABC-101");
    writeFileSync(join(paths[0], "new-one.txt"), "one\n");
    writeFileSync(join(paths[0], "new-two.txt"), "two\n");
    const mark = tabNamed(page, "fix").getByTestId("tab-changes");
    await expect(mark).toHaveAccessibleName("2 changed files");
    await expect(mark).toHaveAttribute("title", "2 changed files");
    await expect(tabNamed(page, "fix").getByRole("tab")).toHaveAccessibleName(/2 changed files/);
    await expect(selectedTab(page)).toContainText("ABC-101");
    await expect(page.getByTestId("tab-changes")).toHaveCount(1);

    git(paths[0], ["clean", "--force", "--quiet"]);
    await expect(page.getByTestId("tab-changes")).toHaveCount(0);

    // Questions and commands name the project with the worktree. The middle button and the menu work as on any tab.
    await tabNamed(page, "fix").click({ button: "middle" });
    await expect(page.getByRole("heading", { name: "Close fix of Project?" })).toBeVisible();
    await page.keyboard.press("Escape");
    await tabNamed(page, "Main").click({ button: "right" });
    await page.getByRole("menuitem", { name: "Close tab", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Close Main of Project?" })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.keyboard.press("ControlOrMeta+p");
    await page.getByRole("combobox").fill("Project");
    await expect(page.getByRole("option", { name: "Close tab ABC-101 of Project" })).toBeVisible();
    await expect(page.getByRole("option", { name: "Main of Project" })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Close fix of Project" }).click();
    await page.getByTestId("confirm-close").click();
    await expect(labels(page)).toHaveText(["Main", "ABC-101", "Unrelated"]);
  });

  test("a tab moves inside its group and Main stays first; a group moves as one, with the mouse", async ({ signedIn: page }) => {
    const { repo, paths } = project("mouse", "one", "two");
    const other = simple("Plain");
    await openAll(page, repo.path, ...paths, other.path);
    await expect(labels(page)).toHaveText(["Main", "one", "two", "Plain"]);

    await drag(page, tabNamed(page, "two"), tabNamed(page, "one"), 0.2);
    await expect.poll(() => order(page)).toEqual(["Project", "two", "one", "Plain"]);
    await expect(labels(page)).toHaveText(["Main", "two", "one", "Plain"]);

    // Past Main and past the edge of the group: the tab stops behind Main.
    await drag(page, tabNamed(page, "one"), groupName(page), 0);
    await expect.poll(() => order(page)).toEqual(["Project", "one", "two", "Plain"]);
    await drag(page, tabNamed(page, "one"), tabNamed(page, "Plain"), 0.9);
    await expect.poll(() => order(page)).toEqual(["Project", "two", "one", "Plain"]);

    // Main does not move by itself.
    await drag(page, tabNamed(page, "Main"), tabNamed(page, "one"), 0.8);
    await expect(labels(page)).toHaveText(["Main", "two", "one", "Plain"]);

    // The project name moves the group past a plain tab, and a plain tab passes the whole group without landing in it.
    await drag(page, groupName(page), tabNamed(page, "Plain"), 0.9);
    await expect.poll(() => order(page)).toEqual(["Plain", "Project", "two", "one"]);
    await expect(labels(page)).toHaveText(["Plain", "Main", "two", "one"]);
    await drag(page, tabNamed(page, "Plain"), group(page), 0.95);
    await expect.poll(() => order(page)).toEqual(["Project", "two", "one", "Plain"]);
    await expect(group(page).locator(".label")).toHaveText(["Main", "two", "one"]);
  });

  test("the keyboard moves a tab inside its group, then the whole group, and Ctrl+Tab follows the visible order", async ({ signedIn: page }) => {
    const { repo, paths } = project("keys", "one", "two");
    const before = simple("Before");
    const after = simple("After");
    await openAll(page, before.path, repo.path, ...paths, after.path);
    await tabNamed(page, "one").getByRole("tab").click();
    await expect(selectedTab(page)).toContainText("one");
    const move = async (key: "PageUp" | "PageDown", expected: string[]) => {
      await page.keyboard.press(`Control+Shift+${key}`);
      await expect(labels(page)).toHaveText(expected);
    };

    await move("PageDown", ["Before", "Main", "two", "one", "After"]);
    await move("PageDown", ["Before", "After", "Main", "two", "one"]);
    await move("PageUp", ["Before", "After", "Main", "one", "two"]);
    await move("PageUp", ["Before", "Main", "one", "two", "After"]);
    await tabNamed(page, "Main").getByRole("tab").click();
    await expect(selectedTab(page)).toContainText("Main");
    await move("PageUp", ["Main", "one", "two", "Before", "After"]);
    await move("PageDown", ["Before", "Main", "one", "two", "After"]);

    for (const name of ["one", "two", "After", "Before", "Main"]) {
      await page.keyboard.press("Control+Tab");
      await expect(selectedTab(page)).toContainText(name);
    }
  });

  test("with more tabs than fit, the bar scrolls with the wheel and the active tab comes into view", async ({ openApp }) => {
    const page = await openApp(undefined, { viewport: { width: 900, height: 600 } });
    const { repo, paths } = project("overflow", "ABC-101", "ABC-102", "ABC-103", "ABC-104");
    const others = ["first-plain-repository", "second-plain-repository"].map((name) => simple(name));
    await openAll(page, ...others.map((other) => other.path), repo.path, ...paths);
    const list = page.getByTestId("tab-list");
    const scrolled = () => list.evaluate((element) => element.scrollLeft);
    const active = page.locator('[data-testid="tab"].active');

    await expect(selectedTab(page)).toContainText("ABC-104");
    await expect.poll(() => inView(page, active)).toBe(true); // the tab that was just opened
    expect(await inView(page, tabs(page).first())).toBe(false);
    // No tab is squeezed below a readable width.
    for (const tab of await tabs(page).all()) expect((await tab.boundingBox())!.width).toBeGreaterThanOrEqual(90);

    await page.keyboard.press("Control+Tab");
    await expect(selectedTab(page)).toContainText("first-plain-repository");
    await expect.poll(() => inView(page, active)).toBe(true);
    await page.keyboard.press("Control+Shift+Tab");
    await expect(selectedTab(page)).toContainText("ABC-104");
    await expect.poll(() => inView(page, active)).toBe(true);

    const end = await scrolled();
    await list.hover();
    await page.mouse.wheel(0, -3000);
    await expect.poll(scrolled).toBe(0);
    await page.mouse.wheel(0, 200);
    await expect.poll(scrolled).toBeGreaterThan(0);
    await page.mouse.wheel(0, 3000);
    await expect.poll(scrolled).toBeGreaterThanOrEqual(end);

    await page.setViewportSize({ width: 800, height: 600 });
    await expect.poll(() => inView(page, active)).toBe(true);
    await page.setViewportSize({ width: 720, height: 600 });
    await expect.poll(() => inView(page, active)).toBe(true);
  });

  test("a removed worktree says so and leads to the main worktree", async ({ signedIn: page }) => {
    const { repo, paths } = project("removed", "gone", "halfway");
    await openAll(page, ...paths);
    await expect(groupName(page)).toHaveText("Project");

    await tabNamed(page, "gone").getByRole("tab").click();
    await expect(subjects(page).first()).toHaveText("Start the project");
    // Not "git worktree remove": it fails when one of the app's own git reads holds a file of the worktree at that moment.
    await removeFolder(paths[0]);
    repo.git("worktree", "prune");
    const message = page.getByTestId("tab-removed");
    await expect(message).toContainText("The worktree was removed");
    await expect(message).toContainText(paths[0]);
    await expect(page.getByTestId("removed-files")).toHaveText("No files are left in its folder.");
    await expect(tabNamed(page, "gone")).toHaveAttribute("data-state", "removed");
    await expect(page.getByTestId("close-tab")).toBeVisible();
    await expect(tabs(page)).toHaveCount(2); // nothing closes by itself

    await page.getByTestId("open-main").click();
    await expect(labels(page)).toHaveText(["Main", "halfway"]);
    await expect(selectedTab(page)).toContainText("Main");

    // A removal that stopped halfway: the files are there, the folder is no worktree any more. The command panel leads on too.
    await tabNamed(page, "halfway").getByRole("tab").click();
    await expect(subjects(page).first()).toHaveText("Start the project");
    unlinkSync(join(paths[1], ".git"));
    await page.request.post(`/api/repositories/${await activeId(page)}/check`);
    await expect(page.getByTestId("removed-files")).toHaveText("The folder is no longer a worktree, and files are left in it.");
    await page.keyboard.press("ControlOrMeta+p");
    await page.getByRole("combobox").fill("Open main");
    await page.getByRole("option", { name: "Open main worktree" }).click();
    await expect(labels(page)).toHaveText(["Project"]);
    await expect(selectedTab(page)).toContainText("Project");
    await expect(group(page)).toHaveCount(0);
  });
});

async function activeId(page: Page): Promise<string> {
  return ((await (await page.request.get("/api/repositories")).json()) as { activeId: string }).activeId;
}

test.describe("the color and the menu of a group", () => {
  const menuItem = (page: Page, name: string) => page.getByRole("menuitem", { name, exact: true });
  const openMenu = async (page: Page, project: string) => {
    await groupName(page).filter({ hasText: project }).click({ button: "right" });
    await expect(page.getByRole("menu")).toBeVisible();
  };
  /** The colors that the browser computes for the project name, its frame's line and the theme's text form of the group's color. */
  const colorsOf = (page: Page, project: string) =>
    group(page).filter({ hasText: project }).evaluate((element) => {
      const number = element.getAttribute("data-color");
      const probe = element.appendChild(document.createElement("i"));
      probe.style.color = `var(--lane-text-${number})`;
      probe.style.backgroundColor = `var(--lane-${number})`;
      const wanted = getComputedStyle(probe);
      const result = {
        name: getComputedStyle(element.querySelector('[data-testid="tab-group-name"]')!).color,
        text: wanted.color,
        line: getComputedStyle(element).borderTopColor,
        lane: wanted.backgroundColor,
      };
      probe.remove();
      return result;
    });
  /** The colors of a tab's left, top and right border. */
  const bordersOf = (tab: Locator) =>
    tab.evaluate((element) => {
      const style = getComputedStyle(element);
      return [style.borderLeftColor, style.borderTopColor, style.borderRightColor];
    });
  /** A color property of the theme, as the browser computes it, three times: one for each border. */
  const thrice = async (page: Page, property: string) => {
    const color = await page.evaluate((name) => {
      const probe = document.body.appendChild(document.createElement("i"));
      probe.style.color = `var(${name})`;
      const result = getComputedStyle(probe).color;
      probe.remove();
      return result;
    }, property);
    return [color, color, color];
  };

  test("two projects have different colors, and a chosen one is shown at once and stays", async ({ signedIn: page }) => {
    const first = project("colors-first", "one");
    const second = project("colors-second", "two");
    const plain = simple("Plain");
    await openAll(page, plain.path, first.repo.path, ...first.paths, ...second.paths);
    await expect(group(page)).toHaveCount(2);
    const numbers = () => group(page).evaluateAll((elements) => elements.map((element) => element.getAttribute("data-color")));
    const [before, other] = await numbers();
    expect(before).not.toBe(other);
    const names = groupName(page);
    for (const at of [0, 1]) await expect(names.nth(at)).toHaveText("Project");
    const firstGroup = group(page).first();

    // The right click opens the menu and leaves the active tab.
    await expect(selectedTab(page)).toContainText("two");
    await names.first().click({ button: "right" });
    await expect(page.getByRole("menuitemradio")).toHaveCount(8);
    await expect(page.getByRole("menuitemradio", { checked: true })).toHaveCount(1);
    await expect(page.getByRole("menuitemradio", { checked: true }).locator("svg")).toHaveCount(1);
    // The check mark sits in the center of its color box, both ways.
    const offset = await page.getByRole("menuitemradio", { checked: true }).evaluate((box) => {
      const outer = box.getBoundingClientRect();
      const mark = box.querySelector("path")!.getBoundingClientRect();
      return { x: mark.x + mark.width / 2 - outer.x - outer.width / 2, y: mark.y + mark.height / 2 - outer.y - outer.height / 2 };
    });
    expect(Math.abs(offset.x), `horizontal offset ${offset.x}`).toBeLessThanOrEqual(0.5);
    expect(Math.abs(offset.y), `vertical offset ${offset.y}`).toBeLessThanOrEqual(0.5);
    await expect(selectedTab(page)).toContainText("two");
    await page.getByRole("menuitemradio", { name: "Teal" }).click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(firstGroup).toHaveAttribute("data-color", "6");
    // The selected tab of a group has its border in the group's color; another tab of the group has none that can be seen.
    await tabNamed(page, "one").getByRole("tab").click();
    await expect.poll(() => bordersOf(tabNamed(page, "one"))).toEqual(await thrice(page, "--lane-6"));
    expect(await bordersOf(firstGroup.getByTestId("tab").first())).toEqual(Array(3).fill("rgba(0, 0, 0, 0)"));
    await tabNamed(page, "two").getByRole("tab").click();
    await expect(selectedTab(page)).toContainText("two");
    await page.reload();
    await expect(firstGroup).toHaveAttribute("data-color", "6");

    // The command panel offers the colors by name, for the group of the active tab, and marks the one in use.
    await tabNamed(page, "one").getByRole("tab").click();
    await expect(selectedTab(page)).toContainText("one");
    await page.keyboard.press("ControlOrMeta+p");
    await page.getByRole("combobox").fill("Color of Project");
    await expect(page.getByRole("option", { name: /Color of Project:/ })).toHaveCount(8);
    await expect(page.getByRole("option", { name: "Color of Project: Teal" })).toContainText("Current");
    await page.getByRole("option", { name: "Color of Project: Pink" }).click();
    await expect(firstGroup).toHaveAttribute("data-color", "5");
    await expect.poll(() => bordersOf(tabNamed(page, "one"))).toEqual(await thrice(page, "--lane-5"));

    // A tab outside a group keeps the theme's quiet border.
    await tabNamed(page, "Plain").getByRole("tab").click();
    await expect.poll(() => bordersOf(tabNamed(page, "Plain"))).toEqual(await thrice(page, "--border"));
  });

  test("the name and the line of a group have the theme's colors, also after a change of the theme", async ({ signedIn: page }) => {
    const { paths } = project("themed", "one");
    await openAll(page, ...paths);
    for (const change of [{ theme: "light" }, { theme: "dark" }, { theme: "dark", darkTheme: "dracula" }]) {
      await page.context().request.put("/api/preferences", { data: change });
      await page.reload();
      await expect(group(page)).toHaveAttribute("data-color", /\d/);
      await expect.poll(async () => {
        const colors = await colorsOf(page, "Project");
        return colors.name === colors.text && colors.line === colors.lane;
      }).toBe(true);
    }
  });

  test("Open all worktrees opens the others and leaves the active tab, and the menu copies the project's path", async ({ signedIn: page }) => {
    const { repo, paths } = project("open-all", "one", "two", "gone");
    await removeFolder(paths[2]);
    await openAll(page, paths[0]);
    await expect(selectedTab(page)).toContainText("one");
    const copied: string[] = [];
    await page.exposeFunction("recordCopy", (text: string) => copied.push(text));
    await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: (text: string) => (window as unknown as { recordCopy: (text: string) => Promise<void> }).recordCopy(text) } }));

    await openMenu(page, "Project");
    await expect(page.getByRole("menuitem")).toHaveText(["Rename project", "New worktree", "Open all worktrees", "Fetch", "Copy project path", "Close group"]);
    await menuItem(page, "Copy project path").click();
    await expect.poll(() => copied).toEqual([repo.path]);

    await openMenu(page, "Project");
    await expect(menuItem(page, "Open all worktrees")).toBeEnabled();
    await menuItem(page, "Open all worktrees").click();
    await expect(labels(page)).toHaveText(["Main", "one", "two"]);
    await expect(selectedTab(page)).toContainText("one");

    await openMenu(page, "Project");
    await expect(menuItem(page, "Close all but Main")).toBeVisible();
    await expect(menuItem(page, "Open all worktrees")).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Escape");

    // The menu goes away with its group.
    await openMenu(page, "Project");
    const open = (await (await page.request.get("/api/repositories")).json()) as { tabs: { id: string }[] };
    await page.request.post("/api/repositories/close", { data: { ids: open.tabs.map((tab) => tab.id) } });
    await expect(page.getByRole("menu")).toHaveCount(0);
  });

  test("Fetch from the menu of a group that is not in view runs once and says why it failed", async ({ signedIn: page }) => {
    const { repo, paths } = project("fetching", "one");
    repo.git("remote", "add", "origin", join(repo.path, "..", "no-such-remote.git"));
    const other = simple("Elsewhere");
    await openAll(page, repo.path, ...paths, other.path);
    await expect(selectedTab(page)).toContainText("Elsewhere");
    let fetches = 0;
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().endsWith("/sync")) fetches++;
    });

    await openMenu(page, "Project");
    await menuItem(page, "Fetch").click();
    await expect(page.getByTestId("open-message")).toContainText("Fetch of Project failed:");
    await expect(selectedTab(page)).toContainText("Elsewhere");
    expect(fetches).toBe(1);
  });

  test("a group's or a tab's menu stays when the answer to a tab click comes after it opened", async ({ signedIn: page }) => {
    const { repo, paths } = project("late-answer", "one");
    await openAll(page, repo.path, ...paths);
    await expect(selectedTab(page)).toContainText("one");
    let answer = () => {};
    let held = new Promise<void>((resolve) => (answer = resolve));
    await page.route("**/activate", async (route) => {
      await held;
      await route.continue();
    });

    for (const [clicked, open] of [["Main", () => openMenu(page, "Project")], ["one", () => tabNamed(page, "one").getByRole("tab").click({ button: "right" })]] as const) {
      held = new Promise<void>((resolve) => (answer = resolve));
      await tabNamed(page, clicked).getByRole("tab").click();
      await open();
      await expect(page.getByRole("menu")).toBeVisible();
      answer();
      await expect(selectedTab(page)).toContainText(clicked);
      await expect(page.getByRole("menu")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("menu")).toHaveCount(0);
    }
  });

  test("the menu closes several tabs after one question, without touching the worktrees", async ({ signedIn: page }) => {
    const { repo, paths } = project("closing", "one", "two", "gone");
    const before = simple("Before");
    const after = simple("After");
    await openAll(page, before.path, repo.path, ...paths, after.path);
    await tabNamed(page, "two").getByRole("tab").click();
    await expect(subjects(page).first()).toHaveText("Start the project");
    await removeFolder(paths[2]);
    repo.git("worktree", "prune");
    await expect.poll(async () => {
      await tabNamed(page, "gone").getByRole("tab").click();
      return tabNamed(page, "gone").getAttribute("data-state");
    }).toBe("removed");

    await openMenu(page, "Project");
    await menuItem(page, "Close removed worktrees").click();
    await expect(labels(page)).toHaveText(["Before", "Main", "one", "two", "After"]);
    await expect(selectedTab(page)).toContainText("Main");

    await tabNamed(page, "two").getByRole("tab").click();
    await openMenu(page, "Project");
    await menuItem(page, "Close all but Main").click();
    await expect(page.getByRole("heading", { name: "Close 2 tabs of Project?" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(labels(page)).toHaveText(["Before", "Main", "one", "two", "After"]);
    await openMenu(page, "Project");
    await menuItem(page, "Close all but Main").click();
    await page.getByTestId("confirmation-confirm").click();
    // Only Main is left of the project, so it is a plain tab again.
    await expect(labels(page)).toHaveText(["Before", "Project", "After"]);
    await expect(selectedTab(page)).toContainText("Project");
    await expect(group(page)).toHaveCount(0);

    await openAll(page, paths[0]);
    await openMenu(page, "Project");
    await menuItem(page, "Close group").click();
    await expect(page.getByRole("heading", { name: "Close 2 tabs of Project?" })).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(labels(page)).toHaveText(["Before", "After"]);
    await expect(selectedTab(page)).toContainText("After");
    for (const path of paths.slice(0, 2)) expect(statSync(join(path, ".git")).isFile()).toBe(true);
  });

  test("a Ctrl+click on the project name opens the menu on a Mac and drags nothing", async ({ openApp }) => {
    const page = await openApp((page) => page.addInitScript(() => Object.defineProperty(navigator, "platform", { value: "MacIntel" })));
    const { repo, paths } = project("mac-menu", "one");
    const other = simple("Plain");
    await openAll(page, repo.path, ...paths, other.path);
    await groupName(page).click({ modifiers: ["Control"] });
    await expect(page.getByRole("menu")).toBeVisible();
    await expect(page.locator(".cdk-drag-preview")).toHaveCount(0);
    await expect(labels(page)).toHaveText(["Main", "one", "Plain"]);
  });
});

test.describe("pictures of the group colors and the group menu", () => {
  const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
  const themes = [
    { name: "light", data: { theme: "light" } },
    { name: "dark", data: { theme: "dark" } },
    { name: "solarized-light", data: { theme: "light", lightTheme: "solarized-light" } },
    { name: "dracula", data: { theme: "dark", darkTheme: "dracula" } },
  ];
  for (const theme of themes) {
    test(`two groups, the menu and the close question in ${theme.name}`, async ({ openApp }) => {
      test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");
      const page = await openApp((page) => page.context().request.put("/api/preferences", { data: theme.data }).then(() => undefined));
      const first = project(`menu-pictures-${theme.name}`, "ABC-101", "ABC-117");
      const repo = simple("Website", "Start the website", `menu-pictures-web-${theme.name}`);
      const worktree = join(repo.path, "..", "Website-redesign");
      repo.git("worktree", "add", "--quiet", "-b", "redesign", worktree);
      await openAll(page, first.repo.path, first.paths[0], repo.path, worktree);
      await tabNamed(page, "ABC-101").getByRole("tab").click();
      await expect(subjects(page).first()).toHaveText("Start the project");
      await page.mouse.move(700, 600);
      await page.screenshot({ path: `${folder}/step9b-groups-${theme.name}.png`, clip: { x: 0, y: 0, width: 900, height: 90 } });

      await groupName(page).first().click({ button: "right" });
      await expect(page.getByRole("menuitem", { name: "Open all worktrees" })).toBeEnabled();
      await page.screenshot({ path: `${folder}/step9b-menu-${theme.name}.png`, clip: { x: 0, y: 0, width: 900, height: 320 } });

      await page.getByRole("menuitem", { name: "Close group" }).click();
      await expect(page.getByTestId("confirmation")).toBeVisible();
      await page.screenshot({ path: `${folder}/step9b-question-${theme.name}.png` });
    });
  }
});

test.describe("the color of a single tab", () => {
  const choice = (page: Page, name: string) => page.getByRole("menuitemradio", { name, exact: true });
  const tabMenu = async (page: Page, name: string) => {
    await tabNamed(page, name).click({ button: "right" });
    await expect(page.getByRole("menu")).toBeVisible();
  };
  /** A color property of the theme, as the browser computes it. */
  const themeColor = (page: Page, property: string) =>
    page.evaluate((name) => {
      const probe = document.body.appendChild(document.createElement("i"));
      probe.style.color = `var(${name})`;
      const result = getComputedStyle(probe).color;
      probe.remove();
      return result;
    }, property);
  const look = (tab: Locator) =>
    tab.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        top: style.borderTopColor,
        left: style.borderLeftColor,
        right: style.borderRightColor,
        shadow: style.boxShadow,
        name: getComputedStyle(element.querySelector(".label")!).color,
      };
    });
  /** Where the tabs and their names stand in the bar. A menu that gives the focus back can scroll the bar by a pixel, which does not count. */
  const boxes = async (page: Page) => {
    // The app's name comes from the backend, after a reload too. It is wider than the room kept for it, so the tabs move when it shows.
    await expect(page.getByTestId("app-name")).toHaveText("Switchyard");
    return tabs(page).evaluateAll((elements) =>
      elements.map((element) => [element, element.querySelector(".label")!].map((part) => {
        const box = part.getBoundingClientRect();
        return [box.x, box.y + element.closest('[data-testid="tab-list"]')!.scrollTop, box.width, box.height];
      })),
    );
  };
  const clear = "rgba(0, 0, 0, 0)";

  test("a repository opened alone has no color until one is chosen, and No color takes it away", async ({ signedIn: page }) => {
    const first = simple("Alone", "Start", "single-choose");
    const second = simple("Other", "Start", "single-choose");
    await openAll(page, first.path, second.path);
    await expect(tabs(page).locator(".colored")).toHaveCount(0);
    await expect(page.locator('[data-testid="tab"][data-color]')).toHaveCount(0);
    const plain = { active: await look(tabNamed(page, "Other")), inactive: await look(tabNamed(page, "Alone")) };
    const places = await boxes(page);

    await tabMenu(page, "Alone");
    await expect(page.getByRole("menuitemradio")).toHaveCount(9);
    await expect(page.getByRole("menuitem")).toHaveText(["Rename tab", "Close tab", "Copy full path", "New worktree"]);
    await expect(page.getByRole("menuitemradio", { checked: true })).toHaveAccessibleName("No color");
    await choice(page, "Green").click();
    const colored = tabNamed(page, "Alone");
    await expect(colored).toHaveAttribute("data-color", "2");
    const green = await themeColor(page, "--lane-2");

    // Not selected: a line along the top only, and the name in the ordinary color. Nothing moved.
    await page.mouse.move(700, 600);
    const unselected = await look(colored);
    expect([unselected.top, unselected.left, unselected.right]).toEqual([green, clear, clear]);
    expect(unselected.shadow).toContain(green);
    expect(unselected.shadow).toContain("inset");
    expect(unselected.name).toBe(plain.inactive.name);
    expect(await boxes(page)).toEqual(places);

    // Selected: the whole border.
    await colored.getByRole("tab").click();
    await expect(selectedTab(page)).toContainText("Alone");
    await page.mouse.move(700, 600);
    await expect.poll(async () => {
      const selected = await look(colored);
      return [selected.top, selected.left, selected.right];
    }).toEqual([green, green, green]);
    expect((await look(colored)).name).toBe(plain.active.name);
    await page.reload();
    await expect(colored).toHaveAttribute("data-color", "2");
    const selectedPlaces = await boxes(page);

    await tabMenu(page, "Alone");
    await expect(page.getByRole("menuitemradio", { checked: true })).toHaveAccessibleName("Green");
    await choice(page, "No color").click();
    await expect(page.locator('[data-testid="tab"][data-color]')).toHaveCount(0);
    await page.mouse.move(700, 600);
    await expect.poll(async () => (await look(colored)).shadow).toBe("none");
    expect((await look(colored)).top).toBe(await themeColor(page, "--border"));
    expect(await boxes(page)).toEqual(selectedPlaces);
    await page.reload();
    await expect(tabs(page)).toHaveCount(2);
    await expect(page.locator('[data-testid="tab"][data-color]')).toHaveCount(0);
  });

  test("the command panel colors the active single tab and names the repository", async ({ signedIn: page }) => {
    const repo = simple("Panel", "Start", "single-panel");
    await openAll(page, repo.path);
    const search = async () => {
      await page.keyboard.press("ControlOrMeta+p");
      await page.getByRole("combobox").fill("Color of Panel");
      await expect(page.getByRole("option", { name: /Color of Panel:/ })).toHaveCount(9);
    };

    await search();
    await expect(page.getByRole("option", { name: "Color of Panel: No color" })).toContainText("Current");
    await page.getByRole("option", { name: "Color of Panel: Purple" }).click();
    await expect(tabs(page)).toHaveAttribute("data-color", "3");
    await search();
    await expect(page.getByRole("option", { name: "Color of Panel: Purple" })).toContainText("Current");
    await page.getByRole("option", { name: "Color of Panel: No color" }).click();
    await expect(tabs(page)).not.toHaveAttribute("data-color");
  });

  test("one color goes with a project from its single tab to its group and back, and its drag preview keeps it", async ({ signedIn: page }) => {
    const { repo, paths } = project("single-grow", "one");
    const other = simple("Beside", "Start", "single-grow-other");
    await openAll(page, repo.path, other.path);
    await tabMenu(page, "Project");
    await choice(page, "Pink").click();
    await expect(tabNamed(page, "Project")).toHaveAttribute("data-color", "5");

    // The preview under the pointer has the line too.
    const pink = await themeColor(page, "--lane-5");
    const from = (await tabNamed(page, "Project").boundingBox())!;
    await page.mouse.move(from.x + 20, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(from.x + 60, from.y + from.height / 2, { steps: 5 });
    const preview = page.locator(".cdk-drag-preview");
    await expect(preview).toHaveCount(1);
    const dragged = await look(preview);
    expect(dragged.top).toBe(pink);
    expect(dragged.shadow).toContain(pink);
    await page.mouse.move(from.x + 20, from.y + from.height / 2, { steps: 5 });
    await page.mouse.up();
    await expect(preview).toHaveCount(0);

    await openAll(page, paths[0]);
    await expect(group(page)).toHaveAttribute("data-color", "5");
    await expect(group(page).locator('[data-testid="tab"][data-color]')).toHaveCount(0);
    // A tab of a group has the menu it had before: the group's menu owns the color.
    await tabMenu(page, "one");
    await expect(page.getByRole("menuitemradio")).toHaveCount(0);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Close one of Project" }).click();
    await page.getByTestId("confirm-close").click();
    await expect(group(page)).toHaveCount(0);
    await expect(tabNamed(page, "Project")).toHaveAttribute("data-color", "5");
  });
});

test.describe("pictures of the color of a single tab", () => {
  const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
  const themes = [
    { name: "light", data: { theme: "light" } },
    { name: "dark", data: { theme: "dark" } },
    { name: "solarized-light", data: { theme: "light", lightTheme: "solarized-light" } },
    { name: "dracula", data: { theme: "dark", darkTheme: "dracula" } },
  ];
  for (const theme of themes) {
    test(`single tabs beside a group in ${theme.name}`, async ({ openApp }) => {
      test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");
      const page = await openApp((page) => page.context().request.put("/api/preferences", { data: theme.data }).then(() => undefined));
      const grouped = project(`single-pictures-${theme.name}`, "ABC-101");
      const names = ["Website", "Services", "Notes"];
      const repos = names.map((name) => simple(name, `Start ${name}`, `single-pictures-${theme.name}-${name}`));
      await openAll(page, grouped.repo.path, grouped.paths[0], ...repos.map((repo) => repo.path));
      for (const [name, color] of [["Website", "Orange"], ["Services", "Purple"]]) {
        await tabNamed(page, name).click({ button: "right" });
        await page.getByRole("menuitemradio", { name: color }).click();
        await expect(page.getByRole("menu")).toHaveCount(0);
      }
      await tabNamed(page, "Website").getByRole("tab").click();
      await expect(subjects(page).first()).toHaveText("Start Website");
      await page.mouse.move(700, 600);
      await page.screenshot({ path: `${folder}/step9c-single-${theme.name}.png`, clip: { x: 0, y: 0, width: 900, height: 90 } });

      if (theme.name === "light" || theme.name === "dark") {
        await tabNamed(page, "Website").click({ button: "right" });
        await expect(page.getByRole("menu")).toBeVisible();
        await page.screenshot({ path: `${folder}/step9c-menu-${theme.name}.png`, clip: { x: 0, y: 0, width: 900, height: 200 } });
      }
    });
  }
});

test.describe("pictures of the worktree tabs", () => {
  const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
  for (const theme of ["light", "dark"] as const) {
    test(`a group, a mark and the removed message in the ${theme} theme`, async ({ openApp }) => {
      test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");
      const page = await openApp(undefined, { colorScheme: theme });
      const { repo, paths } = project(`pictures-${theme}`, "ABC-101", "ABC-117");
      const other = simple("Another-app", "Start the other app", `pictures-${theme}`);
      await openAll(page, repo.path, ...paths, other.path);
      await page.getByTestId(`theme-${theme}`).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      writeFileSync(join(paths[0], "new.txt"), "new\n");
      writeFileSync(join(repo.path, "notes.txt"), "changed\n");
      await tabNamed(page, "ABC-117").getByRole("tab").click();
      await expect(page.getByTestId("tab-changes")).toHaveCount(2);
      await expect(subjects(page).first()).toHaveText("Start the project");
      await page.mouse.move(700, 600);
      await page.screenshot({ path: `${folder}/step9-group-${theme}.png`, clip: { x: 0, y: 0, width: 1440, height: 90 } });

      await removeFolder(paths[1]);
      repo.git("worktree", "prune");
      await expect(page.getByTestId("tab-removed")).toBeVisible();
      // The temporary folder holds the account name, which does not belong in a picture.
      await page.getByTestId("tab-removed").locator(".path").evaluate((element) => (element.textContent = element.textContent!.replace(/^.*(?=.Project-worktrees)/, "...")));
      await page.screenshot({ path: `${folder}/step9-removed-${theme}.png` });
    });
  }
});

const nameField = (page: Page) => page.getByRole("textbox", { name: /^Name of (tab|project) / });

/** The requests that save a name, as they are sent. */
function nameRequests(page: Page): unknown[] {
  const sent: unknown[] = [];
  page.on("request", (request) => {
    if (request.method() === "PUT" && request.url().endsWith("/name")) sent.push(request.postDataJSON());
  });
  return sent;
}

async function openRename(page: Page, target: Locator, entry = "Rename tab"): Promise<void> {
  await target.click({ button: "right" });
  await page.getByRole("menuitem", { name: entry, exact: true }).click();
  await expect(nameField(page)).toBeFocused();
}

test.describe("renaming tabs and projects", () => {
  test("a tab of a group and its project get names that questions and commands use, also after the tab was closed", async ({ signedIn: page }) => {
    const { repo, paths } = project("renaming", "ABC-101");
    await openAll(page, repo.path, ...paths);
    const sent = nameRequests(page);
    const renamed = tabNamed(page, "Login page");

    await openRename(page, tabNamed(page, "ABC-101"));
    await expect(nameField(page)).toHaveAccessibleName("Name of tab ABC-101 of Project");
    await expect(nameField(page)).toHaveValue("ABC-101");
    expect(await nameField(page).evaluate((input: HTMLInputElement) => [input.selectionStart, input.selectionEnd])).toEqual([0, 7]);
    await expect(page.getByRole("tab")).toHaveCount(2);
    await page.keyboard.type("Login page");
    await page.keyboard.press("Enter");
    await expect(nameField(page)).toHaveCount(0);
    await expect(labels(page)).toHaveText(["Main", "Login page"]);
    await expect(renamed).toHaveAttribute("title", paths[0]);

    await openRename(page, groupName(page), "Rename project");
    await page.keyboard.type("Shop");
    await page.keyboard.press("Enter");
    await expect(groupName(page)).toHaveText("Shop");
    await expect(group(page)).toHaveAccessibleName("Shop");
    await expect(labels(page)).toHaveText(["Main", "Login page"]);
    expect(sent).toEqual([{ scope: "tab", name: "Login page" }, { scope: "project", name: "Shop" }]);

    await page.keyboard.press("ControlOrMeta+p");
    await page.getByRole("combobox").fill("ABC-101");
    await expect(page.getByRole("option", { name: "Login page of Shop · ABC-101" })).toBeVisible();
    await page.getByRole("combobox").fill("Rename");
    await expect(page.getByRole("option", { name: "Rename project Shop" })).toBeVisible();
    await page.getByRole("option", { name: "Rename tab Login page of Shop" }).click();
    await expect(nameField(page)).toBeFocused();
    await expect(nameField(page)).toHaveValue("Login page");
    await page.keyboard.press("Escape");
    await expect(nameField(page)).toHaveCount(0);

    await renamed.getByRole("button", { name: "Close Login page of Shop" }).click();
    await expect(page.getByRole("heading", { name: "Close Login page of Shop?" })).toBeVisible();
    await page.getByTestId("confirm-close").click();
    // Only Main is left: a single tab with the project's name.
    await expect(labels(page)).toHaveText(["Shop"]);
    await openAll(page, ...paths);
    await expect(labels(page)).toHaveText(["Main", "Login page"]);

    // An empty name brings the ordinary one back.
    await openRename(page, groupName(page), "Rename project");
    await page.keyboard.press("Delete");
    await page.keyboard.press("Enter");
    await expect(groupName(page)).toHaveText("Project");
  });

  test("while a name is typed the app takes no keys, changes of the tabs keep the text, and Escape gives the focus back", async ({ signedIn: page }) => {
    const { repo, paths } = project("typing", "one", "two");
    const other = simple("Elsewhere", "Start", "typing-other");
    await openAll(page, repo.path, ...paths, other.path);
    await tabNamed(page, "one").getByRole("tab").click();
    await expect(subjects(page).first()).toHaveText("Start the project");
    const sent = nameRequests(page);
    const names = ["Main", "one", "two", "Elsewhere"];

    await page.getByTestId("graph").focus();
    await openRename(page, tabNamed(page, "one"));
    await page.keyboard.type("half a");
    for (const key of ["ControlOrMeta+w", "Control+Tab", "Control+Shift+PageDown", "ControlOrMeta+p", "ArrowLeft"]) await page.keyboard.press(key);
    await page.keyboard.press("Space");
    // Enter that belongs to an input method does not save.
    await nameField(page).dispatchEvent("keydown", { key: "Enter", isComposing: true, bubbles: true });
    await nameField(page).click({ button: "middle" });
    await drag(page, nameField(page), tabNamed(page, "two"), 0.9);
    writeFileSync(join(paths[1], "new.txt"), "new\n");
    await expect(tabNamed(page, "two").getByTestId("tab-changes")).toBeVisible();

    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(selectedTab(page)).toContainText("one");
    await expect(nameField(page)).toBeFocused();
    expect((await nameField(page).inputValue()).replace(" ", "")).toContain("half");
    await expect(tabs(page)).toHaveCount(4);
    await page.keyboard.press("Escape");
    await expect(nameField(page)).toHaveCount(0);
    await expect(labels(page)).toHaveText(names);
    await expect(page.getByTestId("graph")).toBeFocused();
    expect(sent).toEqual([]);
  });

  test("leaving the field saves once, and a tab that closes meanwhile saves nothing", async ({ signedIn: page }) => {
    const { repo, paths } = project("leaving", "one");
    const other = simple("Elsewhere", "Start", "leaving-other");
    await openAll(page, repo.path, other.path);
    const sent = nameRequests(page);

    // A single tab carries the project's name, and keeps the typed text when it becomes a group.
    await openRename(page, tabNamed(page, "Project"));
    await page.keyboard.type("Sh");
    await openAll(page, ...paths);
    await expect(group(page).getByRole("textbox")).toHaveAccessibleName("Name of project Project");
    await expect(nameField(page)).toBeFocused();
    await page.keyboard.type("op");
    await page.getByTestId("graph").click();
    await expect(groupName(page)).toHaveText("Shop");
    expect(sent).toEqual([{ scope: "project", name: "Shop" }]);

    await openRename(page, tabNamed(page, "Elsewhere"));
    await page.keyboard.type("Web");
    await page.keyboard.press("Tab");
    await expect(labels(page)).toHaveText(["Main", "one", "Web"]);
    expect(sent).toHaveLength(2);

    await openRename(page, tabNamed(page, "one"));
    await page.keyboard.type("gone");
    const list = (await (await page.request.get("/api/repositories")).json()) as { tabs: { id: string; name: string }[] };
    await page.request.delete(`/api/repositories/${list.tabs.find((tab) => tab.name === "one")!.id}`);
    await expect(nameField(page)).toHaveCount(0);
    expect(sent).toHaveLength(2);

    await page.route("**/name", (route) => route.fulfill({ status: 500, json: { error: "The name could not be saved." } }));
    await openRename(page, tabNamed(page, "Web"));
    await page.keyboard.type("Lost");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("open-message")).toContainText("The name was not saved.");
    await expect(labels(page)).toHaveText(["Shop", "Web"]);
  });

  // The field is wider than these labels, so saving makes its tab narrower and everything to the right of it moves. The button is held
  // down for a moment, as a hand does, so that the page has the time to be drawn again before the release.
  const held = { delay: 100 };
  const clicks: [string, (page: Page) => Promise<void>][] = [
    ["another tab becomes active", async (page) => {
      await tabNamed(page, "Elsewhere").getByRole("tab").click(held);
      await expect(selectedTab(page)).toContainText("Elsewhere");
    }],
    ["the Open button opens", async (page) => {
      await page.getByTestId("open-tab").click(held);
      await expect(page.getByTestId("open-message")).toContainText("The folder dialog is not available");
    }],
    ["the tab's own close button asks", async (page) => {
      await tabs(page).nth(1).getByRole("button", { name: /^Close / }).click(held);
      await expect(page.getByRole("heading", { name: /^Close .+ of Project\?$/ })).toBeVisible();
    }],
    ["a right click opens the menu of the tab under the pointer", async (page) => {
      await tabNamed(page, "Elsewhere").click({ button: "right", ...held });
      await page.getByRole("menuitem", { name: "Rename tab", exact: true }).click();
      await expect(nameField(page)).toHaveAccessibleName("Name of tab Elsewhere");
    }],
  ];
  for (const [index, [what, click]] of clicks.entries()) {
    test(`a click that ends the typing saves once, and ${what}`, async ({ signedIn: page }) => {
      const { repo, paths } = project(`click-${index}`, "one");
      const others = ["Elsewhere", "Third"].map((name) => simple(name, "Start", `click-other-${index}`).path);
      await openAll(page, repo.path, ...paths, ...others);
      await tabNamed(page, "one").getByRole("tab").click();
      await expect(selectedTab(page)).toContainText("one");
      await expect(subjects(page).first()).toHaveText("Start the project");
      const sent = nameRequests(page);

      await openRename(page, tabNamed(page, "one"));
      await page.keyboard.type("x");
      await click(page);
      await expect(labels(page).nth(1)).toHaveText("x");
      expect(sent).toEqual([{ scope: "tab", name: "x" }]);
    });
  }

  test("a press that began in the field, or a drag of another tab, does not lose the typing or move the wrong tab", async ({ signedIn: page }) => {
    const { repo, paths } = project("pressing", "one");
    const others = ["Elsewhere", "Third"].map((name) => simple(name, "Start", "pressing-other").path);
    await openAll(page, repo.path, ...paths, ...others);
    const sent = nameRequests(page);

    // Selecting text with the mouse can end outside the field.
    await openRename(page, tabNamed(page, "one"));
    const box = (await nameField(page).boundingBox())!;
    await page.mouse.move(box.x + 8, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + 100, box.y + 200, { steps: 5 });
    await page.mouse.up();
    await expect(nameField(page)).toBeFocused();
    expect(sent).toEqual([]);

    // Pasted text can hold tabs and line breaks.
    await nameField(page).selectText();
    await page.keyboard.insertText("Log\tin\r\npage");
    await drag(page, tabNamed(page, "Third"), tabNamed(page, "Elsewhere"), 0.1);
    await expect(labels(page)).toHaveText(["Main", "Log in page", "Third", "Elsewhere"]);
    expect(sent).toEqual([{ scope: "tab", name: "Log in page" }]);
  });

  test("a renamed tab needs no parent folder, and the field of a tab out of view is brought into view", async ({ openApp }) => {
    const page = await openApp(undefined, { viewport: { width: 800, height: 600 } });
    const paths = ["a", "b"].map((parent) => simple("same-name", "Start", `rename-view/${parent}`).path);
    const more = Array.from({ length: 6 }, (_, at) => simple(`a-long-repository-name-${at}`, "Start", "rename-view").path);
    await openAll(page, ...paths, ...more);
    await expect(tabs(page).locator(".parent")).toHaveText(["a", "b"]);

    // The first tab is scrolled out of view; the menu key on the command panel's entry reaches it.
    await expect.poll(() => inView(page, tabs(page).first())).toBe(false);
    await tabs(page).first().getByRole("tab").click();
    await expect(selectedTab(page)).toContainText("same-name");
    await page.getByTestId("tab-list").evaluate((list) => list.scrollTo({ left: list.scrollWidth }));
    await page.keyboard.press("ControlOrMeta+p");
    await page.getByRole("combobox").fill("Rename tab");
    await page.keyboard.press("Enter");
    await expect(nameField(page)).toBeFocused();
    await expect.poll(() => inView(page, nameField(page))).toBe(true);
    await page.keyboard.type("Renamed");
    await page.keyboard.press("Enter");
    await expect(labels(page).first()).toHaveText("Renamed");
    await expect(tabs(page).locator(".parent")).toHaveCount(0);
  });
});

test.describe("pictures of renaming", () => {
  const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
  for (const theme of ["dark", "light"]) {
    test(`the field in a tab and in a group's name, and renamed tabs, in ${theme}`, async ({ openApp }) => {
      test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");
      const page = await openApp((page) => page.context().request.put("/api/preferences", { data: { theme } }).then(() => undefined));
      const { repo, paths } = project(`rename-pictures-${theme}`, "ABC-101", "ABC-117");
      const web = simple("Website", "Start the website", `rename-pictures-web-${theme}`);
      await openAll(page, repo.path, ...paths, web.path);
      await tabNamed(page, "ABC-101").getByRole("tab").click();
      await expect(subjects(page).first()).toHaveText("Start the project");
      const picture = async (name: string) => {
        await page.mouse.move(700, 600);
        await page.screenshot({ path: `${folder}/step8i-${name}-${theme}.png`, clip: { x: 0, y: 0, width: 900, height: 90 } });
      };

      await openRename(page, tabNamed(page, "ABC-101"));
      await picture("tab-field");
      await page.keyboard.type("Login page");
      await page.keyboard.press("Enter");
      await openRename(page, groupName(page), "Rename project");
      await picture("project-field");
      await page.keyboard.type("Shop");
      await page.keyboard.press("Enter");
      await openRename(page, tabNamed(page, "Website"));
      await page.keyboard.type("Company site with a name that is too long for one tab");
      await page.keyboard.press("Enter");
      await expect(groupName(page)).toHaveText("Shop");
      await expect(labels(page)).toHaveText(["Main", "Login page", "ABC-117", /^Company site/]);
      await picture("renamed");
    });
  }
});
