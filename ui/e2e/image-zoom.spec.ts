import type { Page } from "@playwright/test";
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect, focusKeys, keycaps } from "./app";
import { keyOf } from "./keys";
import { drawn, frameOf, painted, screenshotPng, writeBytes } from "./pictures";
import { Sandbox, type Repo } from "./repository";
import { selectWorkingTree } from "./writing";

/** Zooming into an image preview and moving inside it (roadmap step 10c), against the real backend. */
const sandbox = new Sandbox();
test.afterAll(async () => sandbox.dispose());
// The key file is in the backend's data folder, which lives as long as the worker.
test.afterEach(({ backend }) => rmSync(join(backend.dataDirectory, "keymap.json"), { force: true }));

const mac = process.platform === "darwin";
const modifier = mac ? "Meta" : "Control";

const level = (page: Page) => page.getByTestId("zoom-level");
const file = (page: Page, name: string) => page.getByTestId("file-entry").filter({ has: page.getByTestId("file-name").getByText(name, { exact: true }) });
const fitted = async (page: Page) => {
  await expect(level(page)).toHaveText(/^\d+%$/);
  // The styles place a fitted picture. Not for one that fits at its actual size, which is drawn as at 100%.
  await expect(page.getByTestId("preview-image-after")).toHaveCSS("transform", "none");
};

/**
 * A repository with three changed screenshots and an icon in the working tree: "shot.png" has the same size on both sides, "sizes.png"
 * does not, "next.png" follows it in the list, and "icon.png" is small.
 */
async function pictures(page: Page, name: string): Promise<Repo> {
  const repo = sandbox.create(name);
  const make = (title: string, width = 1920, height = 1080, paper?: string) => screenshotPng(page, width, height, title, paper);
  writeBytes(repo, "icon.png", await make("i", 24, 24, "#2a7"));
  writeBytes(repo, "next.png", await make("Next before"));
  writeBytes(repo, "shot.png", await make("Before"));
  writeBytes(repo, "sizes.png", await make("Small", 1280, 720));
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Screens");
  writeBytes(repo, "icon.png", await make("j", 24, 24, "#27a"));
  writeBytes(repo, "next.png", await make("Next after"));
  writeBytes(repo, "shot.png", await make("After"));
  writeBytes(repo, "sizes.png", await make("Large", 1920, 1200));
  return repo;
}

async function open(page: Page, repo: Repo, name = "shot.png") {
  await page.request.post("/api/repositories", { data: { path: repo.path } });
  await selectWorkingTree(page);
  await file(page, name).click();
  await fitted(page);
}

/** Turns the wheel over a point of a frame, with the system's modifier when asked. */
async function wheel(page: Page, at: { x: number; y: number }, deltaY: number, held = true, deltaX = 0) {
  await page.mouse.move(at.x, at.y);
  if (held) await page.keyboard.down(modifier);
  await page.mouse.wheel(deltaX, deltaY);
  if (held) await page.keyboard.up(modifier);
}

/** The share of the picture that is under a point of the page. */
async function under(page: Page, side: "before" | "after", at: { x: number; y: number }) {
  const { picture } = await drawn(page, side);
  return { x: (at.x - picture.x) / picture.width, y: (at.y - picture.y) / picture.height };
}

test("opens fitted, shows the actual size pixel for pixel and returns to the fit, with sharp pixels far in", async ({ signedIn: page }) => {
  const repo = await pictures(page, "actual");
  await open(page, repo);
  const before = await drawn(page, "after");
  expect(before.picture.width).toBeLessThanOrEqual(before.frame.width);
  // The frame reaches the bottom of the diff view, inside its padding, and the fitted picture keeps its size in the middle.
  const free = await page.getByTestId("preview-after").evaluate((side) => {
    const view = side.closest(".special")!;
    return view.getBoundingClientRect().bottom - parseFloat(getComputedStyle(view).paddingBottom) - parseFloat(getComputedStyle(view).borderBottomWidth) - side.getBoundingClientRect().bottom;
  });
  expect(Math.abs(free)).toBeLessThan(2);
  expect(before.frame.height).toBeGreaterThan(450);
  expect(before.picture.height).toBeLessThan(before.frame.height / 2);
  await expect(level(page)).toHaveText(`${Math.round((before.picture.width / before.natural.width) * 100)}%`);

  await page.getByTestId("zoom-actual").click();
  await expect(level(page)).toHaveText("100%");
  await expect(level(page)).toHaveAttribute("role", "status");
  const actual = await drawn(page, "after");
  expect([actual.picture.width, actual.picture.height]).toEqual([1920, 1080]);
  expect([actual.frame.width, actual.frame.height]).toEqual([before.frame.width, before.frame.height]);
  await expect(frameOf(page, "after")).toHaveCSS("cursor", "grab");

  for (let step = 0; step < 4; step++) await page.getByTestId("zoom-in").click();
  await expect(level(page)).toHaveText("400%");
  await expect(page.getByTestId("preview-image-after")).toHaveCSS("image-rendering", "pixelated");

  await page.getByTestId("zoom-fit").click();
  await fitted(page);
  expect((await drawn(page, "after")).picture).toEqual(before.picture);
});

test("on a screen with two pixels for one, the actual size gives each pixel of the picture one pixel of the screen", async ({ openApp }) => {
  const page = await openApp(undefined, { deviceScaleFactor: 2 });
  const repo = sandbox.create("dense");
  // Made in a context of one pixel for one, so that the picture is 1600 pixels wide.
  const plain = await openApp();
  writeBytes(repo, "shot.png", await screenshotPng(plain, 1600, 900, "Before"));
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Screen");
  writeBytes(repo, "shot.png", await screenshotPng(plain, 1600, 900, "After"));
  await plain.close();
  await open(page, repo);
  await page.getByTestId("zoom-actual").click();
  await expect(level(page)).toHaveText("100%");
  const { picture, natural } = await drawn(page, "after");
  expect([natural.width, picture.width]).toEqual([1600, 800]);
});

for (const scale of [1.25, 1.5]) {
  test(`at a screen scale of ${scale} the actual size is painted pixel for pixel in a diff view that scrolls`, async ({ openApp }) => {
    const plain = await openApp();
    const repo = sandbox.create(`painted-${scale * 100}`);
    const before = await screenshotPng(plain, 1920, 1080, "Before");
    writeBytes(repo, "shot.png", before);
    writeBytes(repo, "mixed.png", before);
    repo.git("add", "--all");
    repo.git("commit", "--quiet", "--message", "Screen");
    const source = await screenshotPng(plain, 1920, 1080, "After");
    writeBytes(repo, "shot.png", source);
    // Smaller than their frames: one side, and an After that fits at its actual size beside a Before that does not.
    const cropped = await screenshotPng(plain, 317, 203, "Cropped");
    writeBytes(repo, "small.png", cropped);
    writeBytes(repo, "mixed.png", cropped);
    await plain.close();
    const page = await openApp(undefined, { deviceScaleFactor: scale });
    // A window in which the two sides stand one under the other and the diff view scrolls.
    await page.setViewportSize({ width: 1283, height: 811 });
    await open(page, repo);
    const view = page.getByTestId("diff-special");
    const exact = async (when: string, side: "before" | "after") => {
      await expect.poll(async () => {
        const { compared, differing } = await painted(page, side, side === "after" ? source : before);
        return compared > 3000 ? differing : -1;
      }, { message: when }).toBe(0);
    };
    expect(await view.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);

    await page.getByTestId("zoom-actual").click();
    await expect(level(page)).toHaveText("100%");
    await view.evaluate((element) => (element.scrollTop = 0));
    await exact("right after choosing 100%", "before");
    await view.evaluate((element) => (element.scrollTop = element.scrollHeight));
    await exact("after a scroll of the diff view", "after");
    // By the key, which leaves the diff view with its focus ring.
    await view.focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowRight");
    await exact("after a move of the picture", "after");
    await page.setViewportSize({ width: 900, height: 560 });
    await exact("after a resize", "after");

    // A picture that fits at its actual size says 100% from the start, and is painted so. Not in WebKit at 1.25, where a picture at
    // its actual size is not always exact: the size, the window and a resize all count. A Mac, where WebKit runs the app, has the
    // scales 1 and 2.
    if (page.context().browser()!.browserType().name() === "webkit" && scale === 1.25) return;
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const [name, sides] of [["small.png", 1], ["mixed.png", 2]] as const) {
      await file(page, name).click();
      await expect(page.locator(".raster-canvas img")).toHaveCount(sides);
      await expect(level(page)).toHaveText("100%");
      const whole = async (when: string) => {
        await expect.poll(async () => {
          const { compared, differing } = await painted(page, "after", cropped);
          return compared > 3000 ? differing : -1;
        }, { message: `${name} ${when}` }).toBe(0);
      };
      await whole("as it opens");
      await page.getByTestId("zoom-actual").click();
      await whole("after the 100% button");
      await expect(frameOf(page, "after")).not.toHaveCSS("cursor", "grab");
    }
  });
}

test("zooms at the pointer by the wheel and by a double click, and stops at the limits", async ({ signedIn: page }) => {
  const repo = await pictures(page, "pointer");
  await open(page, repo);
  await page.evaluate(() => {
    const seen: boolean[] = [];
    Object.assign(window, { wheels: seen });
    window.addEventListener("wheel", (event) => seen.push(event.defaultPrevented));
  });
  const prevented = () => page.evaluate(() => (window as unknown as { wheels: boolean[] }).wheels.splice(0));
  const start = await drawn(page, "after");
  const fit = (await level(page).textContent())!;
  // A detail to the right of the middle and below it.
  const at = { x: start.picture.x + start.picture.width * 0.6, y: start.picture.y + start.picture.height * 0.6 };
  const detail = await under(page, "after", at);

  await wheel(page, at, -100);
  await expect(level(page)).toHaveText("25%");
  expect(await prevented()).toContain(true);
  await wheel(page, at, -100);
  await expect(level(page)).toHaveText("33%");
  const now = await under(page, "after", at);
  expect(now.x).toBeCloseTo(detail.x, 2);
  expect(now.y).toBeCloseTo(detail.y, 2);

  // Outside a picture the wheel with the modifier is not taken.
  await prevented();
  await wheel(page, { x: start.frame.x + 20, y: start.frame.y - 15 }, -100);
  await expect.poll(prevented).toContain(false);
  await expect(level(page)).toHaveText("33%");

  // At 50% the picture is just higher than the frame, and its edges move it off the point. The next steps bring the detail back.
  for (let step = 0; step < 3; step++) await wheel(page, at, -100);
  await expect(level(page)).toHaveText("100%");
  const further = await under(page, "after", at);
  expect(further.x).toBeCloseTo(detail.x, 2);
  expect(further.y).toBeCloseTo(detail.y, 2);

  for (let step = 0; step < 12; step++) await wheel(page, at, -100);
  await expect(level(page)).toHaveText("800%");
  await expect(page.getByTestId("zoom-in")).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByTestId("zoom-out")).toHaveAttribute("aria-disabled", "false");
  for (let step = 0; step < 14; step++) await wheel(page, at, 100);
  await expect(level(page)).toHaveText(fit);
  await expect(page.getByTestId("zoom-out")).toHaveAttribute("aria-disabled", "true");

  await page.mouse.dblclick(at.x, at.y);
  await expect(level(page)).toHaveText("100%");
  const actual = await under(page, "after", at);
  expect(actual.x).toBeCloseTo(detail.x, 2);
  expect(actual.y).toBeCloseTo(detail.y, 2);
  await page.mouse.dblclick(at.x, at.y);
  await fitted(page);
});

test("shows a small picture at its actual size, and zooms into it", async ({ signedIn: page }) => {
  const repo = await pictures(page, "icon");
  await open(page, repo);
  await file(page, "icon.png").click();
  await expect(level(page)).toHaveText("100%");
  expect((await drawn(page, "after")).picture.width).toBe(24);
  await page.getByTestId("zoom-in").click();
  await expect(level(page)).toHaveText("150%");
  await expect.poll(async () => (await drawn(page, "after")).picture.width).toBe(36);
});

test("moves a zoomed picture by a drag and by the wheel, up to its own edges", async ({ signedIn: page }) => {
  const repo = await pictures(page, "drag");
  await open(page, repo);
  await page.getByTestId("zoom-actual").click();
  const start = await drawn(page, "after");
  const middle = { x: start.frame.x + start.frame.width / 2, y: start.frame.y + start.frame.height / 2 };
  const drag = async (dx: number, dy: number) => {
    await page.mouse.move(middle.x, middle.y);
    await page.mouse.down();
    await page.mouse.move(middle.x + dx, middle.y + dy, { steps: 4 });
    await page.mouse.up();
  };

  await drag(-60, -20);
  await expect.poll(async () => (await drawn(page, "after")).picture.x).toBeCloseTo(start.picture.x - 60, 0);
  expect((await drawn(page, "after")).picture.y).toBeCloseTo(start.picture.y - 20, 0);
  expect((await drawn(page, "before")).center.x).toBeCloseTo((await drawn(page, "after")).center.x, 3);
  await expect(page.getByTestId("diff-special")).toBeFocused();

  // Far to the left: the drag stops at the picture's right edge.
  for (let turn = 0; turn < 8; turn++) await drag(-300, 0);
  await expect.poll(async () => {
    const now = await drawn(page, "after");
    return Math.round(now.picture.x + now.picture.width - now.frame.x - now.frame.width);
  }).toBe(0);
  const edge = await drawn(page, "after");

  // The wheel without a modifier moves it too.
  await wheel(page, middle, 0, false, -100);
  await expect.poll(async () => (await drawn(page, "after")).picture.x).toBeCloseTo(edge.picture.x + 100, 0);
  await wheel(page, middle, 80, false);
  await expect.poll(async () => (await drawn(page, "after")).picture.y).toBeCloseTo(edge.picture.y - 80, 0);
  await expect(level(page)).toHaveText("100%");
});

test("leaves a plain wheel over a fitted picture to the diff view, which scrolls", async ({ signedIn: page }) => {
  const repo = await pictures(page, "scroll");
  await page.setViewportSize({ width: 900, height: 560 });
  await open(page, repo);
  const view = page.getByTestId("diff-special");
  expect(await view.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  const fit = (await level(page).textContent())!;
  const box = (await frameOf(page, "before").boundingBox())!;
  await wheel(page, { x: box.x + box.width / 2, y: box.y + 20 }, 120, false);
  await expect.poll(() => view.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await expect(level(page)).toHaveText(fit);
});

// Window widths at which the frame's height has a fraction of a pixel, so that the drawn place, on whole pixels of the screen, is not
// the place that the picture was given.
for (const [scale, width] of [[1, 901], [1.25, 1054]] as const) {
  test(`at a screen scale of ${scale} a plain wheel at the upper or lower edge of a zoomed picture scrolls the diff view`, async ({ openApp }) => {
    const plain = await openApp();
    const repo = sandbox.create(`edges-${scale * 100}`);
    repo.git("commit", "--quiet", "--allow-empty", "--message", "Start");
    writeBytes(repo, "new.png", await screenshotPng(plain, 1920, 1080, "New"));
    await plain.close();
    const page = await openApp(undefined, { deviceScaleFactor: scale });
    await page.setViewportSize({ width, height: 560 });
    await open(page, repo, "new.png");
    const view = page.getByTestId("diff-special");
    const scrolled = () => view.evaluate((element) => element.scrollTop);
    const end = await view.evaluate((element) => element.scrollHeight - element.clientHeight);
    expect(end).toBeGreaterThan(20);

    for (const down of [true, false]) {
      await page.getByTestId("zoom-fit").click();
      await page.getByTestId("zoom-actual").click();
      await view.evaluate((element, top) => (element.scrollTop = top), down ? 0 : end);
      const outer = (await view.boundingBox())!;
      const frame = (await frameOf(page, "after").boundingBox())!;
      const x = frame.x + frame.width / 2;
      const y = (Math.max(outer.y, frame.y) + Math.min(outer.y + outer.height, frame.y + frame.height)) / 2;
      // The first turns move the picture to its edge, and the ones after that are the diff view's.
      await expect.poll(async () => {
        await wheel(page, { x, y }, down ? 200 : -200, false);
        return Math.abs((await scrolled()) - (down ? end : 0));
      }, { message: down ? "at the lower edge" : "at the upper edge", intervals: [100], timeout: 10_000 }).toBeLessThan(2);
      const now = await drawn(page, "after");
      expect(Math.abs(down ? now.picture.y + now.picture.height - now.frame.y - now.frame.height : now.picture.y - now.frame.y)).toBeLessThan(2);
    }
  });
}

test("Before and After show the same share of each picture, whichever side is acted on", async ({ signedIn: page }) => {
  const repo = await pictures(page, "compare");
  await open(page, repo, "sizes.png");
  const corner = async () => {
    const after = await drawn(page, "after");
    // The very corner of the frame, outside the fitted picture, which stands in the middle.
    return { x: after.frame.x + after.frame.width - 1, y: after.frame.y + 1 };
  };
  const at = await corner();
  for (let step = 0; step < 5; step++) await wheel(page, at, -100);
  await expect(level(page)).not.toHaveText(/^1\d%$/);
  const [before, after] = [await drawn(page, "before"), await drawn(page, "after")];
  expect(after.picture.width / after.natural.width).toBeCloseTo(before.picture.width / before.natural.width, 3);
  // The upper right corner of each. The pointer is a pixel inside the edge, and each step keeps that pixel where it is.
  for (const side of [before, after]) {
    expect(Math.abs(side.picture.x + side.picture.width - (side.frame.x + side.frame.width))).toBeLessThan(10);
    expect(Math.abs(side.picture.y - side.frame.y)).toBeLessThan(5);
  }

  await page.getByTestId("zoom-actual").click();
  const box = (await frameOf(page, "before").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2 - 100, { steps: 4 });
  await page.mouse.up();
  const [left, right] = [await drawn(page, "before"), await drawn(page, "after")];
  expect(right.center.x).toBeCloseTo(left.center.x, 2);
  expect(right.center.y).toBeCloseTo(left.center.y, 2);
});

test("zooms by the keys of the key map, which the controls, the command panel and the shortcuts show", async ({ signedIn: page, backend }) => {
  const repo = await pictures(page, "keys");
  await open(page, repo);
  const view = page.getByTestId("diff-special");
  await view.focus();
  const fit = (await level(page).textContent())!;
  for (const [button, key] of [["zoom-out", "-"], ["zoom-in", "="], ["zoom-fit", "0"], ["zoom-actual", "1"]]) {
    await expect(keycaps(page.getByTestId(button))).toHaveAttribute("aria-label", key);
  }
  await expect(page.getByRole("button", { name: "Zoom in" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Actual size, 100%" })).toBeVisible();
  // The controls are reached by Tab.
  await page.getByTestId("zoom-out").focus();
  await page.keyboard.press(focusKeys.next);
  await expect(page.getByTestId("zoom-in")).toBeFocused();
  await view.focus();

  await page.keyboard.press(keyOf("zoom-in"));
  await expect(level(page)).toHaveText("25%");
  await page.keyboard.press(keyOf("zoom-in"));
  await page.keyboard.press(keyOf("zoom-in"));
  await page.keyboard.press(keyOf("zoom-in"));
  await expect(level(page)).toHaveText("67%");
  const grown = await drawn(page, "after");
  expect(grown.center.x).toBeCloseTo(0.5, 2);
  expect(grown.center.y).toBeCloseTo(0.5, 2);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await expect.poll(async () => (await drawn(page, "after")).picture.x).toBeCloseTo(grown.picture.x - 40, 0);
  expect((await drawn(page, "after")).picture.y).toBeCloseTo(grown.picture.y - 40, 0);
  await page.keyboard.press(keyOf("zoom-out"));
  await expect(level(page)).toHaveText("50%");
  await page.keyboard.press(keyOf("zoom-actual"));
  await expect(level(page)).toHaveText("100%");
  await page.keyboard.press(keyOf("zoom-fit"));
  await expect(level(page)).toHaveText(fit);

  // The plus with Shift, and the plus of the number pad, zoom in too.
  await page.keyboard.press("Shift+Equal");
  await expect(level(page)).toHaveText("25%");
  await page.keyboard.press("NumpadAdd");
  await expect(level(page)).toHaveText("33%");
  await page.keyboard.press("NumpadSubtract");
  await expect(level(page)).toHaveText("25%");
  await page.keyboard.press(keyOf("zoom-fit"));

  await page.keyboard.press(keyOf("command-panel"));
  await page.getByRole("combobox").fill("Actual size of the picture");
  await page.keyboard.press("Enter");
  await expect(level(page)).toHaveText("100%");
  await page.keyboard.press(keyOf("shortcuts"));
  await expect(page.getByRole("dialog")).toContainText("Fit the picture");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();

  // The user's key file changes one.
  writeFileSync(join(backend.dataDirectory, "keymap.json"), '{ "zoom-fit": "Z" }');
  await page.keyboard.press(keyOf("command-panel"));
  await page.getByRole("combobox").fill("Reload key map");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "The key map was read again." })).toBeVisible();
  await expect(keycaps(page.getByTestId("zoom-fit"))).toHaveAttribute("aria-label", "Z");
  await view.focus();
  await page.keyboard.press("z");
  await expect(level(page)).toHaveText(fit);
});

test("Left moves a zoomed picture and goes back from a fitted one, and Escape always goes back", async ({ signedIn: page }) => {
  const repo = await pictures(page, "left");
  await open(page, repo);
  const view = page.getByTestId("diff-special");
  await view.focus();
  await page.keyboard.press(keyOf("zoom-actual"));
  for (let press = 0; press < 40; press++) await page.keyboard.press("ArrowLeft");
  // At the picture's left edge Left still goes nowhere.
  const edge = await drawn(page, "after");
  expect(edge.picture.x).toBeCloseTo(edge.frame.x, 0);
  await expect(view).toBeFocused();

  await page.keyboard.press(keyOf("zoom-fit"));
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByTestId("file-list")).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(view).toBeFocused();
  await page.keyboard.press(keyOf("zoom-actual"));
  await expect(level(page)).toHaveText("100%");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("file-list")).toBeFocused();
});

test("the other keys of the diff work in a zoomed picture, and the next file opens fitted", async ({ signedIn: page }) => {
  const repo = await pictures(page, "others");
  await open(page, repo, "next.png");
  const view = page.getByTestId("diff-special");
  await view.focus();
  await page.keyboard.press(keyOf("zoom-actual"));
  await expect(level(page)).toHaveText("100%");

  await page.keyboard.press(keyOf("next-file"));
  await expect(page.getByTestId("diff-path")).toHaveText("shot.png");
  await fitted(page);

  await view.focus();
  await page.keyboard.press(keyOf("zoom-actual"));
  await page.keyboard.press(keyOf("stage-cursor"));
  await expect.poll(() => repo.git("diff", "--cached", "--name-only").trim()).toBe("shot.png");
  await expect(page.getByTestId("diff-path")).toHaveText("sizes.png");
  await fitted(page);
  await page.keyboard.press(keyOf("zoom-actual"));
  await page.keyboard.press(keyOf("previous-file"));
  await expect(page.getByTestId("diff-path")).toHaveText("next.png");
  await fitted(page);
});

test("a changed version of the picture shows fitted again", async ({ signedIn: page }) => {
  const repo = await pictures(page, "changed");
  await open(page, repo);
  await page.getByTestId("zoom-actual").click();
  await expect(level(page)).toHaveText("100%");
  writeBytes(repo, "shot.png", await screenshotPng(page, 1920, 1080, "Later"));
  await expect(level(page)).not.toHaveText("100%");
  await fitted(page);
});
