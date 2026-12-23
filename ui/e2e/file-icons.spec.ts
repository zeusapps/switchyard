import type { Locator, Page } from "@playwright/test";
import { test, expect, scrollList } from "./app";
import { Repo, Sandbox, git } from "./repository";
import { iconsRepo } from "./file-icons-repository";

const sandbox = new Sandbox();
test.afterAll(async () => {
  await sandbox.dispose();
});

const row = (page: Page, subject: string) => page.getByTestId("graph").locator("app-graph-row", { has: page.locator(".subject", { hasText: new RegExp(`^${subject}$`) }) });
const entry = (page: Page, name: string) => page.getByTestId("file-entry").filter({ has: page.getByTestId("file-name").getByText(name, { exact: true }) });
const unchanged = (page: Page, name: string) => page.getByTestId("file-entry-unchanged").filter({ has: page.getByTestId("file-name").getByText(name, { exact: true }) });
const folder = (page: Page, name: string) => page.getByTestId("file-folder").filter({ has: page.locator(".folder-name").getByText(name, { exact: true }) });
/** The icon names that the rows show: the file of `src` without folder or extension. */
const iconOf = async (target: Locator) => ((await target.locator("app-file-icon img").getAttribute("src")) ?? "").replace(/^file-icons\//, "").replace(/\.svg$/, "");

async function open(page: Page, repo: Repo) {
  await page.request.post("/api/repositories", { data: { path: repo.path } });
}

async function selectCommit(page: Page, subject: string) {
  await expect(row(page, subject)).toBeVisible();
  await row(page, subject).click();
  await expect(page.getByTestId("subject")).toHaveText(subject);
}

async function mode(page: Page, name: "path" | "tree" | "all") {
  await page.getByTestId(`mode-${name}`).click();
  await expect(page.getByTestId(`mode-${name}`)).toHaveAttribute("aria-pressed", "true");
}

/** Waits until the file list has drawn icons and each of them has arrived, so every request for the drawn rows has been made. */
async function iconsLoaded(page: Page) {
  const icons = page.getByTestId("file-list").locator("app-file-icon img");
  await expect.poll(() => icons.evaluateAll((images) => images.length > 0 && images.every((image) => (image as HTMLImageElement).complete))).toBe(true);
}

/** Scrolls the virtual file list until the row is drawn, since only the rows in view exist. */
async function reveal(page: Page, target: Locator) {
  const list = page.getByTestId("file-list");
  const height = await list.evaluate((element) => element.scrollHeight);
  for (let top = 0; top <= height && (await target.count()) === 0; top += 130) {
    await scrollList(list, top);
  }
  await expect(target).toHaveCount(1);
}

// The spec's scenario for a file row names these two files. The rest of the naming policy is checked against the built rules in file-icon-rules.spec.ts.
const expected: Record<string, string> = {
  "Program.cs": "csharp",
  "app.component.ts": "angular-component.clone",
};

test.describe("file icons", () => {
  test("List, Tree and All files show the icon of each file type, from its path", async ({ openApp }) => {
    const page = await openApp(undefined, { colorScheme: "dark" });
    await open(page, iconsRepo(sandbox, "icons-files"));
    await selectCommit(page, "Add the files");
    for (const name of ["path", "tree", "all"] as const) {
      await mode(page, name);
      for (const [file, icon] of Object.entries(expected)) {
        const target = entry(page, file);
        await reveal(page, target);
        await expect(target.locator("app-file-icon img")).toHaveAttribute("src", `file-icons/${icon}.svg`);
      }
    }
  });

  test("a rule with a parent folder wins over a rule for the name alone", async ({ signedIn: page }) => {
    await open(page, iconsRepo(sandbox, "icons-parent"));
    await selectCommit(page, "Add the files");
    await mode(page, "tree");

    // `.github/workflows` is one row of a chain of single folders and `.devcontainer/devcontainer.json` has the folder above its name.
    await expect(folder(page, ".github/workflows").locator("app-file-icon img")).toHaveAttribute("src", "file-icons/folder-gh-workflows-open.svg");
    await expect(entry(page, "devcontainer.json").locator("app-file-icon img")).toHaveAttribute("src", "file-icons/container.clone.svg");
  });

  test("folder rows show their name's icon, the plain folder otherwise, and the open or closed form", async ({ signedIn: page }) => {
    await open(page, iconsRepo(sandbox, "icons-folders"));
    await selectCommit(page, "Add the files");
    await mode(page, "tree");

    await expect(folder(page, "src").locator("app-file-icon img")).toHaveAttribute("src", "file-icons/folder-src-open.svg");
    await expect(folder(page, "docs").locator("app-file-icon img")).toHaveAttribute("src", "file-icons/folder-docs-open.svg");
    await expect(folder(page, "misc-stuff").locator("app-file-icon img")).toHaveAttribute("src", "file-icons/folder-open.svg");
    await folder(page, "src").click();
    await expect(folder(page, "src").locator("app-file-icon img")).toHaveAttribute("src", "file-icons/folder-src.svg");
    await folder(page, "misc-stuff").click();
    await expect(folder(page, "misc-stuff").locator("app-file-icon img")).toHaveAttribute("src", "file-icons/folder.svg");
    await folder(page, "misc-stuff").click();
    await expect(folder(page, "misc-stuff").locator("app-file-icon img")).toHaveAttribute("src", "file-icons/folder-open.svg");
  });

  test("the diff header shows the icon of the open file", async ({ signedIn: page }) => {
    await open(page, iconsRepo(sandbox, "icons-header"));
    await selectCommit(page, "Add the files");
    await entry(page, "pom.xml").click();
    await expect(page.getByTestId("diff-path")).toHaveText("pom.xml");
    await expect(page.locator(".path-row app-file-icon img")).toHaveAttribute("src", "file-icons/maven.svg");

    await entry(page, "Program.cs").click();
    await expect(page.getByTestId("diff-path")).toHaveText("src/Program.cs");
    await expect(page.locator(".path-row app-file-icon img")).toHaveAttribute("src", "file-icons/csharp.svg");
  });

  test("unchanged and deleted files show the icon of their type, the unchanged one dimmed", async ({ signedIn: page }) => {
    await open(page, iconsRepo(sandbox, "icons-unchanged"));
    await selectCommit(page, "Add the files");
    await mode(page, "all");

    await expect(unchanged(page, "keep.ts").locator("app-file-icon img")).toHaveAttribute("src", "file-icons/typescript.svg");
    await expect(entry(page, "old.py").locator("app-file-icon img")).toHaveAttribute("src", "file-icons/python.svg");
    const opacity = (target: Locator) => target.locator("app-file-icon").evaluate((element) => Number(getComputedStyle(element).opacity));
    expect(await opacity(unchanged(page, "keep.ts"))).toBeLessThan(1);
    expect(await opacity(entry(page, "old.py"))).toBe(1);
  });

  test("icons change neither the row height nor the keyboard, selection, context menu and accessible names, and are hidden from assistive technology", async ({ signedIn: page }) => {
    await open(page, iconsRepo(sandbox, "icons-behavior"));
    await selectCommit(page, "Add the files");
    await expect(entry(page, "pom.xml").locator("app-file-icon img")).toBeVisible();

    for (const target of [entry(page, "pom.xml"), entry(page, "package.json")]) {
      expect((await target.boundingBox())?.height).toBe(26);
      const image = target.locator("app-file-icon img");
      await expect(image).toHaveAttribute("alt", "");
      await expect(image).toHaveAttribute("aria-hidden", "true");
      await expect(image).toHaveAttribute("draggable", "false");
      expect(await target.ariaSnapshot()).not.toContain("img");
      expect(await target.locator("app-file-icon").evaluate((element) => element.matches(":focus, [tabindex]") || element.querySelector("[tabindex]") !== null)).toBe(false);
    }
    await expect(entry(page, "pom.xml")).toHaveAccessibleName(/^Added,? ?pom\.xml/);

    // The keyboard moves on the list as before.
    await entry(page, "package.json").click();
    const list = page.getByTestId("file-list");
    await list.focus();
    const before = await list.getAttribute("aria-activedescendant");
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => list.getAttribute("aria-activedescendant")).not.toBe(before);

    // A click chooses the file (a commit's files cannot be marked together), and a context menu opens on a row.
    await entry(page, "data.json").click();
    await entry(page, "pom.xml").click();
    await expect(entry(page, "pom.xml")).toHaveAttribute("aria-selected", "true");
    await expect(entry(page, "data.json")).toHaveAttribute("aria-selected", "false");
    await entry(page, "pom.xml").click({ button: "right" });
    await expect(page.getByRole("menu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
  });

  test("All files as the first list on a commit without changes loads the rules and shows icons", async ({ openApp }) => {
    const page = await openApp(async (page) => {
      await page.context().request.put("/api/preferences", { data: { fileListMode: "all" } });
    });
    const repo = iconsRepo(sandbox, "icons-empty-commit");
    repo.git("commit", "--quiet", "--allow-empty", "--message", "Nothing changed");
    await open(page, repo);
    await selectCommit(page, "Nothing changed");
    await expect(page.getByTestId("mode-all")).toHaveAttribute("aria-pressed", "true");

    await expect(folder(page, "src").locator("app-file-icon img")).toHaveAttribute("src", /^file-icons\/folder-src(-open)?\.svg$/);
    await expect(unchanged(page, "pom.xml").locator("app-file-icon img")).toHaveAttribute("src", "file-icons/maven.svg");
  });

  test("a theme of each mode shows its icons", async ({ openApp }) => {
    for (const [kind, theme, icon] of [["dark", "dracula", "toml"], ["light", "solarized-light", "toml_light"]] as const) {
      const page = await openApp(
        async (page) => {
          await page.context().request.put("/api/preferences", { data: { theme: kind, [kind === "dark" ? "darkTheme" : "lightTheme"]: theme } });
        },
        { colorScheme: kind },
      );
      await open(page, iconsRepo(sandbox, `icons-theme-${theme}`));
      await selectCommit(page, "Add the files");
      const image = entry(page, "config.toml").locator("app-file-icon img");
      await expect(image).toHaveAttribute("src", `file-icons/${icon}.svg`);
      await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth)).toBeGreaterThan(0);
    }
  });
});

test.describe("icons follow the color mode", () => {
  test("switching the mode changes the light variant at once, and previewing a theme of the other mode does too", async ({ openApp }) => {
    const page = await openApp(undefined, { colorScheme: "dark" });
    await open(page, iconsRepo(sandbox, "icons-mode"));
    await selectCommit(page, "Add the files");
    const image = entry(page, "config.toml").locator("app-file-icon img");
    await page.getByTestId("theme-dark").click();
    await expect(image).toHaveAttribute("src", "file-icons/toml.svg");

    await page.getByTestId("theme-light").click();
    await expect(image).toHaveAttribute("src", "file-icons/toml_light.svg");
    await page.getByTestId("theme-dark").click();
    await expect(image).toHaveAttribute("src", "file-icons/toml.svg");

    // A light theme marked in the list of themes shows the window as light, without saving it: the icons follow.
    await page.getByTestId("color-themes").click();
    await page.getByRole("dialog").getByRole("button", { name: "Light" }).click();
    await expect(image).toHaveAttribute("src", "file-icons/toml_light.svg");
    await page.getByRole("combobox").press("Escape");
    await expect(image).toHaveAttribute("src", "file-icons/toml.svg");
  });
});

/** A repository whose last commit adds 20,000 files of 30 types in one folder. */
function bigRepo(name: string, extensions: string[]): Repo {
  const repo = sandbox.create(name);
  const stamp = "1790000000 +0000";
  let stream = "";
  let mark = 0;
  const commit = (message: string, files: string[], parent: boolean) => {
    mark++;
    stream += `commit refs/heads/main\nmark :${mark}\nauthor Ada Example <ada@example.test> ${stamp}\ncommitter Ada Example <ada@example.test> ${stamp}\ndata ${Buffer.byteLength(message)}\n${message}\n${parent ? `from :${mark - 1}\n` : ""}`;
    for (const file of files) stream += file;
  };
  const blob = (path: string, text: string) => `M 100644 inline ${path}\ndata ${Buffer.byteLength(text)}\n${text}\n`;
  const big: string[] = [blob("README.md", "one\n")];
  for (let index = 0; index < 20000; index++) big.push(blob(`big/f${String(index).padStart(5, "0")}.${extensions[index % extensions.length]}`, "x\n"));
  commit("Add the big folder", big, false);
  commit("Touch the readme", [blob("README.md", "two\n")], true);
  git(repo.path, ["fast-import", "--quiet"], {}, stream);
  git(repo.path, ["reset", "--quiet", "--hard"]);
  return repo;
}

const THIRTY = ["ts", "js", "cs", "java", "py", "go", "rs", "php", "rb", "kt", "swift", "c", "cpp", "h", "css", "scss", "html", "json", "yml", "xml", "md", "sh", "sql", "lua", "dart", "scala", "hs", "ex", "r", "vue"];

test.describe("icons load when needed", () => {
  test("nothing loads at startup, the rules load once, and a folder of 20,000 files loads each icon at most once while scrolling", async ({ openApp }) => {
    test.setTimeout(180_000); // 20,000 files; kept above the default also under parallel load
    const requests: string[] = [];
    // Without the editor stub: a context route turns off Chromium's HTTP cache, and this test counts what the cache answers (it never reaches a conflicted row).
    const page = await openApp(
      async (page) => {
        page.on("request", (request) => {
          const url = new URL(request.url());
          if (url.pathname.includes("/file-icons/")) requests.push(url.pathname.slice(url.pathname.indexOf("/file-icons/") + 1));
        });
      },
      undefined,
      { withoutEditorStub: true },
    );
    await expect(page.getByTestId("status")).toHaveText("Connected");
    // In Chromium the protocol also tells which answers came from the browser's cache and which went to the server.
    const fromServer: string[] = [];
    const chromium = page.context().browser()?.browserType().name() === "chromium";
    if (chromium) {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Network.enable");
      const served = new Set<string>();
      cdp.on("Network.requestServedFromCache", (event) => served.add(event.requestId));
      cdp.on("Network.responseReceived", (event) => {
        if (event.response.url.includes("/file-icons/") && !served.has(event.requestId) && !event.response.fromDiskCache) fromServer.push(event.response.url.slice(event.response.url.indexOf("/file-icons/") + 1));
      });
    }
    // Nothing tells that no request will come, so the page gets a moment to make one.
    await page.waitForTimeout(500);
    expect(requests).toEqual([]);

    await open(page, bigRepo("icons-big", THIRTY));
    await expect(row(page, "Touch the readme")).toBeVisible();
    // As above: the pause is the time in which a request could appear.
    await page.waitForTimeout(500);
    // A repository is open, but no file row or diff header has been drawn yet.
    expect(requests).toEqual([]);

    await selectCommit(page, "Touch the readme");
    await expect(entry(page, "README.md").locator("app-file-icon img")).toHaveAttribute("src", "file-icons/readme.svg");
    expect(requests.filter((url) => url === "file-icons/rules.json")).toHaveLength(1);

    await mode(page, "all");
    await folder(page, "big").click();
    await expect(unchanged(page, "f00000.ts")).toBeVisible();
    const list = page.getByTestId("file-list");
    const height = await list.evaluate((element) => element.scrollHeight);
    for (let top = 0; top < height; top += 3000) {
      await scrollList(list, top);
    }
    await list.evaluate((element) => element.scrollTo({ top: element.scrollHeight }));
    await expect(unchanged(page, "f19999.xml")).toBeVisible();
    await expect(unchanged(page, "f19999.xml").locator("app-file-icon img")).toHaveAttribute("src", "file-icons/xml.svg");
    await iconsLoaded(page);

    // Switching between the lists draws the rows again, and the icons seen before must come from the browser's memory.
    for (const name of ["path", "tree", "all"] as const) {
      await mode(page, name);
      // All files first shows only a note that it reads the folder; its rows of unchanged files come after that.
      if (name === "all") await expect(page.getByTestId("file-entry-unchanged").first()).toBeVisible();
      await iconsLoaded(page);
    }
    // After List or Tree and back, All files does not read its opened folders again (ANALYSIS-042, a defect of All files that a later change fixes),
    // so the folder is collapsed and expanded here to make it read its rows.
    await expect(folder(page, "big")).toBeVisible();
    if ((await folder(page, "big").getAttribute("aria-expanded")) === "true") await folder(page, "big").click();
    await folder(page, "big").click();
    await list.evaluate((element) => element.scrollTo({ top: 0 }));
    await expect(unchanged(page, "f00000.ts").locator("app-file-icon img")).toHaveAttribute("src", "file-icons/typescript.svg");
    await iconsLoaded(page);

    expect(requests.filter((url) => url === "file-icons/rules.json")).toHaveLength(1);
    const icons = requests.filter((url) => url !== "file-icons/rules.json");
    const distinct = new Set(icons).size;
    // No more icons than the file types (30), the markdown of the readme, the folders and the generic ones.
    const repeated = (urls: string[]) => urls.filter((url, at) => urls.indexOf(url) !== at);
    console.log(`icon requests seen by the page: ${icons.length}, distinct: ${distinct}, answered by the server: ${fromServer.length}`);
    // Chromium reports which answers came from the server: no icon is fetched from it twice (without the cache header it is, after the lists change).
    // Other engines only tell the requests the page made, and a repeated one is then a request for the server or for its cache.
    expect(repeated(chromium ? fromServer : icons)).toEqual([]);
    expect(distinct).toBeGreaterThan(20);
    expect(distinct).toBeLessThanOrEqual(36);
  });

  test("rules that cannot be loaded leave an empty space of the icon's size and the list working", async ({ openApp }) => {
    const page = await openApp(async (page) => {
      await page.route("**/file-icons/rules.json", (route) => route.fulfill({ status: 404, body: "" }));
    });
    await open(page, iconsRepo(sandbox, "icons-no-rules"));
    await selectCommit(page, "Add the files");
    await mode(page, "tree");
    const name = entry(page, "pom.xml").getByTestId("file-name");
    await expect(name).toBeVisible();
    await expect(page.locator("app-file-icon img")).toHaveCount(0);
    const box = await entry(page, "pom.xml").locator("app-file-icon").boundingBox();
    expect(box?.width).toBe(16);
    expect(box?.height).toBe(16);
    const withoutRules = (await name.boundingBox())!.x;
    await entry(page, "pom.xml").click();
    await expect(page.getByTestId("diff-path")).toHaveText("pom.xml");

    // With the rules the names stay where they were.
    await page.unroute("**/file-icons/rules.json");
    await page.reload();
    await selectCommit(page, "Add the files");
    await mode(page, "tree");
    await expect(entry(page, "pom.xml").locator("app-file-icon img")).toBeVisible();
    expect((await entry(page, "pom.xml").getByTestId("file-name").boundingBox())!.x).toBe(withoutRules);
  });
});
