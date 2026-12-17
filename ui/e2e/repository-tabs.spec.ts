import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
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
