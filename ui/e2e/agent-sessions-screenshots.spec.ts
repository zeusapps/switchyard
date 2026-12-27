import { join } from "node:path";
import { afterReading, openShop, rowBadge, tabBadge } from "./agents";
import { expect, test } from "./app";
import { menuItem } from "./branches";
import { removal, worktreeRow } from "./removal";
import { Sandbox } from "./repository";

// The review pictures of step 9b: the three looks of the badge, the hover text and the question of Remove worktree with its line, in both
// themes. It writes nothing unless SWITCHYARD_SCREENSHOT_DIR names a folder. The sessions come from the stand-in for Bell Tower.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

for (const kind of ["light", "dark"] as const) {
  test(`step 9b pictures in the ${kind} theme`, async ({ openApp, backend }) => {
    backend.bellTower.install();
    const page = await openApp(
      async (p) => {
        await p.context().request.put("/api/preferences", { data: { theme: kind, lightTheme: "switchyard", darkTheme: "switchyard", authorPictures: false } });
      },
      { colorScheme: kind, viewport: { width: 1200, height: 760 } },
    );
    const shot = (name: string) => page.screenshot({ path: join(folder!, `step9b-${name}-${kind}.png`) });
    const { repo, login, search } = await openShop(page, sandbox, `shop-${kind}`);
    backend.bellTower.set([
      { client: "codex", folder: login, name: "login fix", activity: "working" },
      { client: "claude", folder: search, name: "ranking ideas", activity: "idle", reason: "Question" },
    ]);
    await afterReading(page, () => expect(rowBadge(page, `shop-${kind}-fix-login`)).toBeVisible({ timeout: 500 }));
    await expect(tabBadge(page, `shop-${kind}-search`)).toBeVisible();
    await expect(page.getByTestId("steam")).toHaveCount(0);
    await shot("badges");
    await rowBadge(page, `shop-${kind}-fix-login`).hover();
    await expect(page.getByTestId("agent-tip")).toBeVisible();
    await shot("hover-working");
    await page.mouse.move(600, 400);
    backend.bellTower.set([
      { client: "codex", folder: login, name: "login fix", activity: "working" },
      { client: "claude", folder: search, name: "ranking ideas", activity: "idle", reason: "Done" },
    ]);
    await afterReading(page, () => expect(rowBadge(page, `shop-${kind}-search`)).toHaveAttribute("data-look", "open", { timeout: 500 }));
    await tabBadge(page, `shop-${kind}-search`).hover();
    await expect(page.getByTestId("agent-tip")).toContainText("is done");
    await shot("hover-open");
    await page.mouse.move(600, 400);
    // The three looks side by side: the main worktree has a session that is only open.
    backend.bellTower.set([
      { client: "codex", folder: login, name: "login fix", activity: "working" },
      { client: "claude", folder: search, name: "ranking ideas", activity: "idle", reason: "Question" },
      { client: "claude", folder: repo.path, name: "release notes", activity: "idle", reason: "Done" },
    ]);
    await afterReading(page, () => expect(rowBadge(page, `shop-${kind}`)).toHaveAttribute("data-look", "open", { timeout: 500 }));
    await expect(rowBadge(page, `shop-${kind}-search`)).toHaveAttribute("data-look", "waiting");
    await expect(page.getByTestId("tab-agent")).toHaveCount(3);
    await expect(page.getByTestId("agent-tip")).toHaveCount(0);
    await shot("three-looks");
    backend.bellTower.set([
      { client: "claude", folder: login, name: "login tests", activity: "idle" },
      { client: "codex", folder: login, name: "login fix", activity: "working" },
      { client: "claude", folder: search, name: "ranking ideas", activity: "idle", reason: "Question" },
    ]);
    await afterReading(page, () => expect(rowBadge(page, `shop-${kind}-fix-login`).getByTestId("agent-client")).toHaveCount(2, { timeout: 500 }));
    await expect(tabBadge(page, `shop-${kind}-fix-login`).getByTestId("agent-client")).toHaveCount(2);
    await expect(page.getByTestId("agent-tip")).toHaveCount(0);
    await shot("both-clients");
    backend.bellTower.set([
      { client: "codex", folder: login, name: "login fix", activity: "working" },
      { client: "claude", folder: search, name: "ranking ideas", activity: "idle", reason: "Question" },
    ]);
    await afterReading(page, () => expect(rowBadge(page, `shop-${kind}-fix-login`).getByTestId("agent-client")).toHaveCount(1, { timeout: 500 }));
    await worktreeRow(page, `shop-${kind}-fix-login`).click({ button: "right" });
    await menuItem(page, "Remove worktree").click();
    await expect(removal(page).getByTestId("agent-line")).toBeVisible();
    await expect(removal(page).getByTestId("removal-confirm")).toBeVisible();
    // The path of the test's temporary folder names the account that runs it, which no picture may show.
    await removal(page).locator(".path").evaluate((element, name) => (element.textContent = `C:\\work\\${name}`), `shop-${kind}-fix-login`);
    await shot("remove-question");
    await page.keyboard.press("Escape");
    backend.bellTower.clear();
  });
}
