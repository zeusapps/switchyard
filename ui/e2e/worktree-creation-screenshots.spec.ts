import { symlinkSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./app";
import { menuItem, sidebarRow } from "./branches";
import { addWorktree, createProject, inside, openTabs } from "./removal";
import { Sandbox, removeFolder } from "./repository";
import { silentServer } from "./silent-server";
import { selectWorkingTree } from "./writing";

// Takes the review pictures of step 9c: the menu, the window empty, filled, while the links are read, while it fetches, for a held
// branch (also one whose folder is gone), after a fetch that failed, at 600 px, and the links of All files, in both themes. It writes nothing unless
// SWITCHYARD_SCREENSHOT_DIR names a folder. The folder field holds a full path of this computer, so it is masked.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

for (const kind of ["light", "dark"] as const) {
  test(`step 9c pictures in the ${kind} theme`, async ({ openApp }) => {
    const page = await openApp(
      async (p) => {
        await p.context().request.put("/api/preferences", { data: { theme: kind, lightTheme: "switchyard", darkTheme: "switchyard", authorPictures: false } });
      },
      { colorScheme: kind },
    );
    const dialog = page.getByTestId("create");
    // Paths of the sandbox hold the name of the account: every place that shows one is covered.
    const shot = (name: string) =>
      page.screenshot({
        path: join(folder!, `step9c-${name}-${kind}.png`),
        mask: [page.getByTestId("create-folder"), dialog.locator(".target"), dialog.locator(".path"), page.getByTestId("link-target"), dialog.locator(".fetch-failed p")],
        // The notice behind the window names the remote by its full path too.
        style: "[data-testid='repo-notice-text'] { visibility: hidden }",
        maskColor: "#888888",
      });
    const repo = createProject(sandbox, `shop-${kind}`);
    repo.commitFiles("Ignore the shared folders", { ".gitignore": "node_modules/\nopenspec\nopenspec/\n" });
    repo.git("branch", "feature/cart");
    repo.git("branch", "feature/search");
    const source = addWorktree(sandbox, repo, "checkout");
    const shared = sandbox.folder(`shop-${kind}-shared`);
    repo.write(`../shop-${kind}-shared/plan.md`, "Plan\n");
    repo.write(`../shop-${kind}-shared/notes/review.md`, "# Review notes\n\nThe checkout keeps the **cart** between visits.\n\n- Read the totals again\n- Say what was not saved\n");
    symlinkSync(shared, join(source, "openspec"), "junction");
    symlinkSync(shared, join(source, "docs"), "junction");
    symlinkSync(sandbox.folder(`shop-${kind}-gone`), join(source, "old-notes"), "junction");
    repo.withRemote(`shop-${kind}-origin.git`, "main");
    await removeFolder(inside(sandbox, join(sandbox.root, `shop-${kind}-gone`)));
    await openTabs(page, repo.path);
    await expect(page.getByTestId("steam")).toHaveCount(0);

    await sidebarRow(page, "local", "main").click({ button: "right" });
    await expect(menuItem(page, "New worktree from here")).toBeVisible();
    await shot("menu");
    await page.keyboard.press("Escape");

    await page.getByTestId("sidebar-new-worktree").click();
    await expect(dialog.getByTestId("create-name")).toBeFocused();
    await expect(dialog.getByTestId("create-fetching")).toHaveCount(0);
    await expect(dialog.getByTestId("create-link")).toHaveCount(3);
    await shot("window-empty");
    await dialog.getByTestId("create-name").fill("feature/ABC-123");
    await expect(dialog.getByTestId("create-action")).toContainText("New branch");
    await dialog.getByRole("checkbox", { name: "openspec" }).check();
    await shot("window-filled");
    await page.setViewportSize({ width: 600, height: 700 });
    await shot("window-600px");
    await page.setViewportSize({ width: 1440, height: 900 });
    await dialog.getByTestId("create-name").fill("checkout");
    await expect(dialog.getByTestId("create-open-holder")).toBeVisible();
    await shot("window-held");
    const gone = addWorktree(sandbox, repo, "old-idea");
    await removeFolder(inside(sandbox, gone));
    await dialog.getByTestId("create-name").fill("old-idea");
    await expect(dialog.getByTestId("create-action")).toContainText("whose folder is gone");
    await shot("window-held-gone");
    await page.keyboard.press("Escape");

    // The answer with the links is held back, so that the picture shows the window without them.
    let release!: () => void;
    const held = new Promise<void>((done) => (release = done));
    await page.route(/\/worktrees\/new\/links$/, async (route) => {
      await held;
      await route.continue();
    });
    await page.getByTestId("sidebar-new-worktree").click();
    await dialog.getByTestId("create-name").fill("feature/ABC-123");
    await expect(dialog.getByTestId("create-action")).toContainText("New branch");
    await expect(dialog.getByTestId("create-fetching")).toHaveCount(0);
    await expect(dialog.getByTestId("create-reading-links")).toBeVisible();
    await shot("window-reading-links");
    release();
    await expect(dialog.getByTestId("create-link")).toHaveCount(3);
    await page.unroute(/\/worktrees\/new\/links$/);
    await page.keyboard.press("Escape");

    const server = await silentServer();
    repo.git("remote", "set-url", "origin", server.url);
    await page.getByTestId("sidebar-new-worktree").click();
    await dialog.getByTestId("create-name").fill("feature/ABC-123");
    await expect(dialog.getByTestId("create-action")).toContainText("New branch");
    await expect(dialog.getByTestId("create-link")).toHaveCount(3);
    await expect(dialog.getByTestId("create-fetching")).toBeVisible();
    await shot("window-fetching");
    // Going on ends the fetch, so the next picture starts with none running.
    await dialog.getByTestId("create-fetch-old").click();
    await page.keyboard.press("Escape");
    await server.close();

    repo.git("remote", "set-url", "origin", join(sandbox.root, "no-such-remote.git"));
    await page.getByTestId("sidebar-new-worktree").click();
    await expect(dialog.getByTestId("create-fetch-failed")).toBeVisible();
    await dialog.getByTestId("create-name").fill("offline");
    await expect(dialog.getByTestId("create-action")).toContainText("New branch");
    await expect(dialog.getByTestId("create-link")).toHaveCount(3);
    await shot("window-fetch-failed");
    await page.keyboard.press("Escape");

    await page.request.post("/api/repositories", { data: { path: source } });
    await expect(page.getByTestId("tab")).toHaveCount(2);
    await selectWorkingTree(page);
    await page.getByTestId("mode-all").click();
    await expect(page.getByTestId("link-icon").first()).toBeVisible();
    await shot("all-files-links");

    const row = (name: string) => page.getByTestId("file-list").locator(".row").filter({ has: page.getByText(name, { exact: true }) });
    // `docs` is open already, with its changes: it closes, so that the picture has one `notes`.
    await row("docs").click();
    await row("openspec").click();
    await row("notes").click();
    await expect(row("review.md")).toHaveCount(1);
    await shot("all-files-link-open");
    await row("review.md").click();
    await expect(page.getByTestId("markdown-document")).toContainText("Review notes");
    await shot("link-markdown");
    for (const name of ["openspec", "docs", "old-notes"]) unlinkSync(join(source, name));

    // A worktree without changes: the links are in All files of its checked-out commit.
    const clean = addWorktree(sandbox, repo, "clean");
    symlinkSync(shared, join(clean, "openspec"), "junction");
    await page.request.post("/api/repositories", { data: { path: clean } });
    await expect(page.getByTestId("tab")).toHaveCount(3);
    await expect(sidebarRow(page, "local", "main")).toBeVisible();
    await page.getByTestId("graph").getByText("Ignore the shared folders", { exact: true }).click();
    await row("openspec").click();
    await row("notes").click();
    await row("review.md").click();
    await expect(page.getByTestId("markdown-document")).toContainText("Review notes");
    await shot("clean-link-markdown");
    unlinkSync(join(clean, "openspec"));
  });
}
