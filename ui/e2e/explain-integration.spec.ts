import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { Sandbox, type Repo } from "./repository";
import { command, menuItem, notice, openWithRemote, pushFromElsewhere, toolbar } from "./branches";
import { diverged, dragAndDrop, dropMenu, featureAhead, localRow, open } from "./integration";

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

const now = (page: Page) => page.getByTestId("history-now");
const window_ = (page: Page) => page.getByTestId("explanation");
const dots = (picture: ReturnType<typeof now>) => picture.locator("[data-dot]").evaluateAll((found) => found.map((dot) => dot.getAttribute("data-dot")));
const names = (picture: ReturnType<typeof now>) => picture.locator("[data-label]").evaluateAll((found) => found.map((label) => label.firstChild!.textContent!.trim()));
const places = (picture: ReturnType<typeof now>) => picture.locator("[data-dot]").evaluateAll((found) => found.map((dot) => `${dot.getAttribute("cx")},${dot.getAttribute("cy")}`));
/** Drops one branch on another and waits for the menu, which appears once the two have been read. */
async function drop(page: Page, source: string, target: string): Promise<void> {
  await dragAndDrop(page, localRow(page, source), localRow(page, target));
  await expect(dropMenu(page)).toBeVisible();
}
const MERGE = "Merge feature into main";
const REBASE = "Rebase feature onto main (feature will be checked out first)";

/** `feature` and `origin/feature` each have a commit of their own, and Pull has said so. */
async function divergedPull(page: Page, name: string, pushedElsewhere = false): Promise<Repo> {
  const repo = await openWithRemote(page, sandbox, name, (made) => {
    made.git("switch", "--quiet", "-c", "feature");
    made.commit("Started", { file: "started.txt" });
    made.git("push", "--quiet", "--set-upstream", "origin", "feature");
  });
  pushFromElsewhere(repo, sandbox, `${name}-sam`, "feature");
  repo.commit("Mine", { file: "mine.txt" });
  if (pushedElsewhere) repo.git("push", "--quiet", "origin", "feature:mine");
  await toolbar(page, "pull").click();
  await expect(notice(page)).toContainText("diverged");
  return repo;
}

test.describe("pictures in the drop menu", () => {
  test("shows the two branches now, and for each entry what it would make, without moving a dot", async ({ signedIn: page }) => {
    await open(page, diverged(sandbox, "ex-diverged"));
    await drop(page, "feature", "main");
    expect(await dots(now(page))).toEqual(["commit", "commit", "commit", "commit"]);
    expect(await names(now(page))).toEqual(["main", "feature"]);
    const merge = menuItem(page, MERGE);
    await expect(merge).toHaveAccessibleDescription("Every commit stays as it is. One new commit on main joins the two sides.");
    expect(await dots(merge)).toEqual(["commit", "commit", "commit", "commit", "merge"]);
    expect((await places(merge)).slice(0, 4)).toEqual(await places(now(page)));
    const rebase = menuItem(page, REBASE);
    await expect(rebase).toHaveAccessibleDescription("feature's commits are copied and put on top of main, in one straight line. The old ones are replaced.");
    expect(await dots(rebase)).toEqual(["commit", "commit", "replaced", "replaced", "copy", "copy"]);
    // Every branch name is inside its picture.
    expect(await outside(page)).toEqual([]);
  });

  test("shows a fast-forward without a new commit, and a number for twelve commits", async ({ signedIn: page }) => {
    await open(page, featureAhead(sandbox, "ex-many", (repo) => {
      repo.git("switch", "--quiet", "feature");
      for (let index = 3; index <= 12; index++) repo.commit(`Feature ${index}`, { file: `more${index}.txt` });
      repo.git("switch", "--quiet", "main");
    }));
    await drop(page, "feature", "main");
    expect(await names(now(page))).toEqual(["main", "feature · 12 commits"]);
    expect(await dots(now(page))).toHaveLength(4);
    const forward = menuItem(page, "Fast-forward main to feature");
    await expect(forward).toHaveAccessibleDescription("main has nothing of its own, so it just moves up to feature. No new commit.");
    expect(await places(forward)).toEqual(await places(now(page)));
    await expect(menuItem(page, REBASE)).toHaveAccessibleDescription("feature already has every commit of main, so nothing changes.");
    expect(await outside(page)).toEqual([]);
  });

  test("keeps the count of a name in a wide script, and sets two names close together", async ({ signedIn: page }) => {
    const wide = "機能ブランチの説明と統合の図を分かりやすく追加する長い作業";
    await open(page, featureAhead(sandbox, "ex-wide", (repo) => {
      repo.git("switch", "--quiet", "feature");
      for (let index = 3; index <= 12; index++) repo.commit(`Feature ${index}`, { file: `more${index}.txt` });
      repo.git("switch", "--quiet", "main");
      repo.git("branch", "--quiet", "--move", "feature", wide);
    }));
    await drop(page, wide, "main");
    expect((await names(now(page)))[1]).toMatch(/…[^…]* · 12 commits$/);
    expect(await outside(page)).toEqual([]);
    // Both names at the end of a fast-forward: the second stands just after the first, by the width that the text really has.
    const gap = await menuItem(page, `Fast-forward main to ${wide}`).locator("app-history-picture").evaluate((picture) => {
      const [main, other] = [0, 1].map((side) => picture.querySelector<SVGTextElement>(`[data-label="${side}"]`)!);
      return Number(main!.getAttribute("x")) - Number(other!.getAttribute("x")) - other!.getComputedTextLength();
    });
    expect(gap).toBeGreaterThanOrEqual(2);
    expect(gap).toBeLessThanOrEqual(10);
  });

  test("stays inside a small window, scrolls, and reaches every entry with the keyboard", async ({ signedIn: page }) => {
    await page.setViewportSize({ width: 760, height: 420 });
    await open(page, featureAhead(sandbox, "ex-small"));
    await drop(page, "feature", "main");
    const box = (await dropMenu(page).boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(420);
    expect(box.x + box.width).toBeLessThanOrEqual(760);
    expect(await dropMenu(page).evaluate((menu) => menu.scrollHeight > menu.clientHeight)).toBe(true);
    await page.keyboard.press("End");
    await expect(menuItem(page, REBASE)).toBeFocused();
    await expect(menuItem(page, REBASE)).toBeInViewport({ ratio: 0.99 });
    await page.keyboard.press("Home");
    await expect(menuItem(page, "Fast-forward main to feature")).toBeInViewport({ ratio: 0.99 });
    // Typing the start of a name still finds its entry.
    await page.keyboard.type("me");
    await expect(menuItem(page, MERGE)).toBeFocused();
  });
});

/** The names that reach over the edge of their picture. */
const outside = (page: Page) => page.locator("app-history-picture text").evaluateAll((texts) => texts.filter((text) => {
  const label = text.getBoundingClientRect();
  const picture = text.closest("svg")!.getBoundingClientRect();
  return label.left < picture.left - 1 || label.right > picture.right + 1;
}).map((text) => text.textContent));

test.describe("the explanation window", () => {
  test("opens from the diverged notice, changes nothing, and closes with the focus back", async ({ signedIn: page }) => {
    const repo = await divergedPull(page, "ex-notice");
    const before = repo.git("rev-parse", "feature", "origin/feature");
    const link = page.getByTestId("repo-notice-explain");
    // By keyboard: WebKit does not move the focus to a button that is clicked.
    await link.press("Enter");
    await expect(window_(page)).toBeVisible();
    expect(await names(window_(page).getByTestId("history-now"))).toEqual(["feature", "origin/feature"]);
    await expect(window_(page).getByRole("button")).toHaveText(["Pull and merge", "Pull and rebase", "Close"]);
    await expect(window_(page).getByRole("heading", { name: "What is the difference?" })).toBeFocused();
    // Back from the title is the last button, on from there the first.
    await page.keyboard.press("Shift+Tab");
    await expect(window_(page).getByRole("button", { name: "Close" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(window_(page).getByRole("button", { name: "Pull and merge" })).toBeFocused();
    await expect(window_(page)).toContainText("Switchyard has no squash merge.");
    await expect(window_(page)).not.toContainText("force push");
    await page.keyboard.press("Escape");
    await expect(window_(page)).toHaveCount(0);
    await expect(link).toBeFocused();
    expect(repo.git("rev-parse", "feature", "origin/feature")).toBe(before);
  });

  test("runs Pull and rebase with the question for pushed commits first", async ({ signedIn: page }) => {
    const repo = await divergedPull(page, "ex-pushed", true);
    const feature = repo.git("rev-parse", "feature").trim();
    await page.getByTestId("repo-notice-explain").click();
    // Only origin/mine has the commit; a push of feature to its upstream works after the rebase.
    await expect(window_(page).getByTestId("explain-rebase")).toContainText("1 of them is also on another remote branch, which keeps the old one.");
    await expect(window_(page)).not.toContainText("force push");
    await window_(page).getByRole("button", { name: "Pull and rebase" }).click();
    await expect(window_(page)).toHaveCount(0);
    await expect(page.getByTestId("confirmation")).toContainText("1 commit of feature is also on another remote branch, which keeps the old one.");
    await expect(page.getByTestId("confirmation")).not.toContainText("force push");
    expect(repo.git("rev-parse", "feature").trim()).toBe(feature);
    await page.getByTestId("confirmation-confirm").click();
    await expect.poll(() => repo.git("rev-list", "--count", "feature..origin/feature").trim()).toBe("0");
    expect(repo.git("rev-list", "--count", "origin/feature..feature").trim()).toBe("1");
  });

  test("does not open from a notice that is out of date, and says that the branches changed", async ({ signedIn: page }) => {
    const repo = await divergedPull(page, "ex-stale-notice");
    repo.git("merge", "--quiet", "--no-edit", "origin/feature");
    await page.getByTestId("repo-notice-explain").click();
    await expect(notice(page)).toContainText("The branches changed; look again.");
    await expect(window_(page)).toHaveCount(0);
  });

  for (const size of [{ width: 800, height: 500 }, { width: 420, height: 600 }]) {
    test(`opens at its top in a window of ${size.width} by ${size.height}, and Escape closes it`, async ({ signedIn: page }) => {
      await divergedPull(page, `ex-top-${size.width}`);
      await page.setViewportSize(size);
      await page.getByTestId("repo-notice-explain").click();
      await expect(window_(page).getByRole("heading", { name: "What is the difference?" })).toBeInViewport({ ratio: 1 });
      await expect(window_(page).getByTestId("history-now")).toBeInViewport({ ratio: 1 });
      await page.keyboard.press("Escape");
      await expect(window_(page)).toHaveCount(0);
    });
  }

  test("refuses a pull button when the branch moved while the window was open", async ({ signedIn: page }) => {
    const repo = await divergedPull(page, "ex-moved-pull");
    await page.getByTestId("repo-notice-explain").click();
    await expect(window_(page)).toBeVisible();
    repo.commit("An agent's commit", { file: "agent.txt" });
    const feature = repo.git("rev-parse", "feature").trim();
    await window_(page).getByRole("button", { name: "Pull and merge" }).click();
    await expect(notice(page)).toContainText("The branches changed; look again.");
    expect(repo.git("rev-parse", "feature").trim()).toBe(feature);
  });

  test("opens from a branch's menu, and an action on moved branches is refused as from the menu", async ({ signedIn: page }) => {
    const repo = await open(page, diverged(sandbox, "ex-menu"));
    await localRow(page, "feature").click({ button: "right" });
    await menuItem(page, "What is the difference?").click();
    await expect(window_(page).getByRole("button")).toHaveText(["Merge feature into main", "Rebase main onto feature", "Close"]);
    repo.commit("An agent's commit", { file: "agent.txt" });
    const main = repo.git("rev-parse", "main").trim();
    await window_(page).getByRole("button", { name: "Merge feature into main" }).click();
    await expect(notice(page)).toContainText("The branches changed; look again.");
    expect(repo.git("rev-parse", "main").trim()).toBe(main);
  });

  test("is offered by the command panel for a diverged checked-out branch, and stacks in a narrow window", async ({ signedIn: page }) => {
    const repo = await divergedPull(page, "ex-panel");
    await command(page, "What is the difference? (pull: merge or rebase)");
    await expect(window_(page)).toBeVisible();
    await page.setViewportSize({ width: 420, height: 600 });
    expect(await window_(page).evaluate((section) => section.getBoundingClientRect().width <= window.innerWidth)).toBe(true);
    expect(await outside(page)).toEqual([]);
    await window_(page).getByRole("button", { name: "Pull and merge" }).click();
    await expect.poll(() => repo.git("rev-list", "--count", "feature..origin/feature").trim()).toBe("0");
  });
});
