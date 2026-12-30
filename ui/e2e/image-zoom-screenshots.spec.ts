import { join } from "node:path";
import { test, expect } from "./app";
import { drawn, screenshotPng, writeBytes } from "./pictures";
import { Sandbox } from "./repository";
import { selectWorkingTree } from "./writing";

// Takes the review pictures of step 10c: a preview fitted with its controls, the same at 100%, and Before and After zoomed into one
// detail, in both themes. It writes nothing unless SWITCHYARD_SCREENSHOT_DIR names a folder.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

for (const kind of ["light", "dark"] as const) {
  test(`step 10c pictures in the ${kind} theme`, async ({ openApp }) => {
    const page = await openApp(
      async (p) => {
        await p.context().request.put("/api/preferences", { data: { theme: kind, lightTheme: "switchyard", darkTheme: "switchyard", authorPictures: false } });
      },
      { colorScheme: kind },
    );
    const shot = (name: string) => page.screenshot({ path: join(folder!, `step10c-${name}-${kind}.png`) });
    const repo = sandbox.create(`screens-${kind}`);
    writeBytes(repo, "window.png", await screenshotPng(page, 1920, 1080, "Before"));
    repo.git("add", "--all");
    repo.git("commit", "--quiet", "--message", "Screen");
    writeBytes(repo, "window.png", await screenshotPng(page, 1920, 1080, "After"));
    await page.request.post("/api/repositories", { data: { path: repo.path } });
    await selectWorkingTree(page);
    await page.getByTestId("file-entry").first().click();
    await expect(page.getByTestId("zoom-level")).toHaveText(/^\d+%$/);
    await page.getByTestId("diff-special").focus();
    await shot("fitted");

    await page.getByTestId("zoom-actual").click();
    await expect(page.getByTestId("zoom-level")).toHaveText("100%");
    await shot("actual-size");

    await page.getByTestId("zoom-fit").click();
    const { picture } = await drawn(page, "after");
    // The mark at the upper right of the window, which differs between the two sides.
    await page.mouse.move(picture.x + picture.width * 0.93, picture.y + picture.height * 0.04);
    for (let step = 0; step < 4; step++) {
      await page.keyboard.down("ControlOrMeta");
      await page.mouse.wheel(0, -100);
      await page.keyboard.up("ControlOrMeta");
    }
    await expect(page.getByTestId("zoom-level")).not.toHaveText("25%");
    await page.mouse.move(0, 0);
    await shot("detail");
  });
}
