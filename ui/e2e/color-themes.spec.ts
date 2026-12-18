import type { Page } from "@playwright/test";
import { test, expect } from "./app";
import { Repo, Sandbox, createDemoRepository } from "./repository";

// There is no interface for choosing a color theme yet (the command panel brings it), so these tests set the preferences through the
// API before the page loads, which is also what a saved choice looks like after a restart.

const sandbox = new Sandbox();
test.afterAll(async () => {
  await sandbox.dispose();
});

const property = (page: Page, name: string) => page.evaluate((property) => getComputedStyle(document.documentElement).getPropertyValue(property).trim(), name);
const styleText = (page: Page) => page.evaluate(() => document.getElementById("switchyard-color-themes")?.textContent ?? "");
const choose = (page: Page, change: Record<string, string>) => page.context().request.put("/api/preferences", { data: change });

const SWITCHYARD_DARK_SURFACE = "#15222d";
const SWITCHYARD_LIGHT_SURFACE = "#ffffff";
const DRACULA_SURFACE = "#282a36";
const SOLARIZED_LIGHT_SURFACE = "#fdf6e3";

test("Switchyard's own colors are the default and add no style sheet", async ({ openApp }) => {
  const page = await openApp(undefined, { colorScheme: "dark" });
  await expect(page.getByTestId("status")).toHaveText("Connected");

  expect(await styleText(page)).toBe("");
  expect(await property(page, "--surface")).toBe(SWITCHYARD_DARK_SURFACE);
  expect(await property(page, "--shadow")).toBe("#00000066");
  expect(await property(page, "--lane-0")).toBe("#5aa9e6");

  await page.getByTestId("theme-light").click();
  await expect.poll(() => property(page, "--surface")).toBe(SWITCHYARD_LIGHT_SURFACE);
  expect(await property(page, "--shadow")).toBe("#00000033");
});

test("a theme chosen for the other mode waits until that mode is in use", async ({ openApp }) => {
  const page = await openApp(async (page) => {
    await choose(page, { theme: "light", darkTheme: "dracula" });
  }, { colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  expect(await property(page, "--surface")).toBe(SWITCHYARD_LIGHT_SURFACE);
  await expect.poll(() => styleText(page)).toContain(DRACULA_SURFACE);

  await page.getByTestId("theme-dark").click();
  await expect.poll(() => property(page, "--surface")).toBe(DRACULA_SURFACE);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe("dark");
});

for (const [mode, system, expected] of [
  ["dark", "light", "rgb(28, 29, 38)"],
  ["light", "dark", "rgb(248, 242, 224)"],
  ["system", "dark", "rgb(28, 29, 38)"],
  ["system", "light", "rgb(248, 242, 224)"],
] as const) {
  test(`the empty document starts in ${mode} mode on a ${system} system`, async ({ openApp }) => {
    const page = await openApp(async (page) => {
      await choose(page, { theme: mode, darkTheme: "dracula", lightTheme: "solarized-light" });
      await page.route(/\/main-[^/]+\.js$/, (route) => route.abort());
    }, { colorScheme: system });
    await expect(page.locator("app-root")).toBeEmpty();
    await expect(page.locator("html")).toHaveCSS("background-color", expected);
    await page.unrouteAll();
    await page.reload();
    await expect(page.getByTestId("status")).toHaveText("Connected");
    await expect(page.locator("#startup-page")).toHaveCount(0);
    await expect(page.locator("html")).toHaveCSS("background-color", expected);
  });
}

test("a saved theme is in the document before the interface first draws, and is still saved", async ({ openApp }) => {
  const page = await openApp(async (page) => {
    await choose(page, { theme: "dark", darkTheme: "dracula" });
    await page.addInitScript(() => {
      const log: string[] = [];
      (window as unknown as { __order: string[] }).__order = log;
      new MutationObserver((records) => {
        for (const record of records) {
          for (const node of record.addedNodes) {
            if ((node as Element).id === "switchyard-color-themes") log.push("style");
            if (record.target.nodeName === "APP-ROOT" && !log.includes("content")) log.push("content");
          }
        }
      }).observe(document, { childList: true, subtree: true });
    });
  });
  await expect(page.getByTestId("status")).toHaveText("Connected");

  const order = await page.evaluate(() => (window as unknown as { __order: string[] }).__order);
  expect(order.indexOf("style")).toBeGreaterThanOrEqual(0);
  expect(order.indexOf("style")).toBeLessThan(order.indexOf("content"));
  expect(await property(page, "--surface")).toBe(DRACULA_SURFACE);
  expect(await page.context().request.get("/api/preferences").then((r) => r.json())).toMatchObject({ darkTheme: "dracula", lightTheme: "switchyard" });
});

test("following the system switches to the theme chosen for each mode without a restart", async ({ openApp }) => {
  const page = await openApp(async (page) => {
    await choose(page, { theme: "system", lightTheme: "solarized-light", darkTheme: "dracula" });
  }, { colorScheme: "dark" });
  await expect(page.getByTestId("status")).toHaveText("Connected");
  await expect.poll(() => property(page, "--surface")).toBe(DRACULA_SURFACE);

  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => property(page, "--surface")).toBe(SOLARIZED_LIGHT_SURFACE);

  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => property(page, "--surface")).toBe(DRACULA_SURFACE);
});

test("an unknown theme is shown as Switchyard and the saved choice is kept until another is made", async ({ openApp }) => {
  const page = await openApp(async (page) => {
    await choose(page, { theme: "dark", darkTheme: "a-theme-from-a-newer-build" });
  });
  await expect(page.getByTestId("status")).toHaveText("Connected");

  expect(await property(page, "--surface")).toBe(SWITCHYARD_DARK_SURFACE);
  expect(await styleText(page)).toBe("");

  await page.getByTestId("theme-light").click();
  await expect.poll(async () => (await page.request.get("/api/preferences").then((r) => r.json())).theme).toBe("light");
  expect((await page.request.get("/api/preferences").then((r) => r.json())).darkTheme).toBe("a-theme-from-a-newer-build");
});

test("a theme file that fails to load does not stop the app, which shows Switchyard", async ({ openApp }) => {
  const page = await openApp(async (page) => {
    await choose(page, { theme: "dark", darkTheme: "dracula" });
    // Every lazily loaded file is read; the one that holds Dracula's editor color (#282a36) fails.
    await page.route(/\/chunk-[^/]+\.js$/, async (route) => {
      const response = await route.fetch();
      if ((await response.text()).toLowerCase().includes('"#282a36"')) return route.abort("failed");
      return route.fulfill({ response });
    });
  });

  await expect(page.getByTestId("status")).toHaveText("Connected");
  expect(await property(page, "--surface")).toBe(SWITCHYARD_DARK_SURFACE);
  expect(await styleText(page)).toBe("");
});

test("lane colors are properties, so a theme can move them to stand out from its graph", async ({ openApp }) => {
  const page = await openApp(async (page) => {
    await choose(page, { theme: "light", lightTheme: "solarized-light" });
  });
  await page.request.post("/api/repositories", { data: { path: createDemoRepository(sandbox, "themes-lanes").path } });
  await expect(page.getByTestId("node").first()).toBeVisible();

  // Switchyard's yellow lane has 1.8:1 on a cream page, so the theme darkens it; its hue stays.
  expect(await property(page, "--lane-4")).not.toBe("#e0be4a");
  const fill = await page.getByTestId("node").first().locator("circle").first().evaluate((circle) => getComputedStyle(circle).fill);
  expect(fill).toMatch(/^rgb\(/);
  await expect(page.getByTestId("node").locator("text").first()).toHaveCSS("fill", /^rgb\((0, 0, 0|255, 255, 255)\)$/);
});

function theme(repo: Repo): void {
  repo.write("src/app.ts", ["// Count the previous answers", "export const answer = 41;", "// A quiet note that a theme may color too faintly", "export const name = \"switchyard\";", ""].join("\n"));
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Start");
  repo.write("notes.txt", "Plain text first");
  repo.write("src/app.ts", ["// Count the current answers", "export const answer = 42;", "// A quiet note that a theme may color too faintly", "export const name = \"switchyard\";", "export const added = true;", ""].join("\n"));
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Change the answer");
}

test("code in a diff uses the theme's colors, with comments made readable and still different from code", async ({ openApp }) => {
  const page = await openApp(async (page) => {
    await choose(page, { theme: "dark", darkTheme: "dracula" });
  });
  const repo = sandbox.create("themes-code");
  theme(repo);
  await page.request.post("/api/repositories", { data: { path: repo.path } });
  await page.getByTestId("graph").locator("app-graph-row", { has: page.locator(".subject", { hasText: /^Change the answer$/ }) }).click();
  await page.getByTestId("file-name").getByText("notes.txt", { exact: true }).click();
  await expect(page.getByTestId("diff-line").filter({ hasText: "Plain text first" })).toBeVisible();
  await page.getByTestId("close-diff").click();
  await page.getByTestId("file-name").getByText("app.ts", { exact: true }).click();
  const comment = page.getByTestId("diff-line").filter({ hasText: "A quiet note" }).first();
  await expect(comment).toBeVisible();
  await expect(comment.locator(".token").first()).toHaveAttribute("style", /--token-dark: #/);

  const measured = await page.evaluate(() => {
    const luminance = (color: string) => {
      const numbers = color.startsWith("#") ? [1, 3, 5].map((start) => String(parseInt(color.slice(start, start + 2), 16))) : color.match(/\d+(\.\d+)?/g)!.slice(0, 3);
      const [red, green, blue] = numbers.map((value) => {
        const channel = Number(value) / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    };
    const contrast = (a: string, b: string) => {
      const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (high + 0.05) / (low + 0.05);
    };
    const line = [...document.querySelectorAll<HTMLElement>('[data-testid="diff-line"]')].find((element) => element.textContent?.includes("A quiet note"))!;
    const code = [...document.querySelectorAll<HTMLElement>('[data-testid="diff-line"]')].find((element) => element.textContent?.includes("export const added"))!;
    const colorOf = (element: HTMLElement) => getComputedStyle(element.querySelector<HTMLElement>(".token")!).color;
    return { comment: colorOf(line), code: colorOf(code), ratio: contrast(colorOf(line), getComputedStyle(document.documentElement).getPropertyValue("--diff-context").trim()) };
  });
  // Dracula colors comments #6272a4 on #282a36 (3.4:1). The app makes them readable and they are not the text color.
  expect(measured.ratio).toBeGreaterThanOrEqual(4.5);
  expect(measured.code).toBe("rgb(255, 121, 198)");
  expect(measured.comment).not.toBe(measured.code);

  // The added line and the mark split one comment token. Each part should use only the correction for its own fill.
  const changed = page.getByTestId("diff-line").filter({ hasText: "Count the current answers" });
  await expect(changed.locator(".token").first()).toHaveAttribute("style", /--token-dark: #97a2c3/);
  await expect(changed.locator(".word-added")).toHaveAttribute("style", /--token-dark: #b6bdd5/);

  // Highlighting is proven to work above and the worker is warm. A file of unknown language still gets no theme color on any token.
  await page.getByTestId("close-diff").click();
  await page.getByTestId("file-name").getByText("notes.txt", { exact: true }).click();
  const plain = page.getByTestId("diff-line").filter({ hasText: "Plain text first" });
  await expect(plain).toBeVisible();
  await expect(plain.locator(".token")).not.toHaveCount(0);
  await expect(page.locator("[data-testid='diff-line'] [style*='--token-']")).toHaveCount(0);
});

test("marked words in a Markdown quote use the main ink even inside secondary text", async ({ openApp }) => {
  const page = await openApp(async (page) => {
    await choose(page, { theme: "dark", darkTheme: "catppuccin-frappe" });
  });
  const repo = sandbox.create("themes-markdown");
  for (const word of ["previous", "current"]) {
    repo.write("notes.md", `> Count the ${word} answers.\n`);
    repo.git("add", "--all");
    repo.git("commit", "--quiet", "--message", `Show ${word} answers`);
  }
  await page.request.post("/api/repositories", { data: { path: repo.path } });
  await page.getByTestId("graph").locator(".subject", { hasText: /^Show current answers$/ }).click();
  await page.getByTestId("file-entry").first().click();
  const mark = page.locator("blockquote .markdown-inline-added").filter({ hasText: "current" }).first();
  await expect(mark).toBeVisible();
  const ink = await property(page, "--ink");
  const rgb = [1, 3, 5].map((start) => parseInt(ink.slice(start, start + 2), 16));
  await expect(mark).toHaveCSS("color", `rgb(${rgb.join(", ")})`);
});
