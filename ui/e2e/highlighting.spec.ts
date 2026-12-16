import type { Page } from "@playwright/test";
import { test, expect } from "./app";
import { Repo, Sandbox } from "./repository";

const sandbox = new Sandbox();
test.afterAll(async () => {
  await sandbox.dispose();
});

const graph = (page: Page) => page.getByTestId("graph");
const row = (page: Page, subject: string) => graph(page).locator("app-graph-row", { has: page.locator(".subject", { hasText: new RegExp(`^${subject}$`) }) });
const entry = (page: Page, name: string) => page.getByTestId("file-entry").filter({ has: page.getByTestId("file-name").getByText(name, { exact: true }) });

function commitAll(repo: Repo, message: string) {
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", message);
}

async function open(page: Page, repo: Repo, subject: string) {
  await page.request.post("/api/repositories", { data: { path: repo.path } });
  await expect(row(page, subject)).toBeVisible();
  await row(page, subject).click();
  await expect(page.getByTestId("subject")).toHaveText(subject);
}

test("highlights a whole C# block comment and renders HTML script text without creating markup", async ({ signedIn: page }) => {
  const repo = sandbox.create("highlighting-safe-text");
  repo.write(
    "Comments.cs",
    ["/*", "comment context 1", "comment context 2", "comment context 3", "comment context 4", "comment context 5", "comment old value", "comment context 7", "*/", "class Example { }", ""].join("\n"),
  );
  commitAll(repo, "Start");
  repo.write(
    "Comments.cs",
    ["/*", "comment context 1", "comment context 2", "comment context 3", "comment context 4", "comment context 5", "comment new value", "comment context 7", "*/", "class Example { }", ""].join("\n"),
  );
  repo.write("Page.html", "<!doctype html>\n<script>window.__highlightXss = true</script>\n");
  repo.write("opaque.mystery", "old unrecognized content\n");
  commitAll(repo, "Change comments and add page");
  await open(page, repo, "Change comments and add page");

  await entry(page, "Comments.cs").click();
  const commentLine = page.getByTestId("diff-line").filter({ hasText: "comment new value" });
  await expect(commentLine).toBeVisible();
  await expect(commentLine.locator(".token").first()).toHaveAttribute("style", /--token-light: #53606a/);
  await expect(page.getByTestId("diff-line").filter({ hasText: "/*" })).toHaveCount(0);

  await entry(page, "Page.html").click();
  const scriptLine = page.getByTestId("diff-line").filter({ hasText: "window.__highlightXss = true" });
  await expect(scriptLine).toBeVisible();
  await expect(scriptLine).toContainText("<script>");
  await expect(page.getByTestId("diff-view").locator("script")).toHaveCount(0);
  expect(await page.evaluate(() => (window as Window & { __highlightXss?: boolean }).__highlightXss)).toBeUndefined();

  await entry(page, "opaque.mystery").click();
  const opaqueLine = page.getByTestId("diff-line").filter({ hasText: "old unrecognized content" });
  await expect(opaqueLine).toBeVisible();
  await expect(opaqueLine.locator(".token")).not.toHaveAttribute("style", /--token-light:/);
});

test("keeps TypeScript keywords, strings and comments distinct and readable in both themes", async ({ signedIn: page }) => {
  const repo = sandbox.create("highlighting-typescript-colors");
  repo.write("Syntax.ts", 'export const message = "old"; // note\n');
  commitAll(repo, "Start syntax colors");
  repo.write("Syntax.ts", 'export const message = "new"; // note\n');
  commitAll(repo, "Change syntax colors");
  await open(page, repo, "Change syntax colors");
  await entry(page, "Syntax.ts").click();

  const line = page.getByTestId("diff-line").filter({ hasText: 'export const message = "new"; // note' });
  await expect(line).toBeVisible();
  const keyword = line.locator(".token").filter({ hasText: /^export$/ });
  const string = line.locator(".token").filter({ hasText: /new/ });
  const comment = line.locator(".token").filter({ hasText: /note/ });
  await expect(keyword).toHaveAttribute("style", /--token-light:\s*#a61f2b/);
  await expect(string).toHaveAttribute("style", /--token-light:\s*#005a70/);
  await expect(comment).toHaveAttribute("style", /--token-light:\s*#53606a/);
  await expect(keyword).toHaveAttribute("style", /--token-dark:\s*#ffc0c4/);
  await expect(string).toHaveAttribute("style", /--token-dark:\s*#b8d7ff/);
  await expect(comment).toHaveAttribute("style", /--token-dark:\s*#b7d7a8/);
});

test("shows large lines as plain text with the highlighting size note", async ({ signedIn: page }) => {
  const repo = sandbox.create("highlighting-large-line");
  repo.write("minified.js", "const payload = 0;\n");
  commitAll(repo, "Start");
  repo.write("minified.js", `const payload = \"${"x".repeat(5001)}\";\n`);
  commitAll(repo, "Add generated line");
  await open(page, repo, "Add generated line");
  await entry(page, "minified.js").click();

  await expect(page.getByTestId("highlight-skipped")).toContainText("too large");
  await expect(page.getByTestId("diff-line").first().locator(".token")).not.toHaveAttribute("style", /--token-light:/);
});
