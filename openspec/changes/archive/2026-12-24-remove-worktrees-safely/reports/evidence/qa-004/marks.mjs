import { startApp, makeRepo, addWorktree, git, gitTry, write, junction, fs, join, ROOT, WT, log, res, wait } from "./lib.mjs";
const repo = makeRepo("marks"); const at = (n) => join(ROOT, "marks", "wt-" + n);
const add = (n, o = {}) => addWorktree(repo, n, { path: at(n), ...o });
add("clean"); add("new"); write(join(at("new"), "n.txt"));
add("changed"); write(join(at("changed"), "readme.md"), "edited\n");
add("staged"); write(join(at("staged"), "s.txt")); git(at("staged"), "add", "s.txt");
add("deleted"); fs.rmSync(join(at("deleted"), "readme.md"));
add("ignored"); write(join(at("ignored"), ".env"));
add("folders"); write(join(at("folders"), "node_modules", "p", "i.js"));
add("det", { detach: true });
add("detown", { detach: true }); git(at("detown"), "commit", "-q", "--allow-empty", "-m", "only here");
write(join(repo, "c.txt"), "main\n"); git(repo, "add", "c.txt"); git(repo, "commit", "-qm", "c main");
git(repo, "branch", "other", "HEAD~1"); git(repo, "switch", "-q", "other"); write(join(repo, "c.txt"), "other\n"); git(repo, "add", "c.txt"); git(repo, "commit", "-qm", "c other"); git(repo, "switch", "-q", "main");
add("merging"); gitTry(at("merging"), "merge", "other");
add("resolved"); gitTry(at("resolved"), "merge", "--no-commit", "-s", "ours", "other");
add("gone"); fs.rmSync(at("gone"), { recursive: true });
add("gonestaged", { merged: true }); write(join(at("gonestaged"), "only-in-index.txt"), "staged work that exists nowhere else\n"); git(at("gonestaged"), "add", "only-in-index.txt"); fs.rmSync(at("gonestaged"), { recursive: true });
add("link"); write(join(ROOT, "marks", "shared", "f")); junction(join(ROOT, "marks", "shared"), join(at("link"), "docs"));
const app = await startApp(); const page = app.page; const main = await app.open(repo); await page.reload();
const row = (n) => page.locator('[data-testid="sidebar-row"][data-kind="worktree"]').filter({ has: page.getByText("wt-" + n, { exact: true }) }).first();
const lines = (scope) => scope.locator("ul.lines > li").evaluateAll((a) => a.map((li) => (li.classList.contains("checked") ? "[v] " : li.classList.contains("lost") ? "[!] " : "[ ] ") + [...li.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join("").trim() + (li.querySelector("svg") ? "" : "")));
const shot = (n) => page.screenshot({ path: join(WT, "openspec", "changes", "remove-worktrees-safely", "screenshots", "qa-004-" + n + ".png") });
for (const n of ["clean", "new", "changed", "staged", "deleted", "ignored", "folders", "det", "detown", "merging", "resolved", "gone", "gonestaged", "link"]) {
  await row(n).click({ button: "right", force: true }); await page.getByRole("menuitem", { name: /Remove worktree|Forget worktree/ }).click();
  const win = page.getByTestId("removal"); await page.locator('[data-testid="removal-confirm"], [data-testid="removal-refusal"]').first().waitFor();
  log(n, await lines(win), await page.getByTestId("removal-confirm").innerText().catch(() => "-"));
  if (n === "clean" || n === "link") { const box = win.getByRole("checkbox"); if (await box.count()) { await box.check(); log("  branch chosen", await lines(win)); } }
  if (n === "ignored") await shot("question-ignored");
  await page.keyboard.press("Escape"); await win.waitFor({ state: "detached" });
}
// cleanup: what each listed worktree says
await page.getByRole("button", { name: "Commands" }).click(); await page.getByRole("combobox").fill("clean up worktrees"); await page.keyboard.press("Enter");
const win = page.getByTestId("cleanup"); await win.getByTestId("cleanup-confirm").waitFor(); await wait(300);
for (const li of await win.getByTestId("cleanup-worktree").all()) log("cleanup", await li.getAttribute("data-name"), "chosen", await li.locator("input").isChecked(), await lines(li));
await win.getByTestId("cleanup-worktree").filter({ hasText: "wt-gonestaged" }).scrollIntoViewIfNeeded(); await shot("gone-folder-staged");
await app.stop();
log("index entry still there before forget:", gitTry(join(repo, ".git", "worktrees", "wt-gonestaged"), "--git-dir=.", "ls-files", "--", "only-in-index.txt").trim());
