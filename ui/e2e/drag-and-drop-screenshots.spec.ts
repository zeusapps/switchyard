import type { Page } from "@playwright/test";
import { join } from "node:path";
import { expect, test } from "./app";
import { Sandbox } from "./repository";
import { menuItem } from "./branches";
import { bar, conflicting, diverged, dragAndDrop, dragOver, entryOf, featureAhead, localRow, mascot, open, startDrag } from "./integration";
import { press, selectWorkingTree } from "./writing";

// Takes the review pictures of step 10: a drag in progress, the drop menu, the rebase question, the bar with conflicts, and the mascot's
// merge, conflict and green signal, in both themes. It writes nothing unless SWITCHYARD_SCREENSHOT_DIR names a folder.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());


for (const kind of ["light", "dark"] as const) {
  test(`step 10 pictures in the ${kind} theme`, async ({ openApp }) => {
    const page = await openApp(
      async (p) => {
        await p.context().request.put("/api/preferences", { data: { theme: kind, lightTheme: "switchyard", darkTheme: "switchyard" } });
      },
      { colorScheme: kind },
    );
    // The paths of the sandbox must not be in a picture: the pages show none of them here, only branch names.
    const shot = (name: string) => page.screenshot({ path: join(folder!, `step10-${name}-${kind}.png`) });

    const repo = await open(page, diverged(sandbox, `pic10-${kind}`, (r) => r.withRemote(`pic10-${kind}-origin.git`, "main", "feature")));
    await expect(page.locator("html")).toHaveAttribute("data-theme", kind);
    // The mascot arrives at home in steam when a repository opens; the picture waits until the steam is gone.
    await expect(page.getByTestId("steam")).toHaveCount(0);
    await startDrag(page, localRow(page, "feature"));
    await dragOver(page, localRow(page, "main"));
    await shot("drag");
    await page.mouse.up();
    await expect(menuItem(page, "Merge feature into main")).toBeVisible();
    await shot("drop-menu");
    await menuItem(page, "Rebase feature onto main (feature will be checked out first)").click();
    await expect(page.getByTestId("confirmation")).toBeVisible();
    await shot("rebase-question");
    await page.getByTestId("confirmation-cancel").click();

    // The conflicts of another repository, in a second tab of the same window.
    await open(page, conflicting(sandbox, `pic10-conflict-${kind}`));
    await dragAndDrop(page, localRow(page, "feature"), localRow(page, "main"));
    await menuItem(page, "Merge feature into main").click();
    await expect(bar(page)).toBeVisible();
    await expect(mascot(page)).toHaveAttribute("data-pose", "conflict");
    await selectWorkingTree(page);
    await expect(page.getByTestId("conflicted-mark")).toHaveCount(2);
    await entryOf(page, "shared.txt").hover();
    await shot("bar-and-conflicts");
    // The narrowest details panel: the name stays, the buttons become icons.
    const handle = page.getByRole("separator", { name: "Resize details panel" });
    await handle.focus();
    await page.keyboard.press("Home");
    await entryOf(page, "shared.txt").hover();
    await shot("conflicts-narrow");
    await handle.dblclick();
    await mascot(page).screenshot({ path: join(folder!, `step10-mascot-conflict-${kind}.png`) });
    const conflictRepo = (await page.request.get("/api/repositories").then((r) => r.json())) as { tabs: { path: string }[] };
    expect(conflictRepo.tabs.length).toBeGreaterThan(0);
    for (const file of ["shared.txt", "other.txt"]) {
      const tab = conflictRepo.tabs[conflictRepo.tabs.length - 1];
      await import("node:fs").then(({ writeFileSync }) => writeFileSync(join(tab.path, file), "one\nboth\nthree\n"));
      await press(entryOf(page, file), "mark-resolved-file");
    }
    await expect(mascot(page)).toHaveAttribute("data-pose", "signalGreen");
    await mascot(page).screenshot({ path: join(folder!, `step10-mascot-green-${kind}.png`) });
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting", { timeout: 5000 });
    await page.getByTestId("operation-continue").click();
    await expect(bar(page)).toHaveCount(0);

    await open(page, featureAhead(sandbox, `pic10-merge-${kind}`));
    await dragAndDrop(page, localRow(page, "feature"), localRow(page, "main"));
    await menuItem(page, "Merge feature into main").click();
    await expect(mascot(page)).toHaveAttribute("data-pose", "merge");
    // For the picture: the middle of the lever's animation.
    await page.waitForTimeout(450);
    await mascot(page).screenshot({ path: join(folder!, `step10-mascot-merge-${kind}.png`) });
    void repo;
  });
}
