import { join } from "node:path";
import { expect, test } from "./app";
import { Sandbox } from "./repository";
import { menuItem, notice, openWithRemote, pushFromElsewhere, toolbar } from "./branches";
import { diverged, dragAndDrop, featureAhead, localRow, open } from "./integration";

// Takes the review pictures of step 8j: the drop menu of diverged branches and of a fast-forward, the explanation window from a
// branch's menu and from a pull, and a small window, in both themes. It writes nothing unless SWITCHYARD_SCREENSHOT_DIR names a folder.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

for (const kind of ["light", "dark"] as const) {
  test(`step 8j pictures in the ${kind} theme`, async ({ openApp }) => {
    const page = await openApp(
      async (p) => {
        await p.context().request.put("/api/preferences", { data: { theme: kind, lightTheme: "switchyard", darkTheme: "switchyard" } });
      },
      { colorScheme: kind },
    );
    const shot = (name: string) => page.screenshot({ path: join(folder!, `step8j-${name}-${kind}.png`) });
    const drop = () => dragAndDrop(page, localRow(page, "feature"), localRow(page, "main"));

    await open(page, diverged(sandbox, `pic8j-${kind}`, (repo) => {
      repo.git("switch", "--quiet", "feature");
      repo.git("switch", "--quiet", "main");
    }));
    await expect(page.getByTestId("steam")).toHaveCount(0);
    await drop();
    await expect(menuItem(page, "Merge feature into main")).toBeVisible();
    await shot("drop-diverged");
    await page.keyboard.press("Escape");
    await localRow(page, "feature").click({ button: "right" });
    await menuItem(page, "What is the difference?").click();
    await expect(page.getByTestId("explanation")).toBeVisible();
    await shot("window");
    await page.keyboard.press("Escape");

    await open(page, featureAhead(sandbox, `pic8j-ff-${kind}`));
    await drop();
    await expect(menuItem(page, "Merge feature into main")).toBeVisible();
    await shot("drop-fast-forward");
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 800, height: 600 });
    await drop();
    await expect(menuItem(page, "Merge feature into main")).toBeVisible();
    await shot("small-window");
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 1440, height: 900 });

    const repo = await openWithRemote(page, sandbox, `pic8j-pull-${kind}`, (made) => {
      made.git("switch", "--quiet", "-c", "feature");
      made.commit("Started", { file: "started.txt" });
      made.git("push", "--quiet", "--set-upstream", "origin", "feature");
    });
    pushFromElsewhere(repo, sandbox, `pic8j-pull-${kind}-sam`, "feature");
    repo.commit("Mine", { file: "mine.txt" });
    repo.git("push", "--quiet", "origin", "feature:mine");
    await toolbar(page, "pull").click();
    await expect(notice(page)).toContainText("diverged");
    await page.getByTestId("repo-notice-explain").click();
    await expect(page.getByTestId("explanation")).toBeVisible();
    await shot("pull-window");
  });
}
