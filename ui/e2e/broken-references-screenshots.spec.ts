import { join } from "node:path";
import { test, expect } from "./app";
import { Sandbox, createBrokenRemoteHeadRepository, loseObject } from "./repository";

// Takes the pictures of step 8a1 for review: the notice about a ref that git cannot read, and the state of a repository that cannot be
// read, in the light and the dark theme. It writes nothing unless SWITCHYARD_SCREENSHOT_DIR names a folder, so a normal run of the
// browser tests leaves the repository alone. The repositories are made here, in a temporary folder.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

for (const kind of ["light", "dark"] as const) {
  test(`the broken refs notice in the ${kind} theme`, async ({ openApp }) => {
    const page = await openApp(async (page) => {
      await page.context().request.put("/api/preferences", { data: { theme: kind } });
    }, { colorScheme: kind });
    const repo = createBrokenRemoteHeadRepository(sandbox, `pictures-notice-${kind}`);
    await page.request.post("/api/repositories", { data: { path: repo.path } });
    await expect(page.getByTestId("broken-ref")).toHaveCount(1);
    await expect(page.locator("html")).toHaveAttribute("data-theme", kind);

    await page.screenshot({ path: join(folder!, `broken-refs-notice-${kind}.png`) });
  });

  test(`the state of a repository that cannot be read in the ${kind} theme`, async ({ openApp }) => {
    const page = await openApp(async (page) => {
      await page.context().request.put("/api/preferences", { data: { theme: kind } });
    }, { colorScheme: kind });
    const repo = sandbox.create(`pictures-unreadable-${kind}`);
    const first = repo.commit("The first commit");
    repo.commit("The second commit");
    loseObject(repo, first);
    await page.request.post("/api/repositories", { data: { path: repo.path } });
    await expect(page.getByTestId("graph-failed")).toBeVisible();
    await expect(page.getByTestId("sidebar-unreadable")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", kind);

    await page.screenshot({ path: join(folder!, `unreadable-repository-${kind}.png`) });
  });
}
