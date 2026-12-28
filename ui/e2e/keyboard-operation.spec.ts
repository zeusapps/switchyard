import type { Page } from "@playwright/test";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "./app";
import { Sandbox } from "./repository";

const sandbox = new Sandbox();
test.afterAll(async () => sandbox.dispose());
// The key file is in the backend's data folder, which lives as long as the worker.
test.afterEach(({ backend }) => rmSync(join(backend.dataDirectory, "keymap.json"), { force: true }));

const graph = (page: Page) => page.getByTestId("graph");
const dialog = (page: Page) => page.getByRole("dialog");
const input = (page: Page) => page.getByRole("combobox");
const strip = (page: Page) => page.getByTestId("series-strip");
const badge = (page: Page, testid: string) => page.getByTestId(testid).locator("app-key-hint");
const command = async (page: Page, title: string) => {
  await page.keyboard.press("ControlOrMeta+p");
  await input(page).fill(title);
  await input(page).press("Enter");
};
/** The signs that the app writes: macOS in WebKit on a Mac has its own. */
const mac = process.platform === "darwin";
const series = (second: string) => (mac ? `⌘G ${second}` : `Ctrl+G ${second}`);
const chord = (name: string) => (mac ? `⌘${name}` : `Ctrl+${name}`);
/** The direct key of a panel: Alt with a digit, Cmd with it on a Mac. */
const panel = (digit: number) => `${mac ? "Meta" : "Alt"}+${digit}`;

async function open(page: Page, name: string) {
  const repo = sandbox.create(name);
  repo.commit("Start parser");
  repo.commit("Improve search", { file: "src/search.ts" });
  repo.write("notes.txt", "one\n");
  await page.request.post("/api/repositories", { data: { path: repo.path } });
  await expect(graph(page).locator("app-graph-row")).toHaveCount(3);
  return repo;
}

test("the keys that worked before still run their commands", async ({ signedIn: page }) => {
  await open(page, "old-keys");
  await page.keyboard.press("ControlOrMeta+p");
  await expect(input(page)).toBeFocused();
  await page.keyboard.press("ControlOrMeta+p");
  await expect(dialog(page)).toBeHidden();
  await page.keyboard.press("ControlOrMeta+f");
  await expect(page.getByTestId("search-input")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("search-input")).toBeHidden();
  await graph(page).getByText("Improve search", { exact: true }).click();
  await page.getByTestId("file-entry").first().click();
  await expect(page.getByTestId("diff-view")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("diff-view")).toBeHidden();
  await page.keyboard.press("ControlOrMeta+w");
  await expect(dialog(page)).toContainText("Close");
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();
});

test("the git series shows its strip, takes the second key with the modifier held, and ends with a click", async ({ signedIn: page }) => {
  const repo = await open(page, "series");
  await page.keyboard.press("ControlOrMeta+g");
  await expect(strip(page)).toContainText("Push");
  await page.getByTestId("app-name").click();
  await expect(strip(page)).toBeHidden();
  await page.keyboard.press("h");
  expect(repo.git("stash", "list")).toBe("");

  await page.keyboard.press("ControlOrMeta+g");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(strip(page)).toBeHidden();

  await page.keyboard.press("ControlOrMeta+g");
  await page.keyboard.press("ControlOrMeta+h");
  await expect(strip(page)).toBeHidden();
  await expect.poll(() => repo.git("stash", "list")).toContain("stash@{0}");
});

test("buttons, menus and the command panel show the keys, and the badges can be turned off", async ({ signedIn: page }) => {
  await open(page, "texts");
  await expect(badge(page, "toolbar-fetch")).toHaveAttribute("data-key", series("F"));
  await expect(badge(page, "toolbar-push")).toHaveAttribute("data-key", series("P"));
  await expect(badge(page, "toolbar-pop")).toHaveAttribute("data-key", series("U"));
  await expect(page.getByRole("button", { name: "Fetch", exact: true })).toBeVisible();

  // The badges cost no height, and the toolbar stays on one line at the usual widths.
  const height = () => page.getByTestId("repo-toolbar").evaluate((element) => element.getBoundingClientRect().height);
  for (const width of [1920, 1440, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(height).toBeLessThanOrEqual(42);
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.getByTestId("tab").click({ button: "right" });
  const close = page.getByRole("menuitem", { name: "Close tab", exact: true });
  await expect(close.locator(".menu-key")).toHaveAttribute("data-key", chord("W"));
  await page.keyboard.press("Escape");

  await page.keyboard.press("ControlOrMeta+p");
  await input(page).fill("Find commits");
  await expect(dialog(page).getByRole("option").first().locator("kbd")).toHaveText(chord("F"));
  await page.keyboard.press("Escape");

  await page.getByTestId("file-entry").first().or(graph(page).locator("app-graph-row").first()).first().click();
  await expect(badge(page, "stage-all")).toHaveAttribute("data-key", mac ? "⇧⌘S" : "Ctrl+Shift+S");
  await page.getByTestId("file-entry").first().click();
  await expect(badge(page, "close-diff")).toHaveAttribute("data-key", "Esc");

  await command(page, "Show or hide the key hints");
  await expect(page.locator("app-key-hint:visible")).toHaveCount(0);
  await expect(page.getByTestId("commit-key")).toHaveCount(0);
  await page.getByTestId("tab").click({ button: "right" });
  await expect(close.locator(".menu-key")).toHaveAttribute("data-key", chord("W"));
});

test("typing in the commit message runs no command", async ({ signedIn: page }) => {
  await open(page, "typing");
  await graph(page).locator("app-graph-row").first().click();
  const summary = page.getByTestId("commit-summary");
  await summary.click();
  await summary.pressSequentially("fvtm 1234 [x] ?/`");
  await expect(summary).toHaveValue("fvtm 1234 [x] ?/`");
  await expect(dialog(page)).toBeHidden();
  await expect(strip(page)).toBeHidden();
});

test("a key changed in the key file applies after a reload, and a faulty entry is named", async ({ signedIn: page, backend }) => {
  await open(page, "key-file");
  writeFileSync(join(backend.dataDirectory, "keymap.json"), '{ "find": "Mod+Shift+K", "no-such-command": "Mod+J" }');
  await command(page, "Reload key map");
  const notice = page.getByTestId("key-file-notice");
  await expect(notice).toContainText("no-such-command: there is no such command.");
  await notice.getByRole("button", { name: "Dismiss" }).click();
  await expect(notice).toBeHidden();

  await page.keyboard.press("ControlOrMeta+f");
  await expect(page.getByTestId("search-input")).toBeHidden();
  await page.keyboard.press("ControlOrMeta+Shift+k");
  await expect(page.getByTestId("search-input")).toBeFocused();
  await page.keyboard.press("F1");
  await expect(page.locator('[data-testid="shortcut"][data-command="find"] kbd')).toHaveText(mac ? "⇧⌘K" : "Ctrl+Shift+K");
  await page.keyboard.press("Escape");

  // Read at the start too.
  await page.reload();
  await expect(notice).toContainText("no-such-command");
});

test("Open key file makes a file that changes no key until a line is taken in, and leaves an existing one alone", async ({ signedIn: page, backend }) => {
  await expect(page.getByTestId("commands")).toBeVisible();
  await open(page, "new-key-file");
  const file = join(backend.dataDirectory, "keymap.json");
  expect(existsSync(file)).toBe(false);
  await command(page, "Open key file");
  await expect.poll(() => existsSync(file)).toBe(true);
  const made = readFileSync(file, "utf8");
  expect(made).toContain('  // "find": "Mod+F",');
  expect(made).toContain('  // "go-in": ["Right", "Enter"],');
  await command(page, "Reload key map");
  await expect(page.getByRole("status").filter({ hasText: "The key map was read again." })).toBeVisible();
  await expect(page.getByTestId("key-file-notice")).toBeHidden();
  await page.keyboard.press("ControlOrMeta+f");
  await expect(page.getByTestId("search-input")).toBeFocused();
  await page.keyboard.press("Escape");

  writeFileSync(file, made.replace('// "find": "Mod+F",', '"find": "Mod+Shift+K",'));
  await command(page, "Reload key map");
  await expect(page.getByTestId("key-file-notice")).toBeHidden();
  await page.keyboard.press("ControlOrMeta+Shift+k");
  await expect(page.getByTestId("search-input")).toBeFocused();

  writeFileSync(file, '{ "open": "Mod+Shift+O" }');
  const opened = page.waitForResponse((response) => response.url().endsWith("/api/keymap/open"));
  await command(page, "Open key file");
  await opened;
  expect(readFileSync(file, "utf8")).toBe('{ "open": "Mod+Shift+O" }');
});

test("the shortcuts screen opens from the command panel and by its keys, filters and closes", async ({ signedIn: page }) => {
  await expect(page.getByTestId("commands")).toBeVisible();
  await command(page, "keys");
  await expect(dialog(page).getByRole("heading", { name: "Keyboard shortcuts" })).toBeVisible();
  const filter = page.getByRole("textbox", { name: "Filter shortcuts" });
  await expect(filter).toBeFocused();
  await expect(page.getByTestId("shortcut-step")).toHaveCount(6);
  await filter.fill("stash");
  await expect(page.getByTestId("shortcut")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();
  for (const key of ["ControlOrMeta+/", "F1"]) {
    await page.keyboard.press(key);
    await expect(filter).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
  }
});

const focused = (page: Page) => page.locator(":focus");
const chosen = (page: Page) => page.locator('[data-testid="file-list"] .row.chosen [data-testid="file-name"]');

/** Two commits, the second with two files, and two files that are not committed yet, the first of them in a folder. */
async function openTwoFiles(page: Page, name: string) {
  const repo = sandbox.create(name);
  repo.commit("Start parser", { file: "start.txt" });
  repo.write("one.txt", "one\n");
  repo.write("two.txt", "two\n");
  repo.git("add", "-A");
  repo.git("commit", "-m", "Add two files");
  repo.write("first.txt", "first\n");
  repo.write("second.txt", "second\n");
  await page.request.post("/api/repositories", { data: { path: repo.path } });
  await expect(graph(page).locator("app-graph-row")).toHaveCount(3);
  return repo;
}

test("Stage all and Unstage all show their badges at the default width of the details panel", async ({ signedIn: page }) => {
  const repo = await openTwoFiles(page, "badges");
  repo.write("staged.txt", "x\n");
  repo.git("add", "staged.txt");
  await page.keyboard.press("ControlOrMeta+" + (mac ? "0" : "Backquote"));
  await expect(page.getByTestId("file-entry")).toHaveCount(3);
  for (const id of ["stage-all", "unstage-all"]) {
    await expect(badge(page, id)).toBeVisible();
    // The badge is whole and inside its row.
    expect(await badge(page, id).evaluate((element) => element.scrollWidth <= element.clientWidth && element.getBoundingClientRect().right <= element.closest(".row")!.getBoundingClientRect().right)).toBe(true);
  }
});

test("the changes are reached, read by arrows, and left again by keys alone", async ({ signedIn: page }) => {
  await openTwoFiles(page, "read");
  await page.keyboard.press("ControlOrMeta+" + (mac ? "0" : "Backquote"));
  await expect(page.getByTestId("file-list")).toBeFocused();
  await expect(chosen(page)).toHaveText("first.txt");
  await expect(page.getByTestId("diff-view")).toContainText("first");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("diff-path")).toHaveText("second.txt");
  await expect(page.getByTestId("file-list")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("diff-viewport")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByTestId("file-list")).toBeFocused();
  await expect(page.getByTestId("diff-view")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("diff-viewport")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("file-list")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(graph(page)).toBeFocused();
  await expect(page.getByTestId("diff-view")).toBeHidden();

  // In twice and back twice from a commit.
  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("subject")).toHaveText("Add two files");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("file-list")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("diff-path")).toHaveText("two.txt");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("diff-viewport")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(chosen(page)).toHaveText("two.txt");
  await expect(page.getByTestId("file-list")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(graph(page)).toBeFocused();
  await expect(page.getByTestId("subject")).toHaveText("Add two files");
});

test("the panel keys go around the window and come back to the same entry", async ({ signedIn: page }) => {
  await openTwoFiles(page, "panels");
  await graph(page).locator("app-graph-row").first().click();
  await expect(page.getByTestId("file-entry")).toHaveCount(2);
  await graph(page).focus();
  const inside = () => page.evaluate(() => document.activeElement?.getAttribute("data-testid") ?? document.activeElement?.textContent?.trim());
  const walked: (string | null | undefined)[] = [];
  for (let step = 0; step < 6; step++) {
    const before = await inside();
    await page.keyboard.press("F6");
    await expect.poll(inside).not.toBe(before);
    walked.push(await inside());
  }
  expect(walked).toEqual(["file-list", "commit-summary", expect.stringContaining("panels"), "sidebar-tree", "toolbar-fetch", "graph"]);
  await page.keyboard.press("Shift+F6");
  await expect(page.getByTestId("toolbar-fetch")).toBeFocused();

  // The sidebar's branch is kept, and the ring shows also after a click.
  await page.keyboard.press(panel(1));
  await expect(page.getByTestId("sidebar-tree")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  const branch = await page.getByTestId("sidebar-tree").getAttribute("aria-activedescendant");
  await page.getByTestId("app-name").click();
  await page.keyboard.press(panel(3));
  await expect(page.getByTestId("file-list")).toBeFocused();
  expect(await focused(page).evaluate((element) => element.matches(":focus-visible"))).toBe(true);
  await page.keyboard.press(panel(1));
  await expect(page.getByTestId("sidebar-tree")).toBeFocused();
  await expect(page.getByTestId("sidebar-tree")).toHaveAttribute("aria-activedescendant", branch!);
  await page.keyboard.press(panel(4));
  await expect(page.getByTestId("commit-summary")).toBeFocused();
  await page.keyboard.press(panel(2));
  await expect(graph(page)).toBeFocused();

  // The key and the walk go to the tree and never to the raccoon at its foot, also after he or the filter had the focus.
  const tree = page.getByTestId("sidebar-tree");
  await page.getByTestId("sidebar-filter").focus();
  await page.keyboard.press(panel(2));
  await expect(graph(page)).toBeFocused();
  await page.keyboard.press(panel(1));
  await expect(tree).toBeFocused();
  await page.getByTestId("mascot").focus();
  await page.keyboard.press(panel(1));
  await expect(tree).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(tree).not.toHaveAttribute("aria-activedescendant", branch!);
  await page.getByTestId("mascot").focus();
  await page.keyboard.press(panel(2));
  // Back from the graph: the toolbar, then the sidebar.
  await page.keyboard.press("Shift+F6");
  await page.keyboard.press("Shift+F6");
  await expect(tree).toBeFocused();
  // In a text field too.
  await page.getByTestId("sidebar-filter").focus();
  await page.keyboard.press(panel(3));
  await expect(page.getByTestId("file-list")).toBeFocused();

  // From the command panel too, which names the key.
  await page.keyboard.press("ControlOrMeta+p");
  await input(page).fill("Go to the sidebar");
  await expect(dialog(page).getByRole("option").first().locator("kbd")).toHaveText(mac ? "⌘1" : "Alt+1");
  await input(page).press("Enter");
  await expect(tree).toBeFocused();
});

test("the tab bar and the toolbar are one Tab stop each with arrows inside, and so is a menu's row of colors", async ({ signedIn: page }) => {
  await openTwoFiles(page, "row-first");
  await openTwoFiles(page, "row-second");
  const tabs = page.getByRole("tab");
  await tabs.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.nth(1)).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(page.getByTestId("color-themes")).toBeFocused();
  await page.keyboard.press("Home");
  await expect(tabs.first()).toBeFocused();
  await page.keyboard.press("Tab");
  expect(await focused(page).evaluate((element) => !!element.closest("app-tab-bar"))).toBe(false);

  await page.getByTestId("toolbar-fetch").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("toolbar-pull")).toBeFocused();
  await page.keyboard.press("End");
  await expect(page.getByTestId("toolbar-pop")).toBeFocused();
  await page.keyboard.press("Tab");
  expect(await focused(page).evaluate((element) => !!element.closest("app-repo-toolbar"))).toBe(false);

  await tabs.first().click({ button: "right" });
  const colors = page.locator(".swatch");
  await expect(colors.first()).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(colors.nth(1)).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(colors.last()).toBeFocused();
});

test("Escape in a text field stays the field's own", async ({ signedIn: page }) => {
  await openTwoFiles(page, "escape");
  await page.keyboard.press("ControlOrMeta+" + (mac ? "0" : "Backquote"));
  await expect(page.getByTestId("diff-view")).toBeVisible();
  for (const field of ["commit-summary", "commit-description"]) {
    await page.getByTestId(field).click();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId(field)).toBeFocused();
    await expect(page.getByTestId("diff-view")).toBeVisible();
  }
});

test("after keys, a click in the middle of the cursor's row chooses the file and writes nothing, at every width", async ({ signedIn: page }) => {
  const repo = await openTwoFiles(page, "middle");
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && /\/(stage|unstage|discard)$/.test(request.url())) writes.push(request.url());
  });
  const cursor = page.locator('[data-testid="file-list"] .row.cursor');
  const handle = page.getByRole("separator", { name: "Resize details panel" });
  // The default panels at three widths of the window, then a window that gets narrow after the arrows, then the narrowest details
  // panel. At 960 px the buttons with their badges would start less than a pixel right of the middle: the click is there and half a
  // pixel right of it. The last number is how far right of the middle the click is.
  for (const [width, narrow, resizedTo, right = 0] of [
    [1100, false],
    [1440, false],
    [1920, false],
    [1440, false, 900],
    [1440, false, 960],
    [1440, false, 960, 0.5],
    [1440, true],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    if (narrow) {
      await handle.focus();
      await page.keyboard.press("Home");
      await expect(handle).toHaveAttribute("aria-valuenow", (await handle.getAttribute("aria-valuemin"))!);
    }
    await page.keyboard.press("ControlOrMeta+" + (mac ? "0" : "Backquote"));
    await expect(page.getByTestId("file-list")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowUp");
    await expect(cursor.getByTestId("file-name")).toHaveText("first.txt");
    await expect(page.getByTestId("diff-path")).toHaveText("first.txt");
    await expect(cursor.getByTestId("stage-file")).toBeVisible();
    // The badges show at the default panel width, and not in the narrowest panel.
    await expect(cursor.locator(".actions app-key-hint:visible")).toHaveCount(narrow ? 0 : 2);
    // No key after this: the width alone decides about the badges.
    if (resizedTo) await page.setViewportSize({ width: resizedTo, height: 900 });
    if (resizedTo === 900) await expect(cursor.locator(".actions app-key-hint:visible")).toHaveCount(0);
    const row = (await cursor.boundingBox())!;
    const actions = (await cursor.locator(".actions").boundingBox())!;
    expect(actions.x).toBeGreaterThan(row.x + row.width / 2);
    await page.mouse.click(row.x + row.width / 2 + right, row.y + row.height / 2);
    await expect(chosen(page)).toHaveText("first.txt");
    await page.waitForTimeout(300);
    expect(writes).toEqual([]);
    expect(repo.git("--no-optional-locks", "diff", "--cached", "--name-only")).toBe("");
    await page.mouse.move(0, 0);
  }
});

test("after keys, a press of the mouse on a button of the cursor's row lands: the badges move nothing", async ({ signedIn: page }) => {
  const repo = await openTwoFiles(page, "press-after-keys");
  repo.write("third.txt", "third\n");
  await page.keyboard.press("ControlOrMeta+" + (mac ? "0" : "Backquote"));
  await expect(page.getByTestId("file-entry")).toHaveCount(3);
  const staged = () => repo.git("--no-optional-locks", "diff", "--cached", "--name-only").split("\n").filter(Boolean);
  const cursor = page.locator('[data-testid="file-list"] .row.cursor');
  // Near the left edge of the button, then in its middle.
  for (const [at, part] of [["first.txt", 0.05], ["second.txt", 0.5]] as const) {
    // Both arrows: the list has had a key, and the cursor is back where it was.
    await page.getByTestId("file-list").focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowUp");
    await expect(cursor.getByTestId("file-name")).toHaveText(at);
    await expect(cursor.getByTestId("stage-file").locator("app-key-hint")).toBeVisible();
    const box = (await cursor.getByTestId("stage-file").boundingBox())!;
    await page.mouse.move(box.x + box.width * part, box.y + box.height / 2);
    await page.mouse.down();
    expect(await cursor.getByTestId("stage-file").boundingBox()).toEqual(box);
    await page.mouse.up();
    await expect.poll(staged).toContain(at);
    await page.mouse.move(0, 0);
    // The next round goes on from the list as it is after the write. The two lists are read apart: the staged one can show the
    // file while the unstaged one still does, and that row goes away under a press.
    await expect(page.getByTestId("unstage-file")).toHaveCount(staged().length);
    await expect(page.getByTestId("file-entry")).toHaveCount(3);
  }
});
