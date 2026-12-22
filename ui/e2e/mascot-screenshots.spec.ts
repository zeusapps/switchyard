import type { Locator, Page } from "@playwright/test";
import { join } from "node:path";
import { test, expect } from "./app";
import { removeFolder, Repo, Sandbox } from "./repository";

// Takes the review pictures of the mascot. It writes nothing unless SWITCHYARD_SCREENSHOT_DIR names a folder.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");
const prefix = process.env["SWITCHYARD_SCREENSHOT_PREFIX"] ?? "mascot";
const shot = (name: string) => join(folder!, `${prefix}-${name}.png`);

/**
 * Every picture hides the folder paths that the page shows, because a sandbox folder lies below the home folder of whoever runs
 * this and the pictures are committed.
 */
async function snap(target: Page | Locator, name: string, clip?: { x: number; y: number; width: number; height: number }): Promise<void> {
  if ("page" in target) await target.screenshot({ path: shot(name), mask: [target.page().locator(".path")] });
  else await target.screenshot({ path: shot(name), mask: [target.locator(".path")], clip });
}

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

const mascot = (page: Page) => page.getByRole("button", { name: "Raccoon switchman" });
const graph = (page: Page) => page.getByTestId("graph");

function repo(name: string, branches = 0): Repo {
  const created = sandbox.create(name);
  created.commit("Start the project");
  for (let index = 0; index < branches; index++) created.git("branch", `feature/branch-${String(index).padStart(2, "0")}`);
  return created;
}

async function open(page: Page, created: Repo): Promise<string> {
  const response = await page.request.post("/api/repositories", { data: { path: created.path } });
  return (await response.json()).id;
}

async function settle(page: Page): Promise<void> {
  await expect(page.getByTestId("steam")).toHaveCount(0);
  // For the picture: the drawing has finished moving.
  await page.waitForTimeout(150);
}

/** The pictures of each pose: the drawing as the page has it, at the size of home and at the size of the main view. */
async function sheet(page: Page, poses: Record<string, string>, name: string): Promise<void> {
  await page.evaluate((drawings) => {
    const overlay = document.createElement("div");
    overlay.id = "pose-sheet";
    overlay.style.cssText = `position:fixed;inset:0;z-index:99999;background:var(--page);padding:12px;display:flex;flex-wrap:wrap;gap:8px;align-content:flex-start;font:12px sans-serif;color:var(--text)`;
    for (const [label, markup] of Object.entries(drawings)) {
      for (const width of [124, 216]) {
        const cell = document.createElement("figure");
        cell.style.cssText = `margin:0;width:${width}px`;
        cell.innerHTML = `${markup}<figcaption>${label} ${width === 124 ? "home" : "main"}</figcaption>`;
        const svg = cell.querySelector("svg")!;
        svg.style.cssText = "display:block;width:100%;height:auto";
        // The sidebar's color on the strip, the page color under the main view.
        cell.style.background = width === 124 ? "var(--surface-subtle)" : "var(--page)";
        overlay.append(cell);
      }
    }
    document.body.append(overlay);
  }, poses);
  await snap(page, name);
  await page.evaluate(() => document.getElementById("pose-sheet")?.remove());
}

async function drawing(page: Page): Promise<string> {
  // Unique gradient ids are kept, so the copies do not share paint with the live drawing.
  return mascot(page).locator("svg").evaluate((svg) => {
    const copy = svg.cloneNode(true) as SVGElement;
    const stamp = `copy${Math.random().toString(36).slice(2, 7)}`;
    return copy.outerHTML.replaceAll(/sy-mascot-(\d+)/g, `${stamp}-$1`);
  });
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme, viewport: { width: 1200, height: 760 } });

    test("every pose", async ({ openApp }) => {
      const poses: Record<string, string> = {};
      let hold: Promise<void> = Promise.resolve();
      let release!: () => void;
      let slow = false;
      let slowSearch = false;
      const page = await openApp(async (page) => {
        await page.addInitScript(() => { document.hasFocus = () => true; });
        await page.route(/\/api\/repositories\/[^/]+\/graph\?/, async (route) => {
          if (slow) await hold;
          await route.continue();
        });
        await page.route(/\/api\/repositories\/[^/]+\/search\?/, async (route) => {
          if (slowSearch) await hold;
          await route.continue();
        });
      });
      await expect(mascot(page)).toHaveAttribute("data-pose", "napping");
      poses["napping"] = await drawing(page);
      await snap(page, `${scheme}-main-napping-window`);

      const created = repo(`poses-${scheme}`);
      const id = await open(page, created);
      await expect(graph(page).locator("app-graph-row").first()).toBeVisible();
      await settle(page);
      poses["resting"] = await drawing(page);
      await snap(page, `${scheme}-home-resting-window`);
      await snap(page.getByTestId("mascot-home"), `${scheme}-home-strip`);

      await mascot(page).click();
      poses["cap-tip"] = await drawing(page);
      // For the picture: a moment inside the animation of this pose.
      await page.waitForTimeout(450);
      await snap(page.getByTestId("mascot-home"), `${scheme}-home-cap-tip-moving`);

      created.write("outside.txt", "x");
      await expect(mascot(page)).toHaveAttribute("data-pose", "ear-perk");
      poses["ear-perk"] = await drawing(page);
      // For the picture: a moment inside the animation of this pose.
      await page.waitForTimeout(250);
      await snap(page.getByTestId("mascot-home"), `${scheme}-home-ear-perk-moving`);
      await expect(mascot(page)).toHaveAttribute("data-pose", "resting");

      await page.keyboard.press("ControlOrMeta+f");
      await graph(page).locator("app-graph-row").first().click();
      await page.keyboard.press("ControlOrMeta+f");
      hold = new Promise<void>((done) => { release = done; });
      slowSearch = true;
      await page.getByTestId("search-input").fill("slow");
      await expect(mascot(page)).toHaveAttribute("data-pose", "searching");
      poses["searching"] = await drawing(page);
      await snap(page, `${scheme}-home-searching-window`);
      slowSearch = false;
      release();
      await page.getByTestId("search-input").fill("nothing matches here");
      await expect(mascot(page)).toHaveAttribute("data-pose", "shrug");
      poses["shrug"] = await drawing(page);
      // For the picture: a moment inside the animation of this pose.
      await page.waitForTimeout(350);
      await snap(page.getByTestId("mascot-home"), `${scheme}-home-shrug-moving`);
      await page.keyboard.press("Escape");

      await page.request.delete(`/api/repositories/${id}`);
      // For the picture: the steam is leaving.
      await page.waitForTimeout(380);
      await snap(page.getByTestId("mascot-home"), `${scheme}-steam-leaving`);
      // For the picture: the steam is arriving.
      await page.waitForTimeout(550);
      await snap(page, `${scheme}-steam-arriving-main`);
      await settle(page);
      await snap(page, `${scheme}-lantern-left-behind`);

      hold = new Promise<void>((done) => { release = done; });
      slow = true;
      const next = repo(`reading-${scheme}`);
      await open(page, next);
      await expect(mascot(page)).toHaveAttribute("data-pose", "reading");
      // For the picture: a moment inside the animation of this pose.
      await page.waitForTimeout(300);
      poses["reading"] = await drawing(page);
      await snap(page, `${scheme}-home-reading-window`);
      slow = false;
      release();
      await page.request.delete(`/api/repositories/${(await (await page.request.get("/api/repositories")).json()).tabs[0].id}`);

      const gone = repo(`gone-${scheme}`);
      const goneId = await open(page, gone);
      await expect(graph(page).locator("app-graph-row").first()).toBeVisible();
      await removeFolder(gone.path);
      await page.request.post(`/api/repositories/${goneId}/check`);
      await expect(mascot(page)).toHaveAttribute("data-pose", "problem");
      await settle(page);
      poses["problem"] = await drawing(page);
      await snap(page, `${scheme}-home-problem-window`);

      await sheet(page, poses, `${scheme}-poses`);
    });

    test("a long list, the minimum window and the top bar", async ({ openApp }) => {
      const page = await openApp(undefined, { viewport: { width: 800, height: 500 } });
      await open(page, repo(`long-${scheme}`, 60));
      await expect(graph(page).locator("app-graph-row").first()).toBeVisible();
      await settle(page);
      await snap(page, `${scheme}-minimum-window`);
      await page.getByTestId("sidebar-tree").evaluate((tree) => { tree.scrollTop = tree.scrollHeight; });
      await snap(page, `${scheme}-long-list-scrolled-to-end`);
      await snap(page.locator("header"), `${scheme}-top-bar-icon`);
    });

    test("close-ups of the feet and the lantern on the rail", async ({ openApp }) => {
      const page = await openApp(undefined, { viewport: { width: 900, height: 560 }, deviceScaleFactor: 4 });
      const id = await open(page, repo(`rail-${scheme}`));
      await expect(mascot(page)).toHaveAttribute("data-pose", "resting");
      await settle(page);
      const strip = (await page.getByTestId("mascot-home").boundingBox())!;
      await snap(page, `on-the-rail-${scheme}-feet`, { x: 0, y: strip.y + strip.height - 40, width: 160, height: 40 });
      await page.request.delete(`/api/repositories/${id}`);
      await expect(mascot(page)).toHaveAttribute("data-pose", "napping");
      await settle(page);
      await snap(page, `on-the-rail-${scheme}-lantern`, { x: 0, y: strip.y + strip.height - 60, width: 160, height: 60 });
    });

    test("the corner on eight themes", async ({ openApp }) => {
      const page = await openApp(undefined, { viewport: { width: 900, height: 560 } });
      const created = repo(`themes-${scheme}`, 8);
      await open(page, created);
      const themes = scheme === "light"
        ? ["light-plus", "solarized-light", "catppuccin-latte", "github-light"]
        : ["dark-plus", "one-dark-pro", "dracula", "nord", "github-dark-high-contrast"];
      for (const theme of themes) {
        await page.context().request.put("/api/preferences", { data: scheme === "light" ? { theme: "light", lightTheme: theme } : { theme: "dark", darkTheme: theme } });
        await page.reload();
        await expect(mascot(page)).toHaveAttribute("data-pose", "resting");
        await settle(page);
        await snap(page, `theme-${theme}`, { x: 0, y: 330, width: 300, height: 230 });
      }
    });
  });
}
