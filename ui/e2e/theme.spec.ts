import { test, expect } from "./app";

const pageColor = (page: import("@playwright/test").Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor === "rgba(0, 0, 0, 0)" ? getComputedStyle(document.documentElement).backgroundColor : getComputedStyle(document.body).backgroundColor);
const scheme = (page: import("@playwright/test").Page) => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);

test("the system theme follows the operating system without a restart", async ({ openApp }) => {
  const page = await openApp(undefined, { colorScheme: "dark" });
  await expect(page.getByTestId("status")).toHaveText("Connected");
  expect(await scheme(page)).toBe("dark");
  const dark = await pageColor(page);

  await page.emulateMedia({ colorScheme: "light" });

  await expect.poll(() => scheme(page)).toBe("light");
  expect(await pageColor(page)).not.toBe(dark);
});

test("a chosen theme is used whatever the system says, and is remembered", async ({ openApp }) => {
  const page = await openApp(undefined, { colorScheme: "dark" });

  await page.getByTestId("theme-light").click();
  await expect(page.getByTestId("theme-light")).toHaveAttribute("aria-pressed", "true");
  expect(await scheme(page)).toBe("light");
  await expect.poll(async () => (await page.request.get("/api/preferences").then((r) => r.json())).theme).toBe("light");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await scheme(page)).toBe("light");

  await page.getByTestId("theme-system").click();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme");
  expect(await scheme(page)).toBe("dark");
});

test("the saved theme is already in place when the interface first appears", async ({ openApp }) => {
  const page = await openApp(async (page) => {
    await page.context().request.put("/api/preferences", { data: { theme: "light" } });
  }, { colorScheme: "dark" });

  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("a failed save does not lose the theme of the running window and is shown quietly", async ({ openApp }) => {
  const page = await openApp(async (page) => {
    await page.route("**/api/preferences", (route) => (route.request().method() === "PUT" ? route.fulfill({ status: 500 }) : route.continue()));
  });

  await page.getByTestId("theme-dark").click();

  await expect(page.getByTestId("save-failed")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
