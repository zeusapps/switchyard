import type { Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "./app";
import { Repo, Sandbox } from "./repository";
import { selectWorkingTree } from "./writing";

const sandbox = new Sandbox();
test.afterAll(async () => {
  await sandbox.dispose();
});

// The review screenshots are taken only when SWITCHYARD_SCREENSHOT_DIR names a folder.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];

const list = (page: Page) => page.getByTestId("file-list");
const sticky = (page: Page) => page.getByTestId("file-group-sticky");

/** 200 modified files in 20 folders, and 60 staged ones. */
function longTree(name: string): Repo {
  const repo = sandbox.create(name);
  for (let index = 0; index < 200; index++) repo.write(`dir${String(index % 20).padStart(2, "0")}/file${String(index).padStart(3, "0")}.txt`, "one\n");
  for (let index = 0; index < 60; index++) repo.write(`staged/s${index}.txt`, "one\n");
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Start");
  for (let index = 0; index < 200; index++) repo.write(`dir${String(index % 20).padStart(2, "0")}/file${String(index).padStart(3, "0")}.txt`, "one\ntwo\n");
  for (let index = 0; index < 60; index++) repo.write(`staged/s${index}.txt`, "one\ntwo\n");
  repo.git("add", "staged");
  return repo;
}

async function openWorkingTree(page: Page, repo: Repo, mode: "path" | "tree") {
  await page.request.post("/api/repositories", { data: { path: repo.path } });
  await selectWorkingTree(page);
  await expect(page.getByTestId("file-group").first()).toContainText("Unstaged");
  if (mode === "tree") await page.getByTestId("mode-tree").click();
  await expect(list(page)).toBeVisible();
}

const scrollTo = (page: Page, offset: "half" | "end" | number) =>
  list(page).evaluate((element, to) => {
    element.scrollTop = to === "half" ? (element.scrollHeight - element.clientHeight) / 2 : to === "end" ? element.scrollHeight : to;
  }, offset);


for (const mode of ["path", "tree"] as const) {
  const label = mode === "path" ? "list" : "tree";

  test(`in the ${label} the header of a long group stays at the top, and the next header takes its place`, async ({ signedIn: page }) => {
    const repo = longTree(`sticky-${label}`);
    await openWorkingTree(page, repo, mode);

    // Before any scrolling the real header is the first row, so no second one is drawn.
    await expect(sticky(page)).toHaveCount(0);

    await scrollTo(page, mode === "path" ? 2600 : "half");
    await expect(sticky(page)).toBeVisible();
    await expect(sticky(page)).toContainText("Unstaged");
    await expect(page.getByTestId("group-count-sticky")).toHaveText("200 files");
    const top = (await list(page).boundingBox())!.y;
    expect((await sticky(page).boundingBox())!.y).toBeLessThan(top + 4);

    // The next group arrives: the Staged header replaces it.
    // The Unstaged header is the first row, then its 200 files (and 20 folders in the tree), then the Staged header.
    const next = (mode === "path" ? 201 : 221) * 26;
    await scrollTo(page, next - 10);
    // Ten pixels before the header arrives, the pinned one is partly pushed out.
    await expect(sticky(page)).toContainText("Unstaged");
    await expect.poll(async () => (await sticky(page).boundingBox())!.y + (await sticky(page).boundingBox())!.height - top).toBeLessThan(26);
    await scrollTo(page, next + 5);
    await expect(sticky(page)).toContainText("Staged");
    await expect(sticky(page)).not.toContainText("Unstaged");
    await expect(page.getByTestId("unstage-all-sticky")).toBeVisible();
    await expect(page.getByTestId("stage-all-sticky")).toHaveCount(0);

    // Stage all works from the sticky header, by mouse, and a click on its text keeps the focus in the list.
    await scrollTo(page, "half");
    await expect(page.getByTestId("stage-all-sticky")).toBeVisible();
    await list(page).focus();
    await sticky(page).getByText("Unstaged").click();
    await expect(list(page)).toBeFocused();
    await page.getByTestId("stage-all-sticky").click();
    await expect(page.getByTestId("file-group")).toHaveCount(1);
    await expect(page.getByTestId("file-group")).toContainText("Staged");
  });
}

test("the mouse wheel over the pinned header scrolls the list, and the copy is hidden from screen readers", async ({ signedIn: page }) => {
  const repo = longTree("sticky-wheel");
  await openWorkingTree(page, repo, "path");
  await scrollTo(page, 2600);
  await expect(sticky(page)).toBeVisible();
  await expect(page.locator(".sticky-clip")).toHaveAttribute("aria-hidden", "true");
  const box = (await sticky(page).boundingBox())!;
  await page.mouse.move(box.x + 40, box.y + box.height / 2);
  const before = await list(page).evaluate((element) => element.scrollTop);
  await page.mouse.wheel(0, 260);
  await expect.poll(() => list(page).evaluate((element) => element.scrollTop)).toBeGreaterThan(before);
});

test("a row that the keyboard moves up to is shown below the sticky header", async ({ signedIn: page }) => {
  const repo = longTree("sticky-keys");
  await openWorkingTree(page, repo, "path");
  await scrollTo(page, 2600);
  await expect(sticky(page)).toBeVisible();
  // The first row that shows below the header; the one above it is under the header.
  const bottom = (await sticky(page).boundingBox())!.y + (await sticky(page).boundingBox())!.height;
  const at = await page.getByTestId("file-entry").evaluateAll((rows, edge) => rows.findIndex((row) => row.getBoundingClientRect().top >= edge - 1), bottom);
  expect(at).toBeGreaterThanOrEqual(0);
  const first = page.getByTestId("file-entry").nth(at);
  const name = await first.getByTestId("file-name").textContent();
  await first.click();
  await page.keyboard.press("ArrowUp");
  const cursor = page.locator(".row.cursor");
  await expect(cursor).toBeVisible();
  await expect(cursor).not.toContainText(name!);
  await expect.poll(async () => (await cursor.boundingBox())!.y).toBeGreaterThanOrEqual(bottom - 1);
});

/**
 * The colors of the pixels of a column of the screen, top to bottom: the page itself is drawn into a canvas, so that no image library is needed.
 */
async function pixelColumn(page: Page, x: number, y: number, height: number): Promise<string[]> {
  const data = (await page.screenshot({ clip: { x, y, width: 2, height } })).toString("base64");
  return page.evaluate(async (encoded) => {
    const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d")!;
    context.drawImage(bitmap, 0, 0);
    const pixels = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
    return Array.from({ length: bitmap.height }, (_, row) => `${pixels[row * bitmap.width * 4]},${pixels[row * bitmap.width * 4 + 1]},${pixels[row * bitmap.width * 4 + 2]}`);
  }, data);
}

// At a fractional scaling a border of 1px is drawn a whole device pixel wide, which is less than a CSS pixel (two thirds at 1.5), so a header placed 1px
// inside the list left a device pixel of the scrolled rows showing between the border and the header. The header meets the inner edges exactly instead.
// Chromium emulates a scaling without this rounding of the border, so its browser is started at the scaling itself, as a window on a scaled display is.
// Only the test that opens the page without an emulated viewport sees that scaling; the other tests of this file keep their emulated scale of 1.
const scale = 1.5;
const webkit = process.platform === "darwin" || process.env["SWITCHYARD_BROWSER"] === "webkit";
test.use({ launchOptions: async ({ launchOptions }, use) => use(webkit ? launchOptions : { ...launchOptions, args: [...(launchOptions.args ?? []), `--force-device-scale-factor=${scale}`, "--window-size=1440,900"] }) });

for (const scheme of ["light", "dark"] as const) {
  test(`at ${scale}x scaling in the ${scheme} theme the pinned header meets the list's inner edges`, async ({ openApp, browserName }) => {
    // WebKit snaps positions to whole device pixels, so its boxes are within one device pixel of the exact edge.
    const tolerance = browserName === "webkit" ? 1 / scale : 0.01;
    const page = await openApp(undefined, webkit ? { deviceScaleFactor: scale, colorScheme: scheme } : { viewport: null, colorScheme: scheme });
    expect(await page.evaluate(() => devicePixelRatio)).toBeCloseTo(scale, 2);
    const repo = longTree(`sticky-edges-${scale}-${scheme}`);
    await openWorkingTree(page, repo, "path");
    for (const offset of [2600, 2613]) {
      await scrollTo(page, offset);
      await expect(sticky(page)).toBeVisible();
      const edges = await page.evaluate(() => {
        const box = (element: Element) => element.getBoundingClientRect();
        const listElement = document.querySelector("[data-testid=file-list]")!;
        // The inner edges: the list's own border, if it has one, is as wide as the style says, not as the rounded clientTop. A border of the element around it is above the list's box.
        const border = parseFloat(getComputedStyle(listElement).borderTopWidth);
        const rows = box(listElement.querySelector(".cdk-virtual-scroll-content-wrapper")!);
        const inner = { top: box(listElement).top + border, left: rows.left };
        const clip = box(document.querySelector(".sticky-clip")!);
        const probe = (x: number, y: number) => document.elementFromPoint(x, y)?.closest(".sticky-clip") !== null;
        const e = 0.4;
        return {
          top: clip.top - inner.top,
          left: clip.left - inner.left,
          right: clip.right - rows.right,
          gaps: [
            probe(inner.left + e, inner.top + e),
            probe(inner.left + e, inner.top + 13),
            probe((inner.left + rows.right) / 2, inner.top + e),
            probe(rows.right - e, inner.top + 6),
            probe(rows.right - 0.4, inner.top + 13)
          ]
        };
      });
      expect(Math.abs(edges.top)).toBeLessThan(tolerance);
      expect(Math.abs(edges.left)).toBeLessThan(tolerance);
      expect(Math.abs(edges.right)).toBeLessThan(tolerance);
      // The probes sit just inside the corners and edges. The corner points may fall in the rounded corner, whose outside belongs to no row.
      expect(edges.gaps.slice(1)).toEqual([true, true, true, true]);

      // And what is drawn: down a column left of the header's text, from the border to the header, no pixel has the color of the scrolled rows.
      const at = await page.evaluate(() => {
        const r = document.querySelector("app-file-list")!.getBoundingClientRect();
        return { x: r.left + 6, y: Math.floor(r.top) - 2 };
      });
      const column = await pixelColumn(page, at.x, at.y, 60);
      const header = column[Math.round(scale * 12)];
      const rowsColor = column[column.length - 2];
      expect(header).not.toBe(rowsColor);
      const headerStart = column.findIndex((color, row) => row > 2 && color === header);
      expect(headerStart).toBeGreaterThan(2);
      expect(column.slice(0, headerStart).filter((color) => color === rowsColor)).toEqual([]);
    }
    if (folder) {
      mkdirSync(folder, { recursive: true });
      const box = (await list(page).boundingBox())!;
      await page.screenshot({ path: join(folder, `corner-${scale}-${scheme}.png`), clip: { x: Math.max(0, box.x - 6), y: Math.max(0, box.y - 6), width: 120, height: 60 } });
      await page.screenshot({ path: join(folder, `corner-right-${scale}-${scheme}.png`), clip: { x: box.x + box.width - 114, y: Math.max(0, box.y - 6), width: 120, height: 60 } });
    }
  });
}

// Only the look depends on the theme.
for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme });

    test("the pinned header is opaque", async ({ signedIn: page }) => {
      const repo = longTree(`sticky-look-${scheme}`);
      await openWorkingTree(page, repo, "path");
      await scrollTo(page, 2600);
      await expect(sticky(page)).toBeVisible();
      // The row under it is not read through it.
      expect(await sticky(page).evaluate((element) => getComputedStyle(element).backgroundColor)).not.toMatch(/rgba\(.*, 0\)|transparent/);
      if (folder) {
        mkdirSync(folder, { recursive: true });
        await page.locator("app-details-panel").screenshot({ path: join(folder, `dev-002-list-${scheme}.png`) });
      }
    });
  });
}
