import type { Page } from "@playwright/test";
import { join } from "node:path";
import { test, expect, scrollList } from "./app";
import { Sandbox } from "./repository";
import { iconsRepo } from "./file-icons-repository";

// Takes the review pictures of the file icons. It writes nothing unless SWITCHYARD_SCREENSHOT_DIR names a folder.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");
const prefix = process.env["SWITCHYARD_SCREENSHOT_PREFIX"] ?? "dev-002";

const sandbox = new Sandbox();
test.afterAll(async () => {
  await sandbox.dispose();
});

const shot = (name: string) => join(folder!, `${prefix}-${name}.png`);
const row = (page: Page, subject: string) => page.getByTestId("graph").locator("app-graph-row", { has: page.locator(".subject", { hasText: new RegExp(`^${subject}$`) }) });

const variants = [
  { name: "dark", kind: "dark", theme: null },
  { name: "light", kind: "light", theme: null },
  { name: "dark-plus", kind: "dark", theme: "dark-plus" },
  { name: "light-plus", kind: "light", theme: "light-plus" },
] as const;

for (const variant of variants) {
  test(`pictures of the file icons in ${variant.name}`, async ({ openApp }) => {
    test.setTimeout(120_000);
    const page = await openApp(
      async (page) => {
        await page.context().request.put("/api/preferences", { data: { theme: variant.kind, ...(variant.theme ? { [variant.kind === "dark" ? "darkTheme" : "lightTheme"]: variant.theme } : {}) } });
      },
      { colorScheme: variant.kind },
    );
    await expect(page.getByTestId("status")).toHaveText("Connected");
    await page.request.post("/api/repositories", { data: { path: iconsRepo(sandbox, `shots-icons-${variant.name}`).path } });
    await row(page, "Add the files").click();
    await expect(page.getByTestId("file-entry").first()).toBeVisible();
    const modes = ["path", "tree", "all"] as const;
    for (const mode of modes) {
      await page.getByTestId(`mode-${mode}`).click();
      await expect(page.getByTestId(`mode-${mode}`)).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator("app-file-icon img").first()).toBeVisible();
      // For the picture: the icons are drawn and the transitions have ended.
      await page.waitForTimeout(400);
      await page.screenshot({ path: shot(`${mode === "path" ? "list" : mode}-${variant.name}`) });
    }
    await page.getByTestId(`mode-path`).click();
    const pom = page.getByTestId("file-name").getByText("pom.xml", { exact: true });
    const list = page.getByTestId("file-list");
    const height = await list.evaluate((element) => element.scrollHeight);
    for (let top = 0; top <= height && (await pom.count()) === 0; top += 130) {
      await scrollList(list, top);
    }
    await pom.click();
    await expect(page.getByTestId("diff-path")).toHaveText("pom.xml");
    await expect(page.locator(".path-row app-file-icon img")).toBeVisible();
    // For the picture: the icons are drawn and the transitions have ended.
    await page.waitForTimeout(400);
    await page.screenshot({ path: shot(`diff-header-${variant.name}`) });
  });
}
