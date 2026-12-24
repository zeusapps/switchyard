import { startApp, makeRepo, addWorktree, git, write, junction, fs, join, ROOT, WT, log, wait, env } from "./lib.mjs";
import { spawn } from "node:child_process";
const base = process.argv[2];
const shots = join(WT, "openspec", "changes", "remove-worktrees-safely", "screenshots");
const repo = makeRepo(base, "shop");
const at = (n) => join(ROOT, base, "shop-" + n);
const add = (n, o = {}) => addWorktree(repo, n, { path: at(n), ...o });
add("search", { merged: true }); add("cart", { merged: true }); add("report", { merged: true }); write(join(at("report"), "draft.txt"));
add("old", { merged: true }); fs.rmSync(at("old"), { recursive: true });
add("payments"); const p = at("payments");
for (let i = 1; i <= 30; i++) write(join(p, "a-folder-with-a-rather-long-name", "and-one-more-below-it-that-is-also-long", `new-file-number-${i}-with-a-long-name.txt`));
write(join(p, ".env"), "K=1\n"); write(join(p, "node_modules", "a.js")); write(join(p, "dist", "a.js")); junction(join(repo, "src"), join(p, "shared-src"));
add("locked"); git(repo, "worktree", "lock", "--reason", "agent works here", at("locked"));
add("busy"); add("squash"); write(join(at("squash"), "s.txt")); git(at("squash"), "add", "-A"); git(at("squash"), "commit", "-qm", "s");
const app = await startApp(); const page = app.page;
await app.open(repo); const ptab = await app.open(at("search")); await app.open(repo);
await page.reload();
await page.locator('[data-testid="sidebar-row"][data-kind="worktree"]').first().waitFor();
const tab0 = page.getByTestId("tab").filter({ hasText: "Main" });
await tab0.first().click();
const prefs = async (theme) => { await app.context.request.put("/api/preferences", { data: { theme, lightTheme: "switchyard", darkTheme: "switchyard", calmMode: false, sidebarWidth: 280, detailsWidth: 360, labelsWidth: 220, fileListMode: "path", diffLayout: "unified", ignoreWhitespace: false, markdownView: "rendered", authorPictures: false } }); await page.reload(); await page.locator('[data-testid="sidebar-row"][data-kind="worktree"]').first().waitFor(); await wait(700); };
const row = (n) => page.locator('[data-testid="sidebar-row"][data-kind="worktree"]').filter({ has: page.getByText("shop-" + n, { exact: true }) });
const shot = (n) => page.screenshot({ path: join(shots, `qa-001-${n}.png`) });
const focus = () => page.evaluate(() => { const e = document.activeElement; return `${e.tagName} ${e.getAttribute("data-testid") ?? e.getAttribute("aria-label") ?? e.textContent.trim().slice(0, 30)}`; });
const openQ = async (n) => { await row(n).click({ button: "right", force: true }); await page.getByRole("menuitem", { name: /(Remove|Forget) worktree/ }).click(); await page.locator(`[data-testid="removal-confirm"], [data-testid="removal-refusal"]`).first().waitFor(); await wait(400); };
const esc = async () => { await page.keyboard.press("Escape"); await wait(300); };
const commands = async (text) => { await page.getByRole("button", { name: "Commands" }).click(); await page.getByRole("combobox").fill(text); await wait(300); };

for (const theme of ["light", "dark"]) {
  await page.setViewportSize({ width: 1440, height: 900 }); await prefs(theme);
  await shot("sidebar-marks-" + theme);
  await openQ("payments"); await shot("question-lost-" + theme);
  await page.setViewportSize({ width: 800, height: 600 }); await wait(300); await shot("question-lost-600-" + theme);
  const boxes = await page.getByTestId("removal").locator("footer button").evaluateAll((b) => b.map((x) => Math.round(x.getBoundingClientRect().bottom)));
  const hs = await page.getByTestId("removal").evaluate((e) => [e.scrollWidth, e.clientWidth]);
  log(theme, "600: button bottoms", boxes, "width", hs);
  const order = [await focus()]; for (let i = 0; i < 6; i++) { await page.keyboard.press("Tab"); order.push(await focus()); } log("tab order", order);
  await page.keyboard.press("Shift+Tab"); log("shift tab", await focus());
  await esc(); log("after esc focus", await focus(), "window", await page.getByTestId("removal").count());
  await page.setViewportSize({ width: 1440, height: 900 });
  await openQ("squash"); await shot("question-branch-unavailable-" + theme); await esc();
  await openQ("locked"); await shot("refused-locked-" + theme); await esc();
  await openQ("old"); await shot("question-forget-" + theme); await esc();
  const holder = spawn("C:\\Windows\\System32\\PING.EXE", ["-n", "40", "127.0.0.1"], { cwd: at("busy"), stdio: "ignore", windowsHide: true });
  await openQ("busy"); await shot("question-clean-" + theme);
  await page.getByTestId("removal-confirm").click(); await page.getByTestId("removal-retry").waitFor(); await shot("result-in-use-" + theme);
  log("result focus", await focus()); holder.kill(); await esc();
  await commands("clean up worktrees"); await page.keyboard.press("Enter"); await page.getByTestId("cleanup-confirm").waitFor(); await wait(400); await shot("cleanup-list-" + theme);
  log("cleanup focus", await focus(), await page.getByTestId("cleanup-confirm").innerText());
  await page.setViewportSize({ width: 800, height: 600 }); await wait(300); await shot("cleanup-list-600-" + theme);
  log("cleanup 600 bottoms", await page.getByTestId("cleanup").locator("footer button").evaluateAll((b) => b.map((x) => Math.round(x.getBoundingClientRect().bottom))));
  const c = [await focus()]; for (let i = 0; i < 8; i++) { await page.keyboard.press("Tab"); c.push(await focus()); } log("cleanup tab order", c);
  await esc(); await page.setViewportSize({ width: 1440, height: 900 });
  await row("locked").click({ button: "right" }); await wait(300); await shot("menu-sidebar-" + theme); await esc();
}
// Enter on the confirm button with work to lose, and held Enter from the command panel
await openQ("payments"); await page.getByTestId("removal-confirm").focus(); await page.keyboard.press("Enter"); await wait(500); log("enter on lossy confirm: window", await page.getByTestId("removal").count(), fs.existsSync(p)); await esc();
await commands("remove worktree shop-cart"); await page.keyboard.press("Enter"); await wait(800); await page.keyboard.press("Enter"); await wait(500); log("double enter: window", await page.getByTestId("removal").count(), fs.existsSync(at("cart")));
// Main offers nothing
await commands("remove worktree"); log("command entries", await page.getByRole("option").allInnerTexts()); await esc(); await esc();
await commands("forget worktree"); log("forget entries", await page.getByRole("option").allInnerTexts()); await esc(); await esc();
await page.getByTestId("tab").filter({ hasText: "Main" }).first().locator(".label").click({ button: "right" }); log("main tab menu", await page.getByRole("menuitem").allInnerTexts()); await esc();
await page.getByTestId("tab-group-name").click({ button: "right" }); await wait(500); log("group menu", await page.getByRole("menuitem").allInnerTexts()); await esc();

await prefs("light");
const h2 = spawn("C:\\Windows\\System32\\PING.EXE", ["-n", "60", "127.0.0.1"], { cwd: at("cart"), stdio: "ignore", windowsHide: true });
await commands("clean up worktrees"); await page.keyboard.press("Enter"); await page.getByTestId("cleanup-confirm").waitFor();
write(join(at("search"), "late.txt"));
await page.getByTestId("cleanup-confirm").click(); await page.getByTestId("cleanup-cancel").waitFor(); await page.getByTestId("cleanup-rest").first().waitFor(); await wait(1500);
log("results", (await page.getByTestId("cleanup").innerText()).replace(/\n+/g, " | "));
for (const theme of ["light"]) await shot("cleanup-results-" + theme);
h2.kill(); await wait(500);
await page.getByRole("button", { name: "Try again with shop-cart" }).click(); await wait(2500);
log("after retry", (await page.getByTestId("cleanup").innerText()).replace(/\n+/g, " | "), fs.existsSync(at("cart")));
await page.getByTestId("cleanup-again").click(); await page.getByTestId("cleanup-cancel").waitFor(); await wait(1500);
log("look again", (await page.getByTestId("cleanup").innerText()).replace(/\n+/g, " | ").slice(0, 600));
await esc();

// removal from the tab of the worktree itself (active), dark
await prefs("dark");
await page.getByTestId("tab").filter({ hasText: "search" }).locator(".label").click(); await wait(800);
await page.getByTestId("tab").filter({ hasText: "search" }).locator(".label").click({ button: "right" }); await page.getByRole("menuitem", { name: "Remove worktree" }).click();
await page.getByTestId("removal-confirm").click(); await wait(2500);
log("own tab removed: tabs", await page.getByTestId("tab").count(), "focus", await focus(), fs.existsSync(at("search")));
await app.stop();
