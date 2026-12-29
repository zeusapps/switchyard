import type { Page } from "@playwright/test";
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect, focusKeys, keycaps, start, stop } from "./app";
import { keyOf } from "./keys";
import { Repo, Sandbox } from "./repository";

const sandbox = new Sandbox();
test.afterAll(async () => sandbox.dispose());
// The key file is in the backend's data folder, which lives as long as the worker.
test.afterEach(({ backend }) => rmSync(join(backend.dataDirectory, "keymap.json"), { force: true }));

const mac = process.platform === "darwin";
/** The words for a key of the app, as a control shows it. */
const words = (name: string) => (mac ? `Command+${name}` : `Ctrl+${name}`);

const sidebar = (page: Page) => page.getByRole("complementary", { name: "Repository", includeHidden: true });
const details = (page: Page) => page.getByRole("complementary", { name: "Details", includeHidden: true });
const main = (page: Page) => page.getByRole("main");
const sidebarEdge = (page: Page) => page.getByRole("separator", { name: "Resize sidebar" });
const detailsEdge = (page: Page) => page.getByRole("separator", { name: "Resize details panel" });
const sidebarButton = (page: Page) => page.getByTestId("toggle-sidebar");
const detailsButton = (page: Page) => page.getByTestId("toggle-details");
const graph = (page: Page) => page.getByTestId("graph");
const input = (page: Page) => page.getByRole("combobox");
const widthOf = async (page: Page, part: ReturnType<typeof main>) => Math.round((await part.boundingBox())!.width);
const command = async (page: Page, title: string) => {
  await page.keyboard.press(keyOf("command-panel"));
  await input(page).fill(title);
  await input(page).press("Enter");
};
/** The panel that the focus is in, by its element. */
const focusIn = (page: Page) =>
  page.evaluate(() => ["app-tab-bar", "app-sidebar", "app-main-view", "app-repo-toolbar", "app-details-panel"].filter((name) => document.activeElement?.closest(name)).pop() ?? null);

async function expectState(page: Page, sidebarOpen: boolean, detailsOpen: boolean): Promise<void> {
  await expect(sidebar(page)).toBeVisible({ visible: sidebarOpen });
  await expect(details(page)).toBeVisible({ visible: detailsOpen });
  await expect(sidebarButton(page)).toHaveAttribute("aria-pressed", String(sidebarOpen));
  await expect(detailsButton(page)).toHaveAttribute("aria-pressed", String(detailsOpen));
}

function repository(name: string): Repo {
  const repo = sandbox.create(name);
  repo.commit("Start parser");
  repo.commit("Improve search", { file: "src/search.ts" });
  repo.write("notes.txt", "one\n");
  return repo;
}

async function open(page: Page, repo: Repo): Promise<void> {
  await page.request.post("/api/repositories", { data: { path: repo.path } });
  await expect(graph(page).locator("app-graph-row")).toHaveCount(3);
  await expect(page.getByTestId("sidebar-tree")).toBeAttached();
}

/** The diff of the file of the commit "Improve search", with the focus in it. */
async function openDiff(page: Page): Promise<void> {
  await graph(page).getByText("Improve search", { exact: true }).click();
  await page.getByTestId("file-entry").first().click();
  await expect(page.getByTestId("diff-view")).toContainText("Improve search");
  await page.locator(".diff-viewport").focus();
}

/** Drags from the middle of a handle to the x of the window. */
async function drag(page: Page, handle: ReturnType<typeof main>, to: number, release = true): Promise<void> {
  const box = (await handle.boundingBox())!;
  const y = box.y + 100;
  await page.mouse.move(box.x + box.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(to, y, { steps: 8 });
  if (release) await page.mouse.up();
}

test("the control of a panel collapses it to an edge, the main view takes the room, and both show their keys", async ({ signedIn: page }) => {
  await open(page, repository("control"));
  await expect(keycaps(sidebarButton(page))).toHaveAttribute("aria-label", words("B"));
  await expect(keycaps(detailsButton(page))).toHaveAttribute("aria-label", mac ? "Option+Command+B" : "Ctrl+Alt+B");
  await expect(sidebarButton(page)).toHaveAccessibleName("Sidebar");
  await expectState(page, true, true);
  const before = { main: await widthOf(page, main(page)), details: await widthOf(page, details(page)) };

  await sidebarButton(page).click();
  await expectState(page, false, true);
  await expect.poll(() => widthOf(page, main(page))).toBe(before.main + 280 - 6);
  expect(await widthOf(page, details(page))).toBe(before.details);
  await expect(sidebarEdge(page)).toBeVisible();
  expect((await sidebarEdge(page).boundingBox())!).toMatchObject({ x: 0, width: 6 });
  await expect(sidebarEdge(page)).toHaveAttribute("aria-valuetext", "Collapsed");

  await detailsButton(page).click();
  await expectState(page, false, false);
  // Both collapsed: the whole width between the two edges, and no scroll range of the window.
  const window = page.viewportSize()!.width;
  await expect.poll(() => widthOf(page, main(page))).toBe(window - 12);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(window);

  // The badges go with the setting that hides key hints; the buttons stay.
  await command(page, "Show or hide the key hints");
  await expect(keycaps(sidebarButton(page))).toHaveCount(0);
  await expect(sidebarButton(page)).toBeVisible();
});

test("a collapsed sidebar opens by its control, its command, its key and its edge, at the width and the place that it had", async ({ signedIn: page }) => {
  const repo = repository("open-again");
  for (let index = 0; index < 60; index++) repo.git("branch", `topic-${String(index).padStart(2, "0")}`);
  await open(page, repo);
  await sidebarEdge(page).focus();
  await page.keyboard.press("Shift+ArrowRight");
  await expect(sidebarEdge(page)).toHaveAttribute("aria-valuenow", "344");
  const tree = page.getByTestId("sidebar-tree");
  await tree.evaluate((element) => (element.scrollTop = 200));

  const ways: [string, () => Promise<unknown>][] = [
    ["control", () => sidebarButton(page).click()],
    ["command", () => command(page, "Show sidebar")],
    ["key", () => page.keyboard.press(keyOf("toggle-sidebar"))],
    ["edge", () => sidebarEdge(page).click()],
    ["drag of the edge", () => drag(page, sidebarEdge(page), 120)],
    ["key on the edge", () => sidebarEdge(page).press("ArrowRight")],
  ];
  for (const [way, use] of ways) {
    await page.keyboard.press(keyOf("toggle-sidebar"));
    await expectState(page, false, true);
    await use();
    await expectState(page, true, true);
    await expect(sidebarEdge(page), way).toHaveAttribute("aria-valuenow", "344");
    expect(await tree.evaluate((element) => element.scrollTop), way).toBe(200);
  }
});

test("collapsing the details panel keeps the diff, which gets the room", async ({ signedIn: page }) => {
  await open(page, repository("diff-room"));
  await openDiff(page);
  const before = await widthOf(page, page.getByTestId("diff-view"));
  await page.keyboard.press(keyOf("toggle-details"));
  await expectState(page, true, false);
  await expect(page.getByTestId("diff-view")).toContainText("Improve search");
  await expect.poll(() => widthOf(page, page.getByTestId("diff-view"))).toBe(before + 360 - 6);
});

test("the user's own key replaces the default, and the control and the shortcuts screen show it", async ({ signedIn: page, backend }) => {
  await open(page, repository("own-key"));
  writeFileSync(join(backend.dataDirectory, "keymap.json"), '{ "toggle-sidebar": "Mod+Shift+L" }');
  await command(page, "Reload key map");
  const own = mac ? "Shift+Command+L" : "Ctrl+Shift+L";
  await expect(keycaps(sidebarButton(page))).toHaveAttribute("aria-label", own);

  await page.keyboard.press("ControlOrMeta+Shift+L");
  await expectState(page, false, true);
  await page.keyboard.press(keyOf("toggle-sidebar"));
  await expectState(page, false, true);

  await page.keyboard.press(keyOf("shortcuts"));
  const row = page.getByRole("dialog").locator(".row, li", { hasText: "Collapse or show the sidebar" }).first();
  await expect(keycaps(row)).toHaveAttribute("aria-label", own);
});

test("one command collapses both for reading and brings back what was open", async ({ signedIn: page }) => {
  await open(page, repository("both"));
  await page.keyboard.press(keyOf("toggle-details"));
  await expectState(page, true, false);
  await page.keyboard.press(keyOf("toggle-panels"));
  await expectState(page, false, false);
  await page.keyboard.press(keyOf("toggle-panels"));
  await expectState(page, true, false);
  await command(page, "Collapse both panels");
  await expectState(page, false, false);
  await command(page, "Bring the panels back");
  await expectState(page, true, false);
});

test("dragging the border clearly past the smallest width collapses, and a small overshoot does not", async ({ signedIn: page }) => {
  await open(page, repository("drag"));
  // A little past the smallest width, which is 180: the handle shows nothing, and the sidebar stays.
  await drag(page, sidebarEdge(page), 130);
  await expect(sidebarEdge(page)).toHaveAttribute("aria-valuenow", "180");
  await expectState(page, true, true);

  await drag(page, sidebarEdge(page), 10, false);
  await expect(sidebarEdge(page)).toHaveClass(/will-collapse/);
  await expectState(page, true, true);
  await page.mouse.up();
  await expectState(page, false, true);
  await sidebarEdge(page).click();
  await expect(sidebarEdge(page)).toHaveAttribute("aria-valuenow", "180");

  const window = page.viewportSize()!.width;
  await drag(page, detailsEdge(page), window - 2);
  await expectState(page, true, false);
  await drag(page, detailsEdge(page), window - 200);
  await expectState(page, true, true);
  await expect(detailsEdge(page)).toHaveAttribute("aria-valuenow", "360");
});

test("the handle's keys collapse from the smallest width and open again", async ({ signedIn: page }) => {
  await open(page, repository("handle-keys"));
  for (const [edge, smaller, larger, smallest] of [[sidebarEdge(page), "ArrowLeft", "ArrowRight", "180"], [detailsEdge(page), "ArrowRight", "ArrowLeft", "260"]] as const) {
    await edge.focus();
    await page.keyboard.press("Home");
    await expect(edge).toHaveAttribute("aria-valuenow", smallest);
    await page.keyboard.press(smaller);
    await expect(edge).toHaveAttribute("aria-valuetext", "Collapsed");
    await expect(edge).toBeFocused();
    await page.keyboard.press(larger);
    await expect(edge).toHaveAttribute("aria-valuenow", smallest);
  }
});

test("the collapsed panels and their widths are there after a restart", async ({ browser }) => {
  const repo = repository("restart");
  const dataDirectory = sandbox.folder("restart-data");
  const launch = async () => {
    const running = await start(dataDirectory);
    const context = await browser.newContext({ baseURL: new URL(running.connectUrl).origin, viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await page.goto(running.connectUrl);
    return { page, end: async () => (await context.close(), await stop(running)) };
  };
  const saved = (page: Page) => page.request.get("/api/preferences").then((response) => response.json());

  let app = await launch();
  await open(app.page, repo);
  await detailsEdge(app.page).focus();
  await app.page.keyboard.press("ArrowLeft");
  await app.page.keyboard.press(keyOf("toggle-details"));
  await expect.poll(() => saved(app.page)).toMatchObject({ detailsCollapsed: true, sidebarCollapsed: false, detailsWidth: 376 });
  await app.end();

  app = await launch();
  await expectState(app.page, true, false);
  await detailsButton(app.page).click();
  await expect(detailsEdge(app.page)).toHaveAttribute("aria-valuenow", "376");
  await app.end();
});

test("the state is one for all tabs, and a fetch that brings branches opens nothing", async ({ signedIn: page }) => {
  const first = repository("tab-one");
  first.withRemote("tab-one-origin.git", "main");
  first.git("-C", "../tab-one-origin.git", "branch", "brought-by-fetch", "main");
  const second = repository("tab-two");
  await open(page, second);
  await open(page, first);
  await page.keyboard.press(keyOf("toggle-sidebar"));
  await page.getByTestId("tab").filter({ hasText: "tab-two" }).getByRole("tab").click();
  await expectState(page, false, true);
  await page.getByTestId("tab").filter({ hasText: "tab-one" }).getByRole("tab").click();

  await page.getByTestId("toolbar-fetch").click();
  await expect.poll(() => first.git("branch", "--remotes")).toContain("origin/brought-by-fetch");
  await expectState(page, false, true);
  await sidebarEdge(page).click();
  await expect(page.getByTestId("sidebar-tree")).toContainText("brought-by-fetch");
});

test("a command or a key that needs a collapsed panel opens it", async ({ signedIn: page }) => {
  await open(page, repository("needed"));
  await openDiff(page);
  await page.keyboard.press(keyOf("toggle-panels"));
  await page.keyboard.press(keyOf("panel-files"));
  await expectState(page, false, true);
  await expect(page.getByTestId("file-list")).toBeFocused();

  await page.keyboard.press(keyOf("toggle-details"));
  await page.keyboard.press(keyOf("panel-sidebar"));
  await expectState(page, true, false);
  await expect(page.getByTestId("sidebar-tree")).toBeFocused();

  // The key of commit goes to the message.
  await page.keyboard.press(keyOf("commit"));
  await expectState(page, true, true);
  await expect(page.getByTestId("commit-summary")).toBeFocused();

  await page.keyboard.press(keyOf("toggle-details"));
  await command(page, "Go to the commit message");
  await expectState(page, true, true);
  await expect(page.getByTestId("commit-summary")).toBeFocused();

  await graph(page).getByText("Improve search", { exact: true }).click();
  await page.keyboard.press(keyOf("toggle-details"));
  await graph(page).focus();
  await page.keyboard.press("Enter");
  await expectState(page, true, true);
  await expect(page.getByTestId("file-list")).toBeFocused();
});

test("Go back from a diff and Go to the uncommitted changes open the details panel", async ({ signedIn: page }) => {
  await open(page, repository("back-and-uncommitted"));
  const list = page.getByTestId("file-list");
  for (const way of [() => page.keyboard.press("Escape"), () => page.keyboard.press("ArrowLeft"), () => command(page, "Go back")]) {
    await openDiff(page);
    await page.keyboard.press(keyOf("toggle-details"));
    await expectState(page, true, false);
    await way();
    await expectState(page, true, true);
    await expect(list).toBeFocused();
    await expect(page.getByTestId("diff-view")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("diff-view")).toBeHidden();
  }

  for (const way of [() => page.keyboard.press(keyOf("go-uncommitted")), () => command(page, "Go to the uncommitted changes")]) {
    await graph(page).getByText("Improve search", { exact: true }).click();
    await page.keyboard.press(keyOf("toggle-details"));
    await way();
    await expectState(page, true, true);
    await expect(list).toBeFocused();
    await expect(page.getByTestId("diff-view")).toContainText("one");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("diff-view")).toBeHidden();
  }
});

test("the focus leaves a panel that collapses, and Tab does not go back into it", async ({ signedIn: page }) => {
  await open(page, repository("focus"));
  const tree = page.getByTestId("sidebar-tree");
  await tree.focus();
  await page.keyboard.press(keyOf("toggle-sidebar"));
  await expectState(page, false, true);
  await expect(graph(page)).toBeFocused();
  for (let index = 0; index < 25; index++) {
    await page.keyboard.press(focusKeys.next);
    expect(await focusIn(page)).not.toBe("app-sidebar");
  }

  // By the command panel, which has the focus while the command runs: it would give it back to the collapsed panel.
  await page.keyboard.press(keyOf("toggle-sidebar"));
  await tree.focus();
  await command(page, "Collapse sidebar");
  await expectState(page, false, true);
  await expect(graph(page)).toBeFocused();

  // By the control, which leaves the focus where it was.
  await page.getByTestId("file-entry").first().or(graph(page)).first().focus();
  await detailsButton(page).click();
  await expect(graph(page)).toBeFocused();
});

test("the keys for the next panel skip a collapsed one", async ({ signedIn: page }) => {
  await open(page, repository("next-panel"));
  await page.keyboard.press(keyOf("toggle-sidebar"));
  await page.getByRole("tab", { selected: true }).focus();
  await page.keyboard.press(keyOf("panel-next"));
  await expect.poll(() => focusIn(page)).toBe("app-repo-toolbar");
  await expectState(page, false, true);
});

test("the mascot is gone with the sidebar and comes back in his current state", async ({ openApp }) => {
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  const page = await openApp(async (page) => {
    await page.route(/\/api\/repositories\/[^/]+\/search/, async (route) => {
      await held;
      await route.continue();
    });
  });
  await open(page, repository("mascot"));
  const home = page.getByTestId("mascot-home");
  const mascot = page.getByTestId("mascot");
  await expect(mascot).toHaveAttribute("data-pose", "resting");
  await sidebarButton(page).click();
  await expect(home).toBeHidden();
  await expect(mascot).toBeHidden();
  await expect(page.getByTestId("status")).toBeVisible();
  try {
    await page.keyboard.press(keyOf("find"));
    await page.getByTestId("search-input").fill("parser");
    await expect(mascot).toHaveAttribute("data-pose", "searching");
    await expect(mascot).toBeHidden();
    await sidebarButton(page).click();
    await expect(mascot).toBeVisible();
    await expect(mascot).toHaveAttribute("data-pose", "searching");
    await expect(home).toBeVisible();
  } finally {
    release();
  }
});
