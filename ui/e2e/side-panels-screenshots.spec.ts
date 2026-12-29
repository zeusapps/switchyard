import type { Page } from "@playwright/test";
import { join } from "node:path";
import { test, expect } from "./app";
import { keyOf } from "./keys";
import { Sandbox } from "./repository";

// Takes the review screenshots of the collapsed side panels. It writes nothing unless SWITCHYARD_SCREENSHOT_DIR names a folder.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");

const sandbox = new Sandbox();
test.afterAll(async () => sandbox.dispose());

for (const scheme of ["light", "dark"] as const) {
  test(`the side panels, ${scheme}`, async ({ openApp }) => {
    const repo = sandbox.create(`side-panels-${scheme}`);
    repo.commitFiles("Start the parser", { "src/parser.ts": "export function parse(text: string): string[] {\n  return text.split(\" \");\n}\n", "README.md": "# Parser\n" });
    repo.git("branch", "feature/search");
    repo.commitFiles("Handle quoted words", { "src/parser.ts": "const WORD = /\"[^\"]*\"|\\S+/g;\n\n/** Splits a line into words; a quoted part is one word. */\nexport function parse(text: string): string[] {\n  return text.match(WORD) ?? [];\n}\n" });
    repo.write("notes.txt", "one\n");
    const page: Page = await openApp(undefined, { colorScheme: scheme, viewport: { width: 1280, height: 760 } });
    await page.request.post("/api/repositories", { data: { path: repo.path } });
    await page.getByTestId("graph").getByText("Handle quoted words", { exact: true }).click();
    await expect(page.getByTestId("file-entry")).toHaveCount(1);
    const shot = async (name: string) => {
      await page.mouse.move(640, 500);
      await page.screenshot({ path: join(folder!, `${name}-${scheme}.png`), animations: "disabled" });
    };
    await shot("both-open");
    await page.keyboard.press(keyOf("toggle-sidebar"));
    await shot("sidebar-collapsed");
    await page.keyboard.press(keyOf("toggle-sidebar"));
    await page.keyboard.press(keyOf("toggle-details"));
    await shot("details-collapsed");
    await page.keyboard.press(keyOf("toggle-details"));
    await page.getByTestId("file-entry").first().click();
    await expect(page.getByTestId("diff-view")).toContainText("quoted");
    await page.keyboard.press(keyOf("toggle-panels"));
    await expect(page.getByRole("complementary", { name: "Repository", includeHidden: true })).toBeHidden();
    await shot("both-collapsed-diff");
  });
}
