import type { Page } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, expect, keycaps, start, stop } from "./app";
import { sidebarRow } from "./branches";
import { Sandbox, removeFolder } from "./repository";

const sandbox = new Sandbox();
test.afterAll(async () => sandbox.dispose());

const graph = (page: Page) => page.getByTestId("graph");
const dialog = (page: Page) => page.getByRole("dialog");
const input = (page: Page) => page.getByRole("combobox");
const badge = (page: Page, testid: string) => page.getByTestId(testid).locator("app-key-hint");
const option = (page: Page, title: string) => dialog(page).getByRole("option", { name: title });
const row = (page: Page, command: string) => keycaps(page.locator(`[data-testid="shortcut"][data-command="${command}"]`));
const mac = process.platform === "darwin";
const chord = (name: string) => (mac ? `Command+${name}` : `Ctrl+${name}`);
const atCursor = (page: Page) => page.locator('[data-testid="diff-viewport"] .cursor-line').first();
const changes = "ControlOrMeta+" + (mac ? "0" : "Backquote");
const saved = async (page: Page) => ((await (await page.request.get(new URL("/api/preferences", page.url()).href)).json()) as { keyLayout: string }).keyLayout;

async function open(page: Page, name: string) {
  const repo = sandbox.create(name);
  repo.commit("Start parser", { file: "start.txt" });
  repo.withRemote(`${name}-origin.git`, "main");
  repo.write("first.txt", "first\n");
  repo.write("second.txt", "second\n");
  await page.request.post("/api/repositories", { data: { path: repo.path } });
  await expect(graph(page).locator("app-graph-row")).toHaveCount(2);
  // The git commands are offered once the repository is read.
  await expect(page.getByTestId("toolbar-stash")).toHaveAttribute("aria-disabled", "false");
}

async function choices(page: Page) {
  await page.keyboard.press("ControlOrMeta+p");
  await input(page).fill("Choose the key layout");
  await input(page).press("Enter");
  await expect(dialog(page).getByRole("heading", { name: "Key layout" })).toBeVisible();
}

test("the command panel switches the layout without a key file, and back", async ({ signedIn: page }) => {
  await open(page, "switch");
  await choices(page);
  await expect(dialog(page).getByRole("option")).toHaveText([/Default.*Current/, /Left hand \(WASD\)/]);
  await expect(option(page, "Default")).toHaveAttribute("aria-selected", "true");
  await option(page, "Left hand").click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByTestId("key-file-notice")).toBeHidden();

  await expect(keycaps(badge(page, "toolbar-fetch"))).toHaveAttribute("aria-label", "G F");
  // A menu shows the key of the layout too.
  await sidebarRow(page, "local", "main").click({ button: "right" });
  await expect(keycaps(page.getByRole("menuitem", { name: "Pull", exact: true }))).toHaveAttribute("aria-label", "G D");
  await page.keyboard.press("Escape");

  await page.keyboard.press(changes);
  await expect(page.getByTestId("diff-path")).toHaveText("first.txt");
  // A step goes on from the change at the cursor, which stands once a file is read by its key.
  await page.keyboard.press("e");
  await expect(page.getByTestId("diff-path")).toHaveText("second.txt");
  await page.keyboard.press("q");
  await expect(atCursor(page)).toContainText("first");
  await page.keyboard.press("s");
  await expect(page.getByTestId("diff-path")).toHaveText("second.txt");
  await expect(atCursor(page)).toContainText("second");
  await page.keyboard.press("w");
  await expect(page.getByTestId("diff-path")).toHaveText("first.txt");

  await choices(page);
  await expect(option(page, "Left hand")).toContainText("Current");
  await expect(option(page, "Left hand")).toHaveAttribute("aria-selected", "true");
  await option(page, "Default").click();
  await expect(keycaps(badge(page, "toolbar-fetch"))).toHaveAttribute("aria-label", chord("G F"));
  await expect(page.getByTestId("diff-path")).toHaveText("first.txt");
  await page.keyboard.press("s");
  await page.keyboard.press("F1");
  await expect(row(page, "next-change")).toHaveAttribute("aria-label", chord("Down"));
  await page.keyboard.press("Escape");
  // The S did nothing.
  await expect(page.getByTestId("diff-path")).toHaveText("first.txt");
});

test("the shortcuts screen changes the layout and hides the key hints", async ({ signedIn: page }) => {
  await open(page, "screen");
  await page.keyboard.press("F1");
  await expect(page.getByRole("textbox", { name: "Filter shortcuts" })).toBeFocused();
  const layouts = dialog(page).getByRole("group", { name: "Key layout" });
  await expect(layouts.getByRole("button", { name: "Default" })).toHaveAttribute("aria-pressed", "true");
  await layouts.getByRole("button", { name: "Left hand (WASD)" }).click();
  await expect(layouts.getByRole("button", { name: "Left hand (WASD)" })).toHaveAttribute("aria-pressed", "true");
  await expect(row(page, "next-change").first()).toHaveAttribute("aria-label", "S");
  await expect(row(page, "next-change").nth(1)).toHaveAttribute("aria-label", chord("Down"));

  const hints = dialog(page).getByRole("switch", { name: "Show keys on buttons" });
  await expect(hints).toBeChecked();
  await hints.click();
  await expect(hints).not.toBeChecked();
  await expect(page.locator("app-key-hint:visible")).toHaveCount(0);
  await expect(row(page, "fetch").first()).toHaveAttribute("aria-label", "G F");
});

test("a layout that this build does not know gives the default keys and stays saved", async ({ signedIn: page }) => {
  await page.request.put("/api/preferences", { data: { keyLayout: "from-a-newer-build" } });
  await page.reload();
  await open(page, "unknown");
  await expect(keycaps(badge(page, "toolbar-fetch"))).toHaveAttribute("aria-label", chord("G F"));
  await choices(page);
  await expect(option(page, "Default")).toContainText("Current");
  await page.keyboard.press("Escape");
  expect(await saved(page)).toBe("from-a-newer-build");
});

test("the chosen layout applies after a restart of the app", async ({ browser }) => {
  const data = mkdtempSync(join(tmpdir(), "switchyard-e2e-layout-"));
  try {
    for (const run of [1, 2]) {
      const running = await start(data);
      const context = await browser.newContext();
      try {
        const page = await context.newPage();
        await page.goto(running.connectUrl);
        await page.getByTestId("commands").waitFor();
        if (run === 1) {
          await choices(page);
          await option(page, "Left hand").click();
          await expect.poll(() => saved(page)).toBe("left-hand");
        } else {
          await page.keyboard.press("F1");
          await expect(row(page, "next-change").first()).toHaveAttribute("aria-label", "S");
        }
      } finally {
        await context.close();
        await stop(running);
      }
    }
  } finally {
    await removeFolder(data);
  }
});
