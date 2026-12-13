import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { test, expect } from "./app";
import { Repo, Sandbox } from "./repository";

const sandbox = new Sandbox();
test.afterAll(async () => sandbox.dispose());

function pixelPng(red: number, green: number, blue: number, alpha: number, width = 64, height = 48): Buffer {
  const pixels = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const row = y * (width * 4 + 1);
    for (let x = 0; x < width; x++) pixels.set([red, green, blue, alpha], row + 1 + x * 4);
  }
  const chunk = (name: string, data: Buffer): Buffer => {
    const type = Buffer.from(name, "ascii");
    const body = Buffer.concat([type, data]);
    let crc = 0xffffffff;
    for (const byte of body) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    const length = Buffer.alloc(4);
    const checksum = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
    return Buffer.concat([length, body, checksum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(pixels)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const png = pixelPng(250, 40, 120, 128);
const pngAfter = pixelPng(20, 180, 220, 160);
const tallPng = pixelPng(40, 180, 120, 140, 64, 512);
const tallPngAfter = pixelPng(190, 100, 30, 180, 64, 512);
const invalidPng = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from("invalid image")]);

function writeBytes(repo: Repo, path: string, bytes: Buffer): void {
  const full = join(repo.path, path);
  mkdirSync(join(full, ".."), { recursive: true });
  writeFileSync(full, bytes);
}

function commitAll(repo: Repo, message: string): void {
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", message);
}

async function open(page: import("@playwright/test").Page, repo: Repo): Promise<void> {
  await page.request.post("/api/repositories", { data: { path: repo.path } });
}

async function selectCommit(page: import("@playwright/test").Page, subject: string): Promise<void> {
  const row = page.getByTestId("graph").locator("app-graph-row", { has: page.locator(".subject", { hasText: new RegExp(`^${subject}$`) }) });
  await expect(row).toBeVisible();
  await row.click();
  await expect(page.getByTestId("subject")).toHaveText(subject);
}

const file = (page: import("@playwright/test").Page, name: string) =>
  page.getByTestId("file-entry").filter({ has: page.getByTestId("file-name").getByText(name, { exact: true }) });

test.describe("raster image previews", () => {
  test("shows labeled before and after images, binary sizes and transparent checkerboards in both themes", async ({ signedIn: page }) => {
    const repo = sandbox.create("raster-themes");
    writeBytes(repo, "transparent.png", png);
    writeBytes(repo, "tall.png", tallPng);
    commitAll(repo, "Add transparent image");
    writeBytes(repo, "transparent.png", pngAfter);
    writeBytes(repo, "tall.png", tallPngAfter);
    commitAll(repo, "Change image");
    await open(page, repo);
    await selectCommit(page, "Change image");
    await file(page, "transparent.png").click();

    await expect(page.getByTestId("diff-special")).toHaveAttribute("data-kind", "binary");
    await expect(page.getByTestId("binary-sizes")).toContainText("Old:");
    await expect(page.getByTestId("binary-sizes")).toContainText("New:");
    await expect(page.getByTestId("preview-before")).toContainText("Before");
    await expect(page.getByTestId("preview-after")).toContainText("After");
    await expect.poll(() => page.getByTestId("preview-image-before").evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await expect.poll(() => page.getByTestId("preview-image-after").evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await expect(page.getByTestId("preview-image-before")).toHaveAttribute("src", `data:image/png;base64,${png.toString("base64")}`);
    await expect(page.getByTestId("preview-image-after")).toHaveAttribute("src", `data:image/png;base64,${pngAfter.toString("base64")}`);
    await expect(page.locator(".raster-canvas").first()).toHaveCSS("background-image", /linear-gradient/);
    await expect(page.getByTestId("preview-before")).toContainText(`${png.byteLength} B`);
    await expect(page.getByTestId("preview-after")).toContainText(`${pngAfter.byteLength} B`);

    for (const theme of ["light", "dark"] as const) {
      await page.getByTestId(`theme-${theme}`).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(page.getByTestId("preview-image-before")).toBeVisible();
      await expect(page.getByTestId("preview-image-after")).toBeVisible();
    }

    await file(page, "tall.png").click();
    await page.setViewportSize({ width: 800, height: 500 });
    await expect.poll(() => page.getByTestId("preview-image-after").evaluate((image) => (image as HTMLImageElement).naturalHeight)).toBe(512);
    const contained = await page.getByTestId("preview-image-after").evaluate((image) => {
      const bounds = image.getBoundingClientRect();
      const canvas = image.closest(".raster-canvas")!.getBoundingClientRect();
      return bounds.height <= window.innerHeight * 0.42 + 1
        && bounds.width <= canvas.width
        && bounds.height <= canvas.height
        && bounds.right <= canvas.right + 1
        && bounds.bottom <= canvas.bottom + 1;
    });
    expect(contained).toBe(true);
  });

  test("shows only the available side for an added or deleted image", async ({ signedIn: page }) => {
    const repo = sandbox.create("raster-add-delete");
    repo.write("notes.txt", "base\n");
    commitAll(repo, "Base");
    writeBytes(repo, "added.png", png);
    commitAll(repo, "Add image");
    await open(page, repo);

    await selectCommit(page, "Add image");
    await page.setViewportSize({ width: 800, height: 500 });
    await file(page, "added.png").click();
    await expect(page.getByTestId("preview-before")).toHaveCount(0);
    await expect(page.getByTestId("preview-image-after")).toBeVisible();
    await expect(page.getByTestId("binary-sizes")).toContainText("Old: not present");
    await expect(page.getByTestId("raster-previews")).toHaveClass(/single-preview/);
    const addedGeometry = await page.getByTestId("preview-after").evaluate((side) => {
      const image = side.querySelector("img")!;
      return { side: side.getBoundingClientRect().width, row: side.parentElement!.getBoundingClientRect().width, image: image.getBoundingClientRect().width, natural: (image as HTMLImageElement).naturalWidth };
    });
    expect(addedGeometry.side).toBeGreaterThan(addedGeometry.row - 2);
    expect(addedGeometry.image).toBeLessThanOrEqual(addedGeometry.natural + 1);
    const screenshotDir = process.env["SWITCHYARD_SCREENSHOT_DIR"];
    if (screenshotDir) await page.screenshot({ path: join(screenshotDir, "d13-single-image-added.png") });

    repo.git("rm", "--quiet", "added.png");
    commitAll(repo, "Delete image");
    await page.getByTestId("close-diff").click();
    await selectCommit(page, "Delete image");
    await file(page, "added.png").click();
    await expect(page.getByTestId("preview-image-before")).toBeVisible();
    await expect(page.getByTestId("preview-after")).toHaveCount(0);
    await expect(page.getByTestId("binary-sizes")).toContainText("New: not present");
    await expect(page.getByTestId("raster-previews")).toHaveClass(/single-preview/);
    const deletedGeometry = await page.getByTestId("preview-before").evaluate((side) => {
      const image = side.querySelector("img")!;
      return { side: side.getBoundingClientRect().width, row: side.parentElement!.getBoundingClientRect().width, image: image.getBoundingClientRect().width, natural: (image as HTMLImageElement).naturalWidth };
    });
    expect(deletedGeometry.side).toBeGreaterThan(deletedGeometry.row - 2);
    expect(deletedGeometry.image).toBeLessThanOrEqual(deletedGeometry.natural + 1);
    if (screenshotDir) await page.screenshot({ path: join(screenshotDir, "d13-single-image-deleted.png") });
  });

  test("keeps a valid side when the other image fails to decode, and resets failure state across file navigation", async ({ signedIn: page }) => {
    const repo = sandbox.create("raster-decode-failure");
    writeBytes(repo, "broken.png", invalidPng);
    writeBytes(repo, "next.png", png);
    commitAll(repo, "Add images");
    writeBytes(repo, "broken.png", png);
    writeBytes(repo, "next.png", pngAfter);
    commitAll(repo, "Change images");
    await open(page, repo);
    await selectCommit(page, "Change images");

    await file(page, "broken.png").click();
    await expect(page.getByTestId("preview-before").getByText("Preview unavailable")).toBeVisible();
    await expect.poll(() => page.getByTestId("preview-image-after").evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);

    await page.getByTestId("next-file").click();
    await expect(page.getByTestId("diff-path")).toHaveText("next.png");
    await expect(page.getByTestId("preview-image-before")).toBeVisible();
    await expect(page.getByTestId("preview-image-after")).toBeVisible();
    await expect(page.getByText("Preview unavailable")).toHaveCount(0);

    await page.getByTestId("previous-file").click();
    await expect(page.getByTestId("diff-path")).toHaveText("broken.png");
    await expect(page.getByTestId("preview-before").getByText("Preview unavailable")).toBeVisible();
    await expect(page.getByTestId("preview-image-after")).toBeVisible();
  });

  test("refreshes the open working-tree preview when the image changes on disk", async ({ signedIn: page }) => {
    const repo = sandbox.create("raster-working-refresh");
    writeBytes(repo, "working.png", png);
    commitAll(repo, "Add image");
    writeBytes(repo, "working.png", pngAfter);
    await open(page, repo);
    const working = page.locator("app-graph-row.wip");
    await expect(working).toBeVisible();
    await working.click();
    await file(page, "working.png").click();
    await expect(page.getByTestId("preview-image-after")).toHaveAttribute("src", `data:image/png;base64,${pngAfter.toString("base64")}`);

    const refreshed = Buffer.concat([png, Buffer.from([2, 3])]);
    writeBytes(repo, "working.png", refreshed);
    await expect(page.getByTestId("preview-image-after")).toHaveAttribute("src", `data:image/png;base64,${refreshed.toString("base64")}`);
    await expect(page.getByTestId("preview-before")).toBeVisible();
    await expect(page.getByTestId("preview-after")).toBeVisible();
  });

  test("swapping a commit comparison reverses the image sides", async ({ signedIn: page }) => {
    const repo = sandbox.create("raster-comparison-swap");
    writeBytes(repo, "comparison.png", png);
    commitAll(repo, "Shared image");
    repo.git("branch", "feature/image");
    repo.git("switch", "--quiet", "feature/image");
    writeBytes(repo, "comparison.png", pngAfter);
    commitAll(repo, "Feature image");
    repo.git("switch", "--quiet", "main");
    const mainImage = Buffer.concat([png, Buffer.from([8])]);
    writeBytes(repo, "comparison.png", mainImage);
    commitAll(repo, "Main image");
    await open(page, repo);

    const graph = page.getByTestId("graph");
    const main = graph.locator("app-graph-row", { has: page.locator(".subject", { hasText: /^Main image$/ }) });
    const feature = graph.locator("app-graph-row", { has: page.locator(".subject", { hasText: /^Feature image$/ }) });
    await main.click();
    await feature.click({ modifiers: ["ControlOrMeta"] });
    await expect(page.getByTestId("comparison-panel")).toBeVisible();
    await file(page, "comparison.png").click();
    const beforeSource = await page.getByTestId("preview-image-before").getAttribute("src");
    const afterSource = await page.getByTestId("preview-image-after").getAttribute("src");
    expect(beforeSource).not.toBe(afterSource);

    await page.getByTestId("comparison-swap").click();
    await expect(page.getByTestId("diff-view")).toHaveCount(0);
    await file(page, "comparison.png").click();
    await expect(page.getByTestId("preview-image-before")).toHaveAttribute("src", afterSource!);
    await expect(page.getByTestId("preview-image-after")).toHaveAttribute("src", beforeSource!);
  });
});
