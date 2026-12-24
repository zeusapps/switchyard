import { spawn } from "node:child_process";
import { symlinkSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./app";
import { menuItem } from "./branches";
import { addSquashMerged, addWorktree, cleanup, createProject, inside, openTabs, removal, worktreeRow } from "./removal";
import { Sandbox, removeFolder } from "./repository";

// Takes the review pictures of step 9a: the question for work that would be lost and for a clean worktree, a small window, a refusal,
// a folder that a program uses, the marks, and the cleanup window with its results, in both themes. It writes nothing unless
// SWITCHYARD_SCREENSHOT_DIR names a folder.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

for (const kind of ["light", "dark"] as const) {
  test(`step 9a pictures in the ${kind} theme`, async ({ openApp }) => {
    const page = await openApp(
      async (p) => {
        await p.context().request.put("/api/preferences", { data: { theme: kind, lightTheme: "switchyard", darkTheme: "switchyard", authorPictures: false } });
      },
      { colorScheme: kind },
    );
    const shot = (name: string) => page.screenshot({ path: join(folder!, `step9a-${name}-${kind}.png`) });
    const repo = createProject(sandbox, `shop-${kind}`);
    const checkout = addWorktree(sandbox, repo, "checkout", { merged: true });
    symlinkSync(sandbox.folder(`shop-${kind}-documents`), join(checkout, "docs"), "junction");
    const search = addWorktree(sandbox, repo, "search", { merged: true });
    repo.write(`../shop-${kind}-search/notes-on-ranking.md`, "Ideas\n");
    repo.write(`../shop-${kind}-search/.env`, "KEY=1\n");
    repo.write(`../shop-${kind}-search/node_modules/a/index.js`, "1\n");
    repo.git("-C", search, "commit", "--quiet", "--allow-empty", "--message", "Try another ranking");
    addWorktree(sandbox, repo, "fresh");
    const gone = addWorktree(sandbox, repo, "old-banner", { merged: true });
    await removeFolder(inside(sandbox, gone));
    const locked = addWorktree(sandbox, repo, "release", { merged: true });
    repo.git("worktree", "lock", "--reason", "an agent works here", locked);
    addWorktree(sandbox, repo, "sent");
    repo.write(`../shop-${kind}-sent/draft.txt`, "not committed\n");
    repo.withRemote(`shop-${kind}-origin.git`, "main", "sent");
    repo.git("push", "--quiet", "origin", "--delete", "sent");
    addSquashMerged(sandbox, repo, "filters");
    await openTabs(page, repo.path, search);
    await expect(worktreeRow(page, `shop-${kind}-checkout`).getByTestId("worktree-finished")).toBeVisible();
    await expect(page.getByTestId("steam")).toHaveCount(0);
    await shot("marks");

    const ask = async (name: string) => {
      await worktreeRow(page, `shop-${kind}-${name}`).click({ button: "right" });
      await menuItem(page, "Remove worktree").click();
      await expect(removal(page).getByTestId("removal-cancel")).toBeFocused();
      await expect(removal(page).getByRole("status")).toHaveCount(0);
    };
    await worktreeRow(page, `shop-${kind}-search`).click({ button: "right" });
    await expect(menuItem(page, "Remove worktree")).toBeVisible();
    await shot("menu");
    await page.keyboard.press("Escape");
    await ask("search");
    await shot("checks-question-lost");
    await page.setViewportSize({ width: 800, height: 600 });
    await shot("question-small-window");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.keyboard.press("Escape");
    await ask("checkout");
    await shot("checks-question-clean");
    await page.keyboard.press("Escape");
    await ask("release");
    await shot("question-refused");
    await page.keyboard.press("Escape");

    if (process.platform === "win32") {
      const program = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { cwd: join(sandbox.root, `shop-${kind}-fresh`), windowsHide: true, stdio: "ignore" });
      const ended = new Promise((done) => program.once("exit", done));
      try {
        await ask("fresh");
        await removal(page).getByTestId("removal-confirm").click();
        await expect(removal(page).getByTestId("removal-retry")).toBeVisible();
        await shot("in-use");
        await page.keyboard.press("Escape");
      } finally {
        program.kill();
        await ended;
      }
    }

    await page.getByTestId("tab-group-name").click({ button: "right" });
    await menuItem(page, "Clean up worktrees").click();
    await expect(cleanup(page).getByTestId("cleanup-confirm")).toBeVisible();
    await shot("checks-cleanup");
    await cleanup(page).getByTestId("cleanup-branches").check();
    await expect(cleanup(page).getByTestId("cleanup-branch-plan")).toBeVisible();
    await shot("checks-cleanup-branches");
    await page.setViewportSize({ width: 800, height: 600 });
    await shot("cleanup-small-window");
    await page.setViewportSize({ width: 1440, height: 900 });
    await cleanup(page).getByTestId("cleanup-confirm").click();
    await expect(cleanup(page).getByTestId("cleanup-removed")).toBeVisible();
    await shot("cleanup-results");
  });
}
