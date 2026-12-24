import { startApp, makeRepo, addWorktree, git, write, junction, fs, join, ROOT, WT, log, short, res, wait, snapshot, diff } from "./lib.mjs";
import { execFileSync } from "node:child_process";
const base = process.argv[2] ?? "fix";
const repo = makeRepo(base, "repo ünï папка");
const app = await startApp(); const main = await app.open(repo);
let n = 0; const mk = () => addWorktree(repo, "w" + ++n, { path: join(ROOT, base, "wt пробел ünï " + n) });
log("--- QA-001");
for (const [name, at] of [["root", "dangling"], ["untracked folder", "notes/dangling"], ["spaces and non-Latin, quote", "папка с 'кавычкой'/висячая ссылка ü"]]) {
  const w = mk(); const t = join(ROOT, base, "target " + n); write(join(t, "f")); junction(t, join(w, at)); fs.renameSync(t, t + "-moved");
  const r = await app.remove(main, w); log("dangling", name, short(r.q).refusal ?? short(r.q).links, res(r.res), fs.existsSync(w));
}
{ const w = mk(); junction(join(w, "петля ü"), join(w, "петля ü")); const r = await app.remove(main, w); log("self loop", short(r.q).refusal ?? short(r.q).links, res(r.res)); }
const shared = join(ROOT, base, "общая shared"); write(join(shared, "закрыто private", "f")); write(join(shared, "open.md"));
const deny = (d, on) => execFileSync("icacls", on ? [d, "/deny", "*S-1-1-0:(RD)"] : [d, "/remove:d", "*S-1-1-0"], { stdio: "ignore" });
const before = snapshot(shared);
deny(join(shared, "закрыто private"), true);
try {
  const w = mk(); junction(shared, join(w, "docs ü")); const r = await app.remove(main, w); log("junction to folder with unreadable subfolder", short(r.q).refusal ?? short(r.q).links, res(r.res));
  // the junction target itself may not be read
  const w2 = mk(); junction(join(shared, "закрыто private"), join(w2, "closed link")); const r2 = await app.remove(main, w2); log("junction to unreadable folder", short(r2.q).refusal ?? short(r2.q).links, res(r2.res));
} finally { deny(join(shared, "закрыто private"), false); }
log("shared unchanged", diff(before, snapshot(shared)));
for (const [name, at] of [["untracked", "секрет folder/inner"], ["ignored", "node_modules/locked"], ["tracked", "src"]]) {
  const w = mk(); write(join(w, at, "f")); deny(join(w, at), true);
  try { const q = await app.question(main, w); log("really unreadable", name, q.refusal?.message ?? short(q)); const [x] = await app.post(main, [{ path: w, token: q.token }]); log("  removal", res(x), fs.existsSync(join(w, "readme.md"))); }
  finally { deny(join(w, at), false); }
}
log("--- QA-002");
const lib = makeRepo(base, "lib"); git(repo, "submodule", "add", "-q", lib, "modül dir/mod"); git(repo, "commit", "-qm", "add mod");
const sub = (w) => { write(join(w, "modül dir", "mod", "notes", "важное.txt"), "precious\n"); write(join(w, "modül dir", "mod", ".env"), "1\n"); };
let w = mk(); sub(w); let q = await app.question(main, w); log("question", short(q));
let [x] = await app.post(main, [{ path: w, token: q.token }]); log("confirmed", res(x), fs.existsSync(w));
w = mk(); q = await app.question(main, w); log("empty submodule folder", short(q).changes); sub(w); [x] = await app.post(main, [{ path: w, token: q.token }]); log("written while question open", res(x), fs.existsSync(join(w, "modül dir", "mod", ".env")));
const m = addWorktree(repo, "merged-sub", { merged: true }); sub(m); const c = addWorktree(repo, "merged-clean", { merged: true });
const f = await app.finished(main); log("cleanup", f.worktrees.map((t) => ({ name: t.branch, loses: t.question.losesWork, changes: t.question.changes.names })));
await app.page.reload(); await app.page.locator('[data-testid="sidebar-row"][data-kind="worktree"]').first().waitFor();
await app.page.getByRole("button", { name: "Commands" }).click(); await app.page.getByRole("combobox").fill("clean up worktrees"); await app.page.keyboard.press("Enter");
const win = app.page.getByTestId("cleanup"); await win.getByTestId("cleanup-confirm").waitFor(); await wait(300);
log("checked", await win.getByTestId("cleanup-worktree").evaluateAll((a) => a.map((e) => [e.dataset.name, e.querySelector("input").checked])));
await app.page.screenshot({ path: join(WT, "openspec", "changes", "remove-worktrees-safely", "screenshots", "qa-002-cleanup-uninitialized-submodule.png") });
await app.stop();
