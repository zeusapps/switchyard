import { startApp, makeRepo, addWorktree, git, write, fs, join, ROOT, WT, log, wait } from "./lib.mjs";
const repo = makeRepo("looks"); const base = join(ROOT, "looks");
for (let i = 0; i < 40; i++) {
  const n = "feature-with-a-rather-long-name-" + String(i).padStart(2, "0"); const p = addWorktree(repo, n, { path: join(base, n), merged: i % 2 === 0 });
  if (i % 2) { git(p, "commit", "-q", "--allow-empty", "-m", "x"); git(repo, "branch", "-q", "up/" + n, n); git(p, "branch", "-q", "--set-upstream-to=up/" + n); }
}
// half of them finished by a gone upstream: not merged, so the branch stays with a reason
const remote = join(base, "origin.git"); git(base, "init", "-q", "--bare", remote); git(repo, "remote", "add", "origin", remote); git(repo, "push", "-q", "origin", "main");
for (let i = 1; i < 40; i += 2) { const n = "feature-with-a-rather-long-name-" + String(i).padStart(2, "0"); git(repo, "push", "-q", "-u", "origin", n); git(repo, "push", "-q", "origin", "--delete", n); }
const app = await startApp(); const page = app.page; await app.open(repo); await page.reload();
await page.locator('[data-testid="sidebar-row"][data-kind="worktree"]').first().waitFor(); await wait(1500);
const open = async () => { await page.keyboard.press("Control+p"); await page.getByRole("combobox").fill("clean up worktrees"); await page.keyboard.press("Enter"); await page.getByTestId("cleanup-confirm").waitFor({ timeout: 90000 }); await wait(300); };
await open();
const win = page.getByTestId("cleanup"); const box = win.getByTestId("cleanup-branches");
const focused = () => page.evaluate(() => { const e = document.activeElement; return (e.getAttribute("data-testid") ?? e.getAttribute("aria-label") ?? e.closest("li")?.dataset.name ?? e.tagName) + (e.type === "checkbox" ? "(checkbox)" : ""); });
log("focus at open", await focused());
const seq = []; await win.locator(".scroll").focus(); for (let i = 0; i < 3; i++) { await page.keyboard.press("Tab"); seq.push(await focused()); } log("tab from the list", seq);
await box.focus(); await page.keyboard.press("Space"); log("space on choice:", await box.isChecked(), await win.getByTestId("cleanup-confirm").innerText());
await page.keyboard.press("Enter"); await wait(300); log("enter on choice: window still a list", await win.getByTestId("cleanup-confirm").isVisible(), await box.isChecked());
const after = []; await box.focus(); for (let i = 0; i < 4; i++) { await page.keyboard.press("Tab"); after.push(await focused()); } log("tab after choice", after);
for (const [w, h] of [[1440, 900], [800, 600], [600, 800], [600, 600], [600, 400]]) {
  await page.setViewportSize({ width: w, height: h }); await wait(300);
  log(w + "x" + h, await page.evaluate(() => { const r = (s) => document.querySelector(s)?.getBoundingClientRect(); const out = {}; for (const [k, s] of Object.entries({ window: '[data-testid="cleanup"]', list: '[data-testid="cleanup"] .scroll', choice: '[data-testid="cleanup-branches"]', plan: '[data-testid="cleanup-branch-plan"]', confirm: '[data-testid="cleanup-confirm"]', cancel: '[data-testid="cleanup-cancel"]' })) { const b = r(s); out[k] = [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)].join(","); } const p = document.querySelector('[data-testid="cleanup-branch-plan"]'); out.planScrolls = p.scrollHeight > p.clientHeight; out.sideways = [...document.querySelectorAll('[data-testid="cleanup"] *')].some((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== "visible"); return out; }));
  if (w === 600 && h === 600) await page.screenshot({ path: join(WT, "openspec", "changes", "remove-worktrees-safely", "screenshots", "qa-004-cleanup-long-600.png") });
}
// contrast of the marks against what is behind them, in every theme of the app
await page.setViewportSize({ width: 1440, height: 900 });
const themes = await page.evaluate(async () => (await (await fetch("/api/preferences")).json()));
for (const theme of ["light", "dark"]) {
  await page.keyboard.press("Escape"); await page.evaluate(async ([p, theme]) => fetch("/api/preferences", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...p, theme }) }), [themes, theme]); await page.reload(); await page.locator('[data-testid="sidebar-row"][data-kind="worktree"]').first().waitFor(); await wait(800); await open(); await box.check();
  log(theme, await page.evaluate(() => {
    const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const rgb = (color) => { c.clearRect(0, 0, 1, 1); c.fillStyle = color; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data]; };
    const lum = ([r, g, b]) => [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    const back = (e) => { for (; e; e = e.parentElement) { const v = rgb(getComputedStyle(e).backgroundColor); if (v[3] > 250) return v; } return [255, 255, 255, 255]; };
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return +((x + 0.05) / (y + 0.05)).toFixed(2); };
    const out = {};
    for (const [k, s, prop] of [["checkmark", "li.checked > svg", "stroke"], ["text", "li.checked", "color"], ["plan", ".branch-plan p", "color"], ["path", ".path", "color"], ["confirm", '[data-testid="cleanup-confirm"]', "color"]]) { const e = document.querySelector('[data-testid="cleanup"] ' + s); if (e) out[k] = ratio(rgb(getComputedStyle(e)[prop]), back(e)); }
    return out;
  }));
  await page.screenshot({ path: join(WT, "openspec", "changes", "remove-worktrees-safely", "screenshots", "qa-004-cleanup-long-" + theme + ".png") });
}
// the question with work to lose: exclamation mark contrast, and the words alone
await page.keyboard.press("Escape"); write(join(base, "feature-with-a-rather-long-name-00", "n.txt"));
await page.reload(); const row = page.locator('[data-testid="sidebar-row"][data-kind="worktree"]').filter({ has: page.getByText("feature-with-a-rather-long-name-00", { exact: true }) }).first();
await row.click({ button: "right" }); await page.getByRole("menuitem", { name: "Remove worktree" }).click(); await page.getByTestId("removal-confirm").waitFor();
log("aria", await page.getByTestId("removal").ariaSnapshot());
await page.screenshot({ path: join(WT, "openspec", "changes", "remove-worktrees-safely", "screenshots", "qa-004-question-lost-dark.png") });
await app.stop();
