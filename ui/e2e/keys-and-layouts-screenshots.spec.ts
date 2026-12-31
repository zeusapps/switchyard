import type { Page } from "@playwright/test";
import { join } from "node:path";
import { test, expect } from "./app";
import { Sandbox } from "./repository";
import { commitAll, openWorkingTree } from "./writing";

// Takes the review pictures of step 10h: the choice of the key layout, the shortcuts screen with its controls, dialogs with their
// hints of Escape and Enter, the hints of a held modifier, and a code diff with its buttons for the changes, also in a narrow window,
// in both themes. It writes nothing unless SWITCHYARD_SCREENSHOT_DIR names a folder. Everything shown is made here; no view of these
// shows a full path.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

const main = process.platform === "darwin" ? "Meta" : "Control";
const numbered = (changed: number[] = []) => Array.from({ length: 80 }, (_, index) => (changed.includes(index) ? `export const value${index} = "changed";` : `export const value${index} = ${index};`)).join("\n") + "\n";

const dialog = (page: Page) => page.getByRole("dialog");

for (const kind of ["light", "dark"] as const) {
  test(`step 10h pictures in the ${kind} theme`, async ({ openApp }) => {
    const page = await openApp(
      async (p) => {
        await p.context().request.put("/api/preferences", { data: { theme: kind, lightTheme: "switchyard", darkTheme: "switchyard", authorPictures: false } });
      },
      { colorScheme: kind },
    );
    // A picture must show no path of this computer, so one that shows the folder of the test's repositories is not taken.
    const shot = async (name: string) => {
      await expect(page.locator("body")).not.toContainText(sandbox.root, { useInnerText: true });
      await page.screenshot({ path: join(folder!, `step10h-${name}-${kind}.png`) });
    };
    const repo = sandbox.create(`keys-${kind}`);
    repo.write("src/values.ts", numbered());
    repo.write("readme.md", "A small shop.\n");
    commitAll(repo, "Start the shop");
    repo.withRemote(`keys-${kind}-origin.git`, "main");
    repo.write("src/values.ts", numbered([4, 30, 52, 70]));
    await openWorkingTree(page, repo);
    await expect(page.getByTestId("toolbar-stash")).toHaveAttribute("aria-disabled", "false");

    await expect(page.getByTestId("file-list").getByText("values.ts")).toBeVisible();

    // The choice of the layout in the command panel.
    await page.keyboard.press("ControlOrMeta+p");
    await page.getByRole("combobox").fill("Choose the key layout");
    await page.getByRole("combobox").press("Enter");
    await expect(dialog(page).getByRole("heading", { name: "Key layout" })).toBeVisible();
    await shot("layout-choice");
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();

    await page.keyboard.press("F1");
    await expect(dialog(page)).toBeVisible();
    await shot("shortcuts-controls");
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();

    // A code diff with its buttons, after two steps.
    await page.getByTestId("file-list").getByText("values.ts").click();
    await page.getByTestId("code-next-change").click();
    await page.getByTestId("code-next-change").click();
    await expect(page.getByTestId("code-change-count")).toHaveText("2 of 4");
    await shot("diff-buttons");

    await page.keyboard.down(main);
    await expect(page.locator("app-keys.lit").first()).toBeVisible();
    await shot("hints-lit");
    await page.keyboard.up(main);

    const size = page.viewportSize()!;
    await page.setViewportSize({ width: 900, height: 700 });
    await expect(page.getByTestId("code-change-count")).toBeVisible();
    await shot("diff-buttons-narrow");
    await page.setViewportSize(size);

    // Dialogs: a question that loses work, with the focus on each button, and a prompt. The question about closing a tab names the
    // repository's full path, so there is no picture of it.
    await page.getByTestId("file-list").focus();
    await page.keyboard.press(process.platform === "darwin" ? "Backspace" : "Delete");
    await expect(page.getByTestId("confirmation-cancel")).toBeFocused();
    await shot("dialog-discard");
    await page.getByTestId("confirmation-confirm").focus();
    await shot("dialog-discard-on-confirm");
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();

    await page.keyboard.press("ControlOrMeta+g");
    await page.keyboard.press("b");
    await expect(page.getByTestId("prompt-name")).toBeFocused();
    await page.keyboard.type("feature/saved-searches");
    await expect(page.getByTestId("prompt-confirm")).toBeEnabled();
    await shot("dialog-prompt");
  });
}
