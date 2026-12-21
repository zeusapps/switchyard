import type { Page } from "@playwright/test";
import { join } from "node:path";
import { test, expect } from "./app";
import { ADA, SAM, Sandbox } from "./repository";

// Pictures of people in the graph and the details panel. The backend is the real one; the page's requests to /api/avatars/** are answered
// here, so that no test reaches Gravatar or GitHub. The server's own outside requests are covered by the .NET tests.

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];

const FACE = (color: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60"><rect width="60" height="60" fill="${color}"/><circle cx="30" cy="24" r="11" fill="#fff"/><rect x="10" y="38" width="40" height="22" rx="11" fill="#fff"/></svg>`;
const CLAUDE = { name: "Claude", email: "noreply@anthropic.com" };
const CODEX = { name: "Codex", email: "noreply@openai.com" };

/** Answers the lookups: Ada has a picture, Claude and Codex are agents, everyone else has none. Returns the emails that were asked. */
async function answerAvatars(page: Page): Promise<string[]> {
  const asked: string[] = [];
  await page.route("**/api/avatars/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/lookup")) {
      const email = url.searchParams.get("email") ?? "";
      asked.push(email);
      const body = email === ADA.email ? { kind: "picture", key: "ada" } : email === CLAUDE.email ? { kind: "agent", agent: "claude" } : email === CODEX.email ? { kind: "agent", agent: "codex" } : { kind: "none" };
      await route.fulfill({ json: body });
    } else {
      await route.fulfill({ contentType: "image/svg+xml", body: FACE("#3b82f6") });
    }
  });
  return asked;
}

async function withPictures(openApp: (prepare?: (page: Page) => Promise<void>, options?: { colorScheme: "light" | "dark" }) => Promise<Page>, colorScheme: "light" | "dark" = "light") {
  let asked: string[] = [];
  const page = await openApp(async (page) => {
    await page.context().request.put("/api/preferences", { data: { authorPictures: true, theme: colorScheme } });
    asked = await answerAvatars(page);
  }, { colorScheme });
  return { page, asked: () => asked };
}

function history(name: string) {
  const repo = sandbox.create(name);
  repo.commit("Start the project");
  repo.commit("Add the settings page", { author: SAM, file: "settings.txt" });
  repo.commit("Pair on the parser", { file: "parser.txt", body: `Co-authored-by: ${CLAUDE.name} <${CLAUDE.email}>\nCo-authored-by: ${CODEX.name} <${CODEX.email}>\nCo-authored-by: ${SAM.name} <${SAM.email}>\nCo-authored-by: Pat Nomail` });
  return repo;
}

const graph = (page: Page) => page.getByTestId("graph");
const row = (page: Page, subject: string) => graph(page).locator("app-graph-row", { has: page.locator(".subject", { hasText: new RegExp(`^${subject}$`) }) });
const open = (page: Page, path: string) => page.request.post("/api/repositories", { data: { path } });
const command = async (page: Page, title: string) => {
  await page.keyboard.press("ControlOrMeta+p");
  await page.getByRole("combobox").fill(title);
  await page.getByRole("combobox").press("Enter");
};

test.describe("pictures of people", () => {
  test("a node shows its author's picture in a 20 px circle with a ring, and a node without a picture shows initials", async ({ openApp }) => {
    const { page, asked } = await withPictures(openApp);
    await open(page, history("pictures-graph").path);

    const ada = row(page, "Start the project").getByTestId("node");
    await expect(ada.getByTestId("node-picture")).toHaveAttribute("href", "/api/avatars/ada");
    await expect.poll(async () => (await ada.getByTestId("node-picture").boundingBox())?.width).toBe(20);
    await expect(ada.getByTestId("node-ring")).toHaveAttribute("stroke", /^var\(--lane-[0-7]\)$/);
    await expect(ada.locator("title")).toHaveText(/^Ada Example · [0-9a-f]{7}$/);
    const sam = row(page, "Add the settings page").getByTestId("node");
    await expect(sam.locator("text")).toHaveText("SS");
    await expect(sam.getByTestId("node-picture")).toHaveCount(0);
    await expect.poll(() => new Set(asked()).size).toBe(asked().length); // one lookup for each email
  });

  test("the compact summary and the expanded details show the author's picture, and the badges show Claude's and Codex's pictures and initials", async ({ openApp }) => {
    const { page } = await withPictures(openApp);
    await open(page, history("pictures-details").path);
    await row(page, "Pair on the parser").click();

    const compact = page.getByTestId("commit-compact");
    await expect(compact.getByTestId("author-picture").locator("img")).toHaveAttribute("src", "/api/avatars/ada");
    await expect.poll(async () => (await compact.getByTestId("author-picture").boundingBox())?.width).toBe(20);
    const badges = page.getByTestId("co-author");
    await expect(badges).toHaveCount(4);
    await expect(badges.nth(0).locator("img")).toHaveAttribute("src", /agent-pictures\/claude\.svg$/);
    await expect(badges.nth(1).locator("img")).toHaveAttribute("src", /agent-pictures\/openai\.svg$/);
    await expect.poll(async () => (await badges.nth(0).getByTestId("co-author-picture").boundingBox())?.width).toBe(16);
    await expect(badges.nth(2).locator("img")).toHaveCount(0);
    await expect(badges.nth(2).getByTestId("co-author-picture")).toHaveText("SS");
    await expect(badges.nth(2)).toHaveAttribute("title", SAM.email);
    await expect(badges.nth(3).getByTestId("co-author-picture")).toHaveText("PN");

    await page.getByTestId("details-toggle").click();
    await expect(page.getByTestId("commit-details").getByTestId("author").locator("img")).toHaveAttribute("src", "/api/avatars/ada");
    // Both agent pictures are files of the app, which the page's policy allows, and they load.
    for (const index of [0, 1]) await expect.poll(() => badges.nth(index).locator("img").evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  });

  test("a long run of commits by one person makes one lookup", async ({ openApp }) => {
    const { page, asked } = await withPictures(openApp);
    const repo = sandbox.create("pictures-long");
    for (let index = 0; index < 60; index++) repo.commit(`Change ${index}`, { file: `f${index % 5}.txt` });
    await open(page, repo.path);
    await expect(row(page, "Change 59").getByTestId("node-picture")).toBeVisible();
    await row(page, "Change 59").click();
    await expect(page.getByTestId("author-picture").locator("img")).toBeVisible();

    expect(asked()).toEqual([ADA.email]);
  });

  test("the command turns pictures off at once and sends nothing, and the choice survives a reload", async ({ openApp }) => {
    const { page, asked } = await withPictures(openApp);
    await open(page, history("pictures-off").path);
    await expect(row(page, "Start the project").getByTestId("node-picture")).toBeVisible();
    await row(page, "Pair on the parser").click();
    await expect(page.getByTestId("co-author").first().locator("img")).toBeVisible();
    const before = asked().length;

    await command(page, "Show author initials instead of pictures");
    await expect(graph(page).getByTestId("node-picture")).toHaveCount(0);
    await expect(row(page, "Start the project").getByTestId("node").locator("text")).toHaveText("AE");
    await expect(page.getByTestId("summary").locator("img")).toHaveCount(0);
    await expect(page.getByTestId("author-picture")).toHaveText("AE");
    await expect.poll(async () => (await (await page.request.get("/api/preferences")).json()).authorPictures).toBe(false);

    await page.reload();
    await expect(row(page, "Start the project").getByTestId("node").locator("text")).toHaveText("AE");
    await expect(graph(page).getByTestId("node-picture")).toHaveCount(0);
    expect(asked().length).toBe(before);

    await command(page, "Show author pictures");
    await expect(row(page, "Start the project").getByTestId("node-picture")).toBeVisible();
  });

  test("a merge node and a stash node keep their look", async ({ openApp }) => {
    const { page } = await withPictures(openApp);
    const repo = sandbox.create("pictures-merge");
    repo.commit("Start the project");
    repo.git("switch", "--quiet", "-c", "feature");
    repo.commit("Side work", { file: "side.txt" });
    repo.git("switch", "--quiet", "main");
    repo.commit("Main work", { file: "main.txt" });
    repo.merge("feature", "Merge the feature");
    repo.write("notes.txt", "changed\n");
    repo.stash("Parked");
    await open(page, repo.path);

    const merge = row(page, "Merge the feature").getByTestId("node");
    await expect(merge).toHaveAttribute("data-node", "merge");
    await expect(merge.locator("circle")).toHaveAttribute("r", "5");
    await expect(merge.locator("image, text")).toHaveCount(0);
    const stash = graph(page).locator('app-graph-row[data-kind="stash"]').getByTestId("node");
    await expect(stash).toHaveAttribute("data-node", "stash");
    await expect(stash.locator("image, text")).toHaveCount(0);
    await expect(row(page, "Main work").getByTestId("node-picture")).toBeVisible();
  });
});

test.describe("screenshots of pictures", () => {
  test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");

  for (const scheme of ["light", "dark"] as const) {
    test(`the graph and the details panel with pictures in ${scheme} mode`, async ({ openApp }) => {
      const { page } = await withPictures(openApp, scheme);
      await open(page, history(`pictures-shot-${scheme}`).path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", scheme);
      await expect(row(page, "Start the project").getByTestId("node-picture")).toBeVisible();
      await row(page, "Pair on the parser").click();
      await expect(page.getByTestId("co-author").first().locator("img")).toBeVisible();
      await expect(page.getByTestId("co-author").nth(1).locator("img")).toBeVisible();
      await graph(page).screenshot({ path: join(folder!, `author-pictures-graph-${scheme}.png`) });
      await page.getByTestId("details-toggle").click();
      await expect(page.getByTestId("commit-details")).toBeVisible();
      await page.locator("app-details-panel").screenshot({ path: join(folder!, `author-pictures-details-${scheme}.png`) });
    });
  }
});
