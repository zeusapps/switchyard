import { startApp, makeRepo, addWorktree, write, fs, join, ROOT, WT, log, short, res, wait } from "./lib.mjs";
import { execFileSync } from "node:child_process";
const repo = makeRepo("deny", "repo ünï"); const app = await startApp(); const main = await app.open(repo);
const deny = (d, on) => execFileSync("icacls", on ? [d, "/deny", "*S-1-1-0:(RD)"] : [d, "/remove:d", "*S-1-1-0"], { stdio: "ignore" });
let n = 0; const mk = (name) => addWorktree(repo, name ?? "w" + ++n, { path: join(ROOT, "deny", name ?? "wt пробел " + n) });
for (const [kind, at] of [["untracked", "секрет folder/inner"], ["ignored", "node_modules/locked"], ["tracked", "src"], ["root", "."]]) {
  const w = mk(); const d = join(w, at); if (at !== ".") write(join(d, "f"));
  deny(d, true);
  let q; try { q = await app.question(main, w); log(kind, q.refusal?.message ?? short(q)); const [x] = await app.post(main, [{ path: w, token: q.token }]); log("  post", res(x)); } finally { deny(d, false); }
  const r = await app.remove(main, w); log("  after access: refusal", r.q.refusal?.message ?? null, res(r.res), fs.existsSync(w));
}
// readable at the question, closed at the confirmation
{ const w = mk(); write(join(w, "later", "f")); const q = await app.question(main, w); deny(join(w, "later"), true); try { const [x] = await app.post(main, [{ path: w, token: q.token }]); log("closed after question", res(x), fs.existsSync(w)); } finally { deny(join(w, "later"), false); } }
// in the window
const w = mk("ui"); write(join(w, "private", "f"));
await app.page.reload();
const row = app.page.locator('[data-testid="sidebar-row"][data-kind="worktree"]').filter({ has: app.page.getByText("ui", { exact: true }) }).first();
const openIt = async () => { await row.click({ button: "right" }); await app.page.getByRole("menuitem", { name: "Remove worktree" }).click(); await app.page.locator('[data-testid="removal-confirm"], [data-testid="removal-refusal"]').first().waitFor(); };
const text = async () => (await app.page.getByTestId("removal").innerText()).replace(/\n+/g, " | ");
deny(join(w, "private"), true);
try { await openIt(); log("window", await text(), await app.page.getByTestId("removal").locator("button").allInnerTexts()); await app.page.screenshot({ path: join(WT, "openspec", "changes", "remove-worktrees-safely", "screenshots", "qa-003-unreadable-folder.png") }); } finally { deny(join(w, "private"), false); }
const retry = app.page.getByTestId("removal-retry"); const look = app.page.getByRole("button", { name: /Try again|Look again/ });
if (await look.count()) await look.first().click(); else { await app.page.getByTestId("removal").getByRole("button", { name: "Close" }).click(); await openIt(); }
await app.page.getByTestId("removal-confirm").waitFor(); log("asked again", await text());
await app.page.getByTestId("removal-confirm").click(); await wait(2500); log("removed", !fs.existsSync(w), await app.page.getByTestId("removal").count());
await app.stop();
