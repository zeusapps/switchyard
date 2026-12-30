import type { Locator, Page } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Repo } from "./repository";

/** A picture of a window with text in it, drawn by the browser, so that a spec has a "screenshot" of a given size. */
export async function screenshotPng(page: Page, width: number, height: number, title: string, paper = "#fff"): Promise<Buffer> {
  const other = await page.context().newPage();
  await other.setViewportSize({ width, height });
  const rows = Array.from({ length: Math.ceil(height / 22) }, (_, index) => `<div>${String(index + 1).padStart(3, "0")} · ${title}: the quick brown fox jumps over the lazy dog, 0123456789 · ${"status ok · ".repeat(12)}</div>`).join("");
  await other.setContent(
    `<style>body{margin:0;font:14px/22px system-ui;background:${paper};color:#1d2330;white-space:nowrap;overflow:hidden}header{position:absolute;right:0;top:0;width:260px;height:90px;background:#d8481c;color:#fff;font-size:28px;line-height:90px;text-align:center}div{padding:0 12px}</style>${rows}${width < 300 ? "" : `<header>${title}</header>`}`,
  );
  const picture = await other.screenshot();
  await other.close();
  return picture;
}

export function writeBytes(repo: Repo, path: string, bytes: Buffer): void {
  writeFileSync(join(repo.path, path), bytes);
}

export interface Drawn {
  /** The drawn picture and its frame, in the page. */
  picture: { x: number; y: number; width: number; height: number };
  frame: { x: number; y: number; width: number; height: number };
  natural: { width: number; height: number };
  /** The share of the picture that stands in the middle of the frame. */
  center: { x: number; y: number };
}

/** Where a side's picture is drawn now. */
export function drawn(page: Page, side: "before" | "after"): Promise<Drawn> {
  return page.getByTestId(`preview-image-${side}`).evaluate((image: HTMLImageElement) => {
    const box = (element: Element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x, y, width, height };
    };
    const picture = box(image);
    const frame = box(image.parentElement!);
    return {
      picture,
      frame,
      natural: { width: image.naturalWidth, height: image.naturalHeight },
      center: { x: (frame.x + frame.width / 2 - picture.x) / picture.width, y: (frame.y + frame.height / 2 - picture.y) / picture.height },
    };
  });
}

export const frameOf = (page: Page, side: "before" | "after"): Locator => page.getByTestId(`preview-${side}`).locator(".raster-canvas");

/**
 * How many painted pixels of a side differ from the source picture, in the part of the picture that is in view. The layout's rectangles
 * can stand on whole pixels of the screen while the paint does not, so only the painted pixels show a resampled picture. The paint may
 * be up to two screen pixels from where the rectangles say, because the browser rounds a scrolling view and what is in it each on its
 * own. The best of the near places covers that: the pixels are compared as strictly at each, and a resampled picture matches none.
 */
export async function painted(page: Page, side: "before" | "after", source: Buffer): Promise<{ compared: number; differing: number }> {
  const screen = await page.screenshot();
  return page.getByTestId(`preview-image-${side}`).evaluate(async (image: HTMLImageElement, [screen, source]) => {
    const pixels = async (base64: string) => {
      // Without "fetch", which the app's content policy does not let read a "data:" address.
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
      // A canvas of the page: WebKit for Windows has no "OffscreenCanvas".
      const canvas = Object.assign(document.createElement("canvas"), { width: bitmap.width, height: bitmap.height });
      const context = canvas.getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      return context.getImageData(0, 0, bitmap.width, bitmap.height);
    };
    const [shown, picture] = [await pixels(screen!), await pixels(source!)];
    const ratio = window.devicePixelRatio;
    const view = image.closest<HTMLElement>(".special")!;
    const [box, frame, outer] = [image, image.parentElement!, view].map((element) => element.getBoundingClientRect());
    // Inside the border of the diff view, which is its focus ring.
    const inside = new DOMRect(outer!.x + view.clientLeft, outer!.y + view.clientTop, view.clientWidth, view.clientHeight);
    // Above the rounded corners of the side's card, which clip the picture and blend its pixels.
    const card = image.closest(".raster-side")!;
    const corner = parseFloat(getComputedStyle(card).borderBottomLeftRadius);
    const { x, y, width, height } = card.getBoundingClientRect();
    const boxes = [box!, frame!, inside, new DOMRect(x, y, width, height - corner), new DOMRect(0, 0, window.innerWidth, window.innerHeight)];
    // Two screen pixels inside each edge, away from the borders of the frames.
    const left = Math.ceil(Math.max(...boxes.map((each) => each.left)) * ratio) + 2;
    const top = Math.ceil(Math.max(...boxes.map((each) => each.top)) * ratio) + 2;
    const right = Math.floor(Math.min(...boxes.map((each) => each.right)) * ratio) - 2;
    const bottom = Math.floor(Math.min(...boxes.map((each) => each.bottom)) * ratio) - 2;
    let differing = Number.POSITIVE_INFINITY;
    // The nearest places first; an exact one ends the search.
    const near = [0, -1, 1, -2, 2];
    for (const dx of near) {
      for (const dy of near) {
        if (differing === 0) break;
        const [originX, originY] = [Math.round(box!.left * ratio) + dx, Math.round(box!.top * ratio) + dy];
        let count = 0;
        for (let y = top; y < bottom; y++) {
          for (let x = left; x < right; x++) {
            const at = (y * shown.width + x) * 4;
            const from = ((y - originY) * picture.width + x - originX) * 4;
            if ([0, 1, 2].some((channel) => Math.abs(shown.data[at + channel]! - picture.data[from + channel]!) > 8)) count++;
          }
        }
        differing = Math.min(differing, count);
      }
    }
    return { compared: Math.max(0, right - left) * Math.max(0, bottom - top), differing };
  }, [screen.toString("base64"), source.toString("base64")]);
}
