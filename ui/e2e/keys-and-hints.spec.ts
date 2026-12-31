import type { Locator, Page } from "@playwright/test";
import { test, expect, focusKeys } from "./app";
import { Sandbox } from "./repository";

const sandbox = new Sandbox();
test.afterAll(async () => sandbox.dispose());

const mac = process.platform === "darwin";
const main = mac ? "Meta" : "Control";
const graph = (page: Page) => page.getByTestId("graph");
const list = (page: Page) => page.getByTestId("file-list");
const summary = (page: Page) => page.getByTestId("commit-summary");
const pressed = (page: Page, mode: string) => expect(page.getByTestId(`mode-${mode}`)).toHaveAttribute("aria-pressed", "true");
const lit = (page: Page) => page.locator("app-keys.lit");
/** The hints of Escape and Enter that a button of a dialog shows now. */
const hints = (button: Locator) => button.locator("app-dialog-keys app-keys:visible");
const expectHints = async (button: Locator, ...keys: string[]) => {
  await expect(hints(button)).toHaveCount(keys.length);
  for (const [at, key] of keys.entries()) await expect(hints(button).nth(at)).toHaveAttribute("aria-label", key);
};

async function open(page: Page, name: string) {
  const repo = sandbox.create(name);
  repo.write("openspec/changes/add-search/proposal.md", "# Add search\n");
  repo.write("src/start.txt", "start\n");
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Start parser");
  repo.withRemote(`${name}-origin.git`, "main");
  repo.write("first.txt", "first\n");
  repo.write("second.txt", "second\n");
  await page.request.post("/api/repositories", { data: { path: repo.path } });
  await expect(graph(page).locator("app-graph-row")).toHaveCount(2);
  await expect(page.getByTestId("toolbar-stash")).toHaveAttribute("aria-disabled", "false");
}

test("T, O and L switch the file list from the whole window, and not from a text field", async ({ signedIn: page }) => {
  await open(page, "modes");
  // From the graph, with a commit chosen: the focus stays there.
  await graph(page).locator("app-graph-row").last().click();
  await expect(page.getByTestId("mode-all")).toBeVisible();
  await page.keyboard.press("Alt+2");
  const focused = await page.evaluateHandle(() => document.activeElement);
  const stays = () => expect.poll(() => focused.evaluate((element) => element === document.activeElement && !!element?.closest('app-graph-view, [data-testid="graph"]'))).toBe(true);
  await stays();
  await page.keyboard.press("l");
  await pressed(page, "all");
  await stays();
  await page.keyboard.press("o");
  await pressed(page, "openspec");
  await page.keyboard.press("l");
  await page.keyboard.press("t");
  await pressed(page, "path");
  await stays();

  // A collapsed details panel opens.
  await page.keyboard.press("ControlOrMeta+Alt+b");
  await expect(page.getByTestId("toggle-details")).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("l");
  await expect(page.getByTestId("toggle-details")).toHaveAttribute("aria-pressed", "true");
  await pressed(page, "all");

  // In the commit message the letters are text.
  await page.keyboard.press(mac ? "Meta+0" : "Control+Backquote");
  await expect(page.getByTestId("commit-box")).toBeVisible();
  await summary(page).click();
  await page.keyboard.type("tool");
  await expect(summary(page)).toHaveValue("tool");
  await pressed(page, "all");
});

test("the hints of a held modifier light up without moving anything", async ({ signedIn: page }) => {
  await open(page, "held");
  await page.keyboard.press(mac ? "Meta+0" : "Control+Backquote");
  await list(page).getByText("first.txt").click();
  await expect(page.getByTestId("diff-path")).toHaveText("first.txt");
  const fetch = page.getByTestId("toolbar-fetch").locator("app-keys");
  const file = page.locator('app-key-hint[data-command="next-file"] app-keys');
  const places = () => Promise.all([fetch, file, page.getByTestId("toolbar-fetch"), page.getByTestId("commit-key"), page.getByTestId("commit-button")].map((found) => found.boundingBox()));
  await expect(lit(page)).toHaveCount(0);
  const before = await places();

  await page.keyboard.down(main);
  await expect(fetch).toHaveClass(/\blit\b/);
  await expect(page.getByTestId("commit-key")).toHaveClass(/\blit\b/);
  await expect(page.getByTestId("commands").locator("app-keys")).toHaveClass(/\blit\b/);
  await expect(file).not.toHaveClass(/\blit\b/);
  expect(await places()).toEqual(before);
  await page.keyboard.up(main);
  await expect(lit(page)).toHaveCount(0);

  await page.keyboard.down("Alt");
  await expect(file).toHaveClass(/\blit\b/);
  await expect(fetch).not.toHaveClass(/\blit\b/);
  // The window loses the focus with the key held.
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(lit(page)).toHaveCount(0);
  await page.keyboard.up("Alt");

  await summary(page).click();
  await page.keyboard.down("Shift");
  await expect(lit(page)).toHaveCount(0);
  await page.keyboard.press("A");
  await page.keyboard.up("Shift");
  await expect(summary(page)).toHaveValue("A");
});

test("the buttons of dialogs show Escape and Enter, which follows the focus", async ({ signedIn: page }) => {
  await open(page, "dialogs");
  const dialog = page.getByRole("dialog");
  await page.keyboard.press("ControlOrMeta+w");
  await expectHints(dialog.getByRole("button", { name: "Cancel", exact: true }), "Esc");
  await expectHints(dialog.getByRole("button", { name: "Close tab", exact: true }), "Enter");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  // A question that loses work.
  await page.keyboard.press(mac ? "Meta+0" : "Control+Backquote");
  await list(page).getByText("first.txt").click();
  await expect(page.getByTestId("diff-path")).toHaveText("first.txt");
  await expect(list(page)).toBeFocused();
  await page.keyboard.press(mac ? "Backspace" : "Delete");
  const cancel = page.getByTestId("confirmation-cancel");
  const confirm = page.getByTestId("confirmation-confirm");
  await expect(cancel).toBeFocused();
  await expectHints(cancel, "Esc", "Enter");
  await expectHints(confirm);
  const sizes = () => Promise.all([cancel.boundingBox(), confirm.boundingBox()]);
  const before = await sizes();
  await page.keyboard.press(focusKeys.next);
  await expect(confirm).toBeFocused();
  await expectHints(confirm, "Enter");
  await expectHints(cancel, "Esc");
  expect(await sizes()).toEqual(before);
  await page.keyboard.press("Escape");

  // A prompt, from its name field: the button that confirms, once it can be pressed.
  await page.keyboard.press("ControlOrMeta+g");
  await page.keyboard.press("b");
  await expect(page.getByTestId("prompt-name")).toBeFocused();
  await expectHints(page.getByTestId("prompt-confirm"));
  await page.keyboard.type("feature");
  await expect(page.getByTestId("prompt-confirm")).toBeEnabled();
  await expectHints(page.getByTestId("prompt-confirm"), "Enter");
  await expectHints(page.getByTestId("prompt-cancel"), "Esc");
  await page.keyboard.press("Escape");

  // The small buttons of the shortcuts screen carry it over their corner.
  await page.keyboard.press("F1");
  const layout = dialog.getByRole("button", { name: "Default", exact: true });
  const width = (await layout.boundingBox())!.width;
  await layout.focus();
  await expectHints(layout, "Enter");
  expect((await layout.boundingBox())!.width).toBe(width);
});
