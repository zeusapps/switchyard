import { join } from "node:path";
import { test, expect } from "./app";
import { drawn, screenshotPng, writeBytes } from "./pictures";
import { Sandbox } from "./repository";
import { graph, openRepo, selectWorkingTree } from "./writing";

// Takes the review pictures of step 10i: a tall picture fitted and by its width, Before and After fitted side by side, and the mode
// OpenSpec with the current change marked and a picture of a series open, in both themes. It writes nothing unless
// SWITCHYARD_SCREENSHOT_DIR names a folder. Everything shown is made here; no view of these shows a full path.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

const change = "openspec/changes/dep-123-saved-searches";
const series = ["01-empty-list.png", "02-save-a-search.png", "03-saved-in-the-sidebar.png"];

for (const kind of ["light", "dark"] as const) {
  test(`step 10i pictures in the ${kind} theme`, async ({ openApp }) => {
    const page = await openApp(
      async (p) => {
        await p.context().request.put("/api/preferences", { data: { theme: kind, lightTheme: "switchyard", darkTheme: "switchyard", authorPictures: false } });
      },
      { colorScheme: kind },
    );
    // A picture must show no path of this computer, so one that shows the folder of the test's repositories is not taken.
    const shot = async (name: string) => {
      await expect(page.locator("body")).not.toContainText(sandbox.root, { useInnerText: true });
      await page.mouse.move(0, 0);
      await page.screenshot({ path: join(folder!, `step10i-${name}-${kind}.png`) });
    };

    const repo = sandbox.create(`pictures-${kind}`);
    writeBytes(repo, "window.png", await screenshotPng(page, 900, 2400, "Before"));
    repo.commitFiles("Start the shop", {
      "readme.md": "A small shop.\n",
      [`${change}/proposal.md`]: "# Saved searches\n",
      [`${change}/tasks.md`]: "## 1. Storage\n\n- [x] Keep a search\n- [ ] List the searches\n",
      "openspec/changes/gift-cards/proposal.md": "# Gift cards\n",
      "openspec/changes/faster-checkout/proposal.md": "# Faster checkout\n",
    });
    // Only the ticket of the branch finds the change.
    repo.git("switch", "--quiet", "-c", "feature/DEP-123");
    writeBytes(repo, "window.png", await screenshotPng(page, 900, 2400, "After"));
    writeBytes(repo, "page.png", await screenshotPng(page, 1600, 3000, "Tall"));

    await openRepo(page, repo);
    await expect(graph(page).getByText("Start the shop", { exact: true })).toBeVisible();
    await selectWorkingTree(page);

    const file = (name: string) => page.getByTestId("file-entry").filter({ has: page.getByTestId("file-name").getByText(name, { exact: true }) });
    const level = page.getByTestId("zoom-level");
    const settled = async () => {
      await expect(level).toHaveText(/^\d+%$/);
      await expect.poll(() => page.locator(".raster-canvas img").evaluateAll((images) => images.every((image) => (image as HTMLImageElement).complete))).toBe(true);
    };

    await file("page.png").click();
    await settled();
    await expect.poll(async () => {
      const now = await drawn(page, "after");
      return Math.abs(now.frame.height - 20 - now.picture.height);
    }).toBeLessThan(3);
    await shot("tall-fitted");

    const fitted = (await level.textContent())!;
    await page.getByTestId("zoom-width").click();
    await expect(level).not.toHaveText(fitted);
    await shot("tall-by-width");

    await page.getByTestId("zoom-fit").click();
    await file("window.png").click();
    await expect(page.locator(".raster-canvas img")).toHaveCount(2);
    await settled();
    await shot("before-after-fitted");

    // The series of a change, untracked, as an agent leaves it.
    for (const [index, name] of series.entries()) {
      repo.write(`${change}/screenshots/${name}`, "");
      writeBytes(repo, `${change}/screenshots/${name}`, await screenshotPng(page, 1280, 800, `Step ${index + 1}`));
    }
    await page.getByTestId("mode-openspec").click();
    const row = (path: string) => page.getByTestId("openspec-list").locator(`.row[data-path="${path.replace("openspec/", "")}"]`);
    await row(`${change}/screenshots`).click();
    await page.getByTestId("openspec-others").click();
    await expect(row("openspec/changes/gift-cards")).toBeVisible();
    await row(`${change}/screenshots/${series[1]}`).click();
    await expect(page.getByTestId("diff-path")).toHaveText(`${change}/screenshots/${series[1]}`);
    await settled();
    await expect(page.getByTestId("openspec-current")).toHaveText(["current"]);
    await expect(page.getByTestId("next-file")).toBeEnabled();
    await shot("openspec-current");

    await page.request.put("/api/preferences", { data: { detailsWidth: 260 } });
    await page.reload();
    await graph(page).getByText("Start the shop", { exact: true }).click();
    await expect(page.getByTestId("subject")).toHaveText("Start the shop");
    await expect(page.getByTestId("openspec-current")).toBeVisible();
    await shot("openspec-current-narrow");
  });
}
