import { test, expect } from "./app";

const sidebar = (page: import("@playwright/test").Page) => page.getByRole("separator", { name: "Resize sidebar" });
const details = (page: import("@playwright/test").Page) => page.getByRole("separator", { name: "Resize details panel" });

test("the window has a tab bar, sidebar, main view, details panel and status bar", async ({ signedIn: page }) => {
  await expect(page.getByRole("navigation", { name: "Repository tabs" })).toBeAttached();
  await expect(page.getByRole("complementary", { name: "Repository" })).toBeVisible();
  await expect(page.getByRole("main")).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Details" })).toBeVisible();
  await expect(page.getByTestId("status")).toBeVisible();
});

test("the sidebar can be resized with the keyboard and the size is remembered", async ({ signedIn: page }) => {
  const handle = sidebar(page);
  await expect(handle).toHaveAttribute("aria-valuenow", "280");
  await expect(handle).toHaveAttribute("aria-valuemin", "180");

  await handle.focus();
  await page.keyboard.press("ArrowRight");
  await expect(handle).toHaveAttribute("aria-valuenow", "296");
  await page.keyboard.press("Shift+ArrowLeft");
  await expect(handle).toHaveAttribute("aria-valuenow", "232");
  await page.keyboard.press("Home");
  await expect(handle).toHaveAttribute("aria-valuenow", "180");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("complementary", { name: "Repository" })).toHaveJSProperty("clientWidth", 195); // 196 minus the border

  await expect.poll(async () => (await page.request.get("/api/preferences").then((r) => r.json())).sidebarWidth).toBe(196);
  await page.reload();
  await expect(sidebar(page)).toHaveAttribute("aria-valuenow", "196");
});

test("the details panel grows to the left, and double-click brings back the default size", async ({ signedIn: page }) => {
  const handle = details(page);
  await handle.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(handle).toHaveAttribute("aria-valuenow", "376");
  await handle.dblclick();
  await expect(handle).toHaveAttribute("aria-valuenow", "360");
});

test("dragging with the mouse resizes the area and saves once", async ({ signedIn: page }) => {
  const saves: string[] = [];
  page.on("request", (request) => request.method() === "PUT" && saves.push(request.url()));
  await expect(sidebar(page)).toHaveAttribute("aria-valuenow", "280");
  const box = (await sidebar(page).boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + 100;

  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let step = 1; step <= 40; step++) await page.mouse.move(x + step * 3, y);
  await page.mouse.up();

  await expect(sidebar(page)).toHaveAttribute("aria-valuenow", "400");
  await expect.poll(async () => (await page.request.get("/api/preferences").then((r) => r.json())).sidebarWidth).toBe(400);
  expect(saves).toHaveLength(1);
});

test("the main view keeps its room in a small window", async ({ openApp }) => {
  const page = await openApp(undefined, { viewport: { width: 900, height: 600 } });
  await sidebar(page).focus();
  await page.keyboard.press("End");
  await details(page).focus();
  await page.keyboard.press("End");

  await expect.poll(async () => (await page.getByRole("main").boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(360);
  await expect(sidebar(page)).toHaveAttribute("aria-valuemax", /^\d+$/);
});

test("a window smaller than the minimum still has a usable layout", async ({ openApp }) => {
  const page = await openApp(undefined, { viewport: { width: 560, height: 360 } });

  await expect.poll(async () => (await page.getByRole("main").boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(200);
  await expect(page.getByRole("heading", { name: "No repository open" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
