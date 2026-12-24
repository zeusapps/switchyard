import { join } from "node:path";
import type { Locator } from "@playwright/test";
import { expect, test } from "./app";
import { Sandbox, type Repo } from "./repository";
import { menuItem, notice, sidebarRow } from "./branches";
import { entryNames, diverged, dragAndDrop, dragOver, dropMenu, featureAhead, ghost, label, localRow, open, press, startDrag } from "./integration";

const sandbox = new Sandbox();
/** How an entry of the menu is marked: its fill, and the kind of its outline. */
const look = (entry: Locator) => entry.evaluate((element) => ({ fill: getComputedStyle(element).backgroundColor, outline: getComputedStyle(element).outlineStyle }));
test.afterAll(() => sandbox.dispose());

test.describe("dragging a branch", () => {
  test("shows a label, marks the local branches that accept the drop and highlights the one under the pointer", async ({ signedIn: page }) => {
    await open(page, featureAhead(sandbox, "dd-marks", (repo) => {
      repo.git("branch", "other");
      repo.withRemote("dd-marks-origin.git", "main");
    }));
    await startDrag(page, localRow(page, "feature"));
    await expect(ghost(page)).toHaveText("feature");
    // The dragged branch is not a target; neither are remote branches, tags or folders.
    await expect(localRow(page, "main")).toHaveAttribute("data-drop-accept", "");
    await expect(localRow(page, "other")).toHaveAttribute("data-drop-accept", "");
    await expect(localRow(page, "feature")).not.toHaveAttribute("data-drop-accept", "");
    await expect(sidebarRow(page, "remote-branch", "origin/main")).not.toHaveAttribute("data-drop-accept", "");
    await expect(localRow(page, "main")).not.toHaveAttribute("data-drop-hover", "");
    await dragOver(page, localRow(page, "main"));
    await expect(localRow(page, "main")).toHaveAttribute("data-drop-hover", "");
    await expect(localRow(page, "other")).not.toHaveAttribute("data-drop-hover", "");
    await dragOver(page, localRow(page, "other"));
    await expect(localRow(page, "other")).toHaveAttribute("data-drop-hover", "");
    await expect(localRow(page, "main")).not.toHaveAttribute("data-drop-hover", "");
    await page.keyboard.press("Escape");
    await expect(ghost(page)).toHaveCount(0);
    await page.mouse.up();
  });

  test("starts only after 4 px, and a drag of less is a click that selects the commit", async ({ signedIn: page }) => {
    const repo = await open(page, featureAhead(sandbox, "dd-threshold"));
    const feature = repo.git("rev-parse", "feature").trim();
    await press(page, localRow(page, "feature"));
    await expect(ghost(page)).toHaveCount(0);
    await page.mouse.up();
    await expect(page.getByTestId("graph").locator(`#row-${feature}`)).toHaveAttribute("aria-selected", "true");
    await expect(dropMenu(page)).toHaveCount(0);
  });

  test("Escape cancels a drag and nothing changes", async ({ signedIn: page }) => {
    const repo = await open(page, featureAhead(sandbox, "dd-escape"));
    const before = repo.git("rev-parse", "main", "feature");
    await startDrag(page, localRow(page, "feature"));
    await dragOver(page, localRow(page, "main"));
    await expect(ghost(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(ghost(page)).toHaveCount(0);
    await expect(localRow(page, "main")).not.toHaveAttribute("data-drop-accept", "");
    await page.mouse.up();
    await expect(dropMenu(page)).toHaveCount(0);
    expect(repo.git("rev-parse", "main", "feature")).toBe(before);
    expect(repo.git("status", "--short")).toBe("");
  });

  test("a drop anywhere else, on itself, on a remote branch or on a tag offers nothing", async ({ signedIn: page }) => {
    const repo = await open(page, featureAhead(sandbox, "dd-nowhere", (r) => {
      r.git("tag", "v1");
      r.withRemote("dd-nowhere-origin.git", "main");
    }));
    const before = repo.git("rev-parse", "main", "feature");
    // The details panel, the sidebar's own row, a remote branch and a tag.
    await dragAndDrop(page, localRow(page, "feature"), page.getByTestId("repo-toolbar"));
    await expect(dropMenu(page)).toHaveCount(0);
    await dragAndDrop(page, localRow(page, "feature"), localRow(page, "feature"));
    await expect(dropMenu(page)).toHaveCount(0);
    await dragAndDrop(page, localRow(page, "feature"), sidebarRow(page, "remote-branch", "origin/main"));
    await expect(dropMenu(page)).toHaveCount(0);
    await dragAndDrop(page, localRow(page, "feature"), sidebarRow(page, "tag", "v1"));
    await expect(dropMenu(page)).toHaveCount(0);
    await expect(ghost(page)).toHaveCount(0);
    expect(repo.git("rev-parse", "main", "feature")).toBe(before);
  });

  test("a click still selects, a double-click still checks out, and a right-click still opens the menu", async ({ signedIn: page }) => {
    const repo = await open(page, featureAhead(sandbox, "dd-unchanged"));
    const feature = repo.git("rev-parse", "feature").trim();
    await localRow(page, "feature").click();
    await expect(page.getByTestId("graph").locator(`#row-${feature}`)).toHaveAttribute("aria-selected", "true");
    await localRow(page, "feature").click({ button: "right" });
    await expect(menuItem(page, "Check out")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dropMenu(page)).toHaveCount(0);
    await localRow(page, "feature").dblclick();
    await expect(localRow(page, "feature").getByRole("img", { name: "checked out" })).toBeVisible();
    expect(repo.git("branch", "--show-current").trim()).toBe("feature");
    // The graph's labels follow the same rules.
    await label(page, "main").click({ button: "right" });
    await expect(menuItem(page, "Check out")).toBeVisible();
    await page.keyboard.press("Escape");
    await label(page, "main").dblclick();
    await expect.poll(() => repo.git("branch", "--show-current").trim()).toBe("main");
  });

  test("a drag starts from a label in the graph and ends on a label or on a sidebar branch", async ({ signedIn: page }) => {
    await open(page, featureAhead(sandbox, "dd-graph", (repo) => repo.git("branch", "other")));
    await startDrag(page, label(page, "feature"));
    await expect(ghost(page)).toHaveText("feature");
    await expect(label(page, "main")).toHaveAttribute("data-drop-accept", "");
    await dragOver(page, label(page, "main"));
    await expect(label(page, "main")).toHaveAttribute("data-drop-hover", "");
    await page.mouse.up();
    await expect(menuItem(page, "Merge feature into main")).toBeVisible();
    await page.keyboard.press("Escape");
    await dragAndDrop(page, label(page, "feature"), localRow(page, "main"));
    await expect(menuItem(page, "Merge feature into main")).toBeVisible();
    await page.keyboard.press("Escape");
    await dragAndDrop(page, localRow(page, "feature"), label(page, "main"));
    await expect(menuItem(page, "Merge feature into main")).toBeVisible();
  });
});

test.describe("the drop menu", () => {
  test("offers fast-forward, merge and rebase with both branches and the direction, and says which branch is checked out first", async ({ signedIn: page }) => {
    const repo = await open(page, featureAhead(sandbox, "dm-three"));
    const before = repo.git("rev-parse", "main", "feature");
    await dragAndDrop(page, localRow(page, "feature"), localRow(page, "main"));
    await expect.poll(() => entryNames(dropMenu(page).getByRole("menuitem"))).toEqual([
      "Fast-forward main to feature",
      "Merge feature into main",
      "Rebase feature onto main (feature will be checked out first)",
    ]);
    // Dropping runs nothing by itself.
    expect(repo.git("rev-parse", "main", "feature")).toBe(before);
    await page.keyboard.press("Escape");
    await expect(dropMenu(page)).toHaveCount(0);
    expect(repo.git("status", "--short")).toBe("");
  });

  test("leaves fast-forward out when the target has a commit of its own", async ({ signedIn: page }) => {
    await open(page, diverged(sandbox, "dm-diverged"));
    await dragAndDrop(page, localRow(page, "feature"), localRow(page, "main"));
    await expect.poll(() => entryNames(dropMenu(page).getByRole("menuitem"))).toEqual(["Merge feature into main", "Rebase feature onto main (feature will be checked out first)"]);
  });

  test("offers rebase only for a local branch, and a remote branch can be merged", async ({ signedIn: page }) => {
    await open(page, diverged(sandbox, "dm-remote", (repo) => repo.withRemote("dm-remote-origin.git", "main", "feature")));
    await dragAndDrop(page, sidebarRow(page, "remote-branch", "origin/feature"), localRow(page, "main"));
    await expect.poll(() => entryNames(dropMenu(page).getByRole("menuitem"))).toEqual(["Merge origin/feature into main"]);
  });

  test("says that the branches are already together and offers nothing to run", async ({ signedIn: page }) => {
    await open(page, featureAhead(sandbox, "dm-together"));
    await dragAndDrop(page, localRow(page, "main"), localRow(page, "feature"));
    const items = dropMenu(page).getByRole("menuitem");
    await expect(items).toHaveText(["main and feature are already together"]);
    await expect(items.first()).toHaveAttribute("aria-disabled", "true");
  });

  test("names the worktree that holds the target and offers to open it, and runs nothing here", async ({ signedIn: page }) => {
    const repo = await open(page, featureAhead(sandbox, "dm-worktree", (r) => {
      r.git("branch", "release", "main");
      r.git("worktree", "add", "--quiet", `../dm-worktree-wt`, "release");
    }));
    const before = repo.git("rev-parse", "main", "feature", "release");
    await dragAndDrop(page, localRow(page, "feature"), localRow(page, "release"));
    const items = dropMenu(page).getByRole("menuitem");
    await expect.poll(() => entryNames(items)).toEqual([
      "Fast-forward release to feature",
      "Merge feature into release",
      "Open worktree dm-worktree-wt",
      "Rebase feature onto release (feature will be checked out first)",
    ]);
    for (const index of [0, 1]) {
      await expect(items.nth(index)).toHaveAttribute("aria-disabled", "true");
      await expect(items.nth(index)).toHaveAccessibleDescription(/^Not available here release is checked out in worktree dm-worktree-wt\. /);
    }
    await items.nth(1).click({ force: true });
    await expect(dropMenu(page)).toBeVisible();
    await menuItem(page, "Open worktree dm-worktree-wt").click();
    await expect(page.getByRole("tab", { name: "wt", exact: true })).toBeVisible();
    expect(repo.git("rev-parse", "main", "feature", "release")).toBe(before);
  });

  test("shows an entry that cannot run here as such, focuses one that can, and opens the worktree from below it", async ({ signedIn: page }) => {
    const repo = await open(page, diverged(sandbox, "dm-held-source", (r) => r.git("worktree", "add", "--quiet", "../dm-held-source-wt", "feature")));
    const before = repo.git("rev-parse", "main", "feature");
    await dragAndDrop(page, localRow(page, "feature"), localRow(page, "main"));
    const merge = menuItem(page, "Merge feature into main");
    const rebase = menuItem(page, "Rebase feature onto main");
    await expect.poll(() => entryNames(dropMenu(page).getByRole("menuitem"))).toEqual(["Merge feature into main", "Rebase feature onto main", "Open worktree dm-held-source-wt"]);
    await expect(merge).toBeFocused();
    await expect(merge).not.toHaveAttribute("aria-disabled", "true");
    await expect(rebase).toHaveAttribute("aria-disabled", "true");
    await expect(rebase).toContainText("Not available here");
    await expect(rebase).toContainText("feature is checked out in worktree dm-held-source-wt.");
    await expect(rebase.locator("[data-dot=copy]")).not.toHaveCount(0);
    await expect(rebase).toHaveAccessibleDescription(/^Not available here feature is checked out in worktree dm-held-source-wt\. feature's commits are copied/);

    // The arrows reach it; it has an outline and no fill, and Enter and a click leave everything as it is.
    await page.keyboard.press("ArrowDown");
    await expect(rebase).toBeFocused();
    expect(await look(rebase)).toEqual({ fill: "rgba(0, 0, 0, 0)", outline: "solid" });
    await page.keyboard.press("Enter");
    await rebase.hover();
    await rebase.click({ force: true });
    await expect(dropMenu(page)).toBeVisible();
    expect((await look(rebase)).fill).toBe("rgba(0, 0, 0, 0)");
    expect(repo.git("rev-parse", "main", "feature")).toBe(before);

    // The way to the worktree stands directly below.
    const above = (await rebase.boundingBox())!;
    const below = (await menuItem(page, "Open worktree dm-held-source-wt").boundingBox())!;
    expect(Math.abs(below.y - (above.y + above.height))).toBeLessThanOrEqual(1);
    await menuItem(page, "Open worktree dm-held-source-wt").click();
    await expect(page.getByRole("tab", { name: "wt", exact: true })).toBeVisible();
  });

  test("starts on the entry that can run when the first one cannot, in a worktree", async ({ signedIn: page }) => {
    const repo = diverged(sandbox, "dm-held-target", (r) => r.git("worktree", "add", "--quiet", "../dm-held-target-wt", "feature"));
    const linked = join(repo.path, "..", "dm-held-target-wt");
    await open(page, { path: linked } as Repo, "feature");
    await page.evaluate(() => {
      const seen: string[] = [];
      (window as unknown as { focused: string[] }).focused = seen;
      document.addEventListener("focusin", (event) => {
        const entry = event.target as Element;
        if (entry.closest(".menu")) seen.push(entry.getAttribute("aria-label") ?? entry.textContent!.trim());
      });
    });
    await dragAndDrop(page, localRow(page, "feature"), localRow(page, "main"));
    const merge = menuItem(page, "Merge feature into main");
    const rebase = menuItem(page, "Rebase feature onto main");
    await expect(rebase).toBeFocused();
    expect(await page.evaluate(() => (window as unknown as { focused: string[] }).focused)).toEqual(["Rebase feature onto main"]);
    await expect(merge).toHaveAttribute("aria-disabled", "true");
    await expect(merge).toContainText("main is checked out in worktree");
    expect((await look(merge)).fill).toBe("rgba(0, 0, 0, 0)");
    const names = await entryNames(dropMenu(page).getByRole("menuitem"));
    expect([names[0], names[1]!.startsWith("Open worktree "), names[2]]).toEqual(["Merge feature into main", true, "Rebase feature onto main"]);
  });

  for (const theme of ["light", "dark"] as const) {
    test(`reads well on an entry that cannot run here, in the ${theme} theme`, async ({ openApp }) => {
      const page = await openApp(async (p) => {
        await p.context().request.put("/api/preferences", { data: { theme, lightTheme: "switchyard", darkTheme: "switchyard" } });
      }, { colorScheme: theme });
      await open(page, diverged(sandbox, `dm-contrast-${theme}`, (r) => r.git("worktree", "add", "--quiet", `../dm-contrast-${theme}-wt`, "feature")));
      await dragAndDrop(page, localRow(page, "feature"), localRow(page, "main"));
      const ratios = await menuItem(page, "Rebase feature onto main").evaluate((entry) => {
        const light = (color: string) => {
          const [r, g, b] = color.match(/[\d.]+/g)!.slice(0, 3).map((part) => {
            const value = Number(part) / 255;
            return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
        };
        const behind = light(getComputedStyle(entry.closest(".menu")!).backgroundColor);
        return [".title", ".mark", ".reason", ".detail"].map((part) => {
          const front = light(getComputedStyle(entry.querySelector(part)!).color);
          return (Math.max(front, behind) + 0.05) / (Math.min(front, behind) + 0.05);
        });
      });
      for (const ratio of ratios) expect(ratio).toBeGreaterThanOrEqual(4.5);
    });
  }

  test("closes the drop menu when another tab becomes active, and opens none for a tab that is gone from view", async ({ signedIn: page }) => {
    const other = await open(page, featureAhead(sandbox, "dm-tab-other"));
    const repo = await open(page, diverged(sandbox, "dm-tab-here"));
    const selected = page.getByRole("tab", { selected: true });
    await expect(selected).toContainText("dm-tab-here");
    const refs = () => [repo, other].map((each) => each.git("rev-parse", "main", "feature") + each.git("branch", "--show-current"));
    const before = refs();
    let answer = () => {};
    const hold = async (url: string | RegExp) => {
      const held = new Promise<void>((resolve) => (answer = resolve));
      await page.route(url, async (route) => {
        await held;
        await route.continue();
      });
    };

    // The answer to the click on the other tab comes after the menu opened.
    await hold("**/activate");
    await page.getByRole("tab", { name: "dm-tab-other" }).click();
    await dragAndDrop(page, localRow(page, "feature"), localRow(page, "main"));
    await expect(dropMenu(page)).toBeVisible();
    answer();
    await expect(selected).toContainText("dm-tab-other");
    await expect(dropMenu(page)).toHaveCount(0);
    await page.unroute("**/activate");

    // What the two branches may do arrives after another tab became active.
    await page.getByRole("tab", { name: "dm-tab-here" }).click();
    await expect(selected).toContainText("dm-tab-here");
    await hold(/\/integration\?/);
    const read = page.waitForResponse(/\/integration\?/);
    await dragAndDrop(page, localRow(page, "feature"), localRow(page, "main"));
    await page.getByRole("tab", { name: "dm-tab-other" }).click();
    await expect(selected).toContainText("dm-tab-other");
    answer();
    await read;
    await expect(dropMenu(page)).toHaveCount(0);
    expect(refs()).toEqual(before);
  });

  test("starts on an entry that changes something, and not on a rebase that would only check a branch out", async ({ signedIn: page }) => {
    const repo = diverged(sandbox, "dm-idle", (r) => {
      r.git("switch", "--quiet", "--create", "other");
      r.git("branch", "behind", "main~1");
      r.git("worktree", "add", "--quiet", "../dm-idle-behind", "behind");
    });
    await open(page, repo, "other");
    await dragAndDrop(page, localRow(page, "main"), localRow(page, "behind"));
    await expect(menuItem(page, "Open worktree dm-idle-behind")).toBeFocused();
    await expect(menuItem(page, "Rebase main onto behind (main will be checked out first)")).toHaveAccessibleDescription("main already has every commit of behind, so nothing changes.");
  });

  test("says that a branch is gone when it was deleted while the drag was under way", async ({ signedIn: page }) => {
    const repo = await open(page, featureAhead(sandbox, "dm-gone", (r) => r.git("branch", "other")));
    await startDrag(page, localRow(page, "feature"));
    await dragOver(page, localRow(page, "other"));
    repo.git("branch", "--delete", "other");
    await page.mouse.up();
    await expect(dropMenu(page)).toHaveCount(0);
    await expect(notice(page)).not.toHaveText("");
  });
});

test.describe("scrolling while dragging", () => {
  test("scrolls the sidebar near its bottom edge and lets the branch that came into view take the drop", async ({ signedIn: page }) => {
    const repo = await open(page, featureAhead(sandbox, "ds-sidebar", (r) => {
      for (let index = 0; index < 70; index++) r.git("branch", `topic/branch-${String(index).padStart(2, "0")}`, "main");
    }));
    const tree = page.getByTestId("sidebar-tree");
    expect(await tree.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeGreaterThan(300);
    await startDrag(page, localRow(page, "feature"));
    const box = (await tree.boundingBox())!;
    await page.mouse.move(box.x + 60, box.y + box.height - 6, { steps: 4 });
    await expect.poll(() => tree.evaluate((element) => element.scrollTop)).toBeGreaterThan(150);
    // The way back up scrolls the other way.
    const lower = await tree.evaluate((element) => element.scrollTop);
    await page.mouse.move(box.x + 60, box.y + 6, { steps: 4 });
    await expect.poll(() => tree.evaluate((element) => element.scrollTop)).toBeLessThan(lower);
    await page.mouse.move(box.x + 60, box.y + box.height - 6, { steps: 4 });
    await expect.poll(() => tree.evaluate((element) => element.scrollHeight - element.clientHeight - element.scrollTop)).toBeLessThan(2);
    // A branch that was scrolled into view is a target.
    await page.mouse.move(box.x + 60, box.y + box.height / 2, { steps: 4 });
    await expect(page.locator('[data-testid="sidebar-row"][data-drop-hover]')).toHaveCount(1);
    await page.mouse.up();
    await expect(dropMenu(page)).toBeVisible();
    expect(repo.git("status", "--short")).toBe("");
  });
});
