import { join } from "node:path";
import { expect, test } from "./app";
import { Sandbox } from "./repository";
import type { Repo } from "./repository";
import { menuItem, openWithRemote, pushFromElsewhere, sidebarRow } from "./branches";

// Takes the pictures of step 8h for review: the branch menu, the menu beside Pull, the branches that Update all left out and the
// notice of a diverged branch, in the light and the dark theme. It writes nothing unless SWITCHYARD_SCREENSHOT_DIR names a folder.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

for (const kind of ["light", "dark"] as const) {
  test(`the menus and notices of updating any branch in the ${kind} theme`, async ({ openApp }) => {
    const page = await openApp(
      async (p) => {
        await p.context().request.put("/api/preferences", { data: { theme: kind, lightTheme: "switchyard", darkTheme: "switchyard" } });
      },
      { colorScheme: kind },
    );
    const names = ["feature/login", "feature/search", "ABC-101", "release"];
    await openWithRemote(page, sandbox, `pic-${kind}`, (r: Repo) => {
      for (const name of names) {
        r.git("branch", name);
        r.git("push", "--quiet", "--set-upstream", "origin", name);
        pushFromElsewhere(r, sandbox, `pic-${kind}-${name.replace("/", "-")}`, name);
      }
      r.git("switch", "--quiet", "feature/search");
      r.commit("Own work on search", { file: "own.txt" });
      r.git("switch", "--quiet", "main");
      r.git("worktree", "add", "--quiet", sandbox.folder(`pic-${kind}-review`), "ABC-101");
      r.git("fetch", "--quiet");
    });
    await expect(page.locator("html")).toHaveAttribute("data-theme", kind);
    const shot = (name: string) => page.screenshot({ path: join(folder!, `step8h-${name}-${kind}.png`) });
    const local = (name: string) => sidebarRow(page, "local", name);
    await expect(local("release").getByTestId("behind")).toBeVisible();

    await local("feature/login").click({ button: "right" });
    await expect(menuItem(page, "Check out and pull")).toBeVisible();
    await shot("branch-menu");
    await page.keyboard.press("Escape");

    await page.getByTestId("toolbar-pull-menu").click();
    await expect(menuItem(page, "Update all branches")).toBeVisible();
    await shot("toolbar-menu");
    await menuItem(page, "Update all branches").click();
    await expect(page.getByTestId("left-out")).toBeVisible();
    await shot("left-out");

    await local("feature/search").getByTestId("behind").click();
    await expect(page.getByTestId("repo-notice-checkout")).toBeVisible();
    await shot("diverged");
  });
}
