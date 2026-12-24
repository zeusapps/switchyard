import { startApp, makeRepo, addWorktree, git, gitTry, write, fs, join, ROOT, WT, log, short, res, wait, snapshot, diff, listed, env } from "./lib.mjs";
import { spawn } from "node:child_process";
const base = process.argv[2] ?? "held";
const repo = makeRepo(base);
const app = await startApp(); const main = await app.open(repo);
async function hold(file, share = "ReadWrite") {
  const c = spawn("pwsh", ["-NoProfile", "-NonInteractive", "-Command", `$f=[IO.File]::Open('${file}','Open','Read','${share}'); 'held'; Start-Sleep 60`], { stdio: ["ignore", "pipe", "ignore"], windowsHide: true });
  await new Promise((d) => c.stdout.once("data", d)); return c;
}
const end = async (c) => { const e = new Promise((d) => c.once("exit", d)); c.kill(); await e; await wait(200); };
let n = 0;
for (const gone of [false, true]) for (const f of ["index", "HEAD", "logs/HEAD", "gitdir", "commondir"]) {
  const name = "w" + ++n; const w = addWorktree(repo, name, { path: join(ROOT, base, name) });
  write(join(w, "staged.txt")); git(w, "add", "staged.txt"); write(join(w, ".env"));
  const meta = join(repo, ".git", "worktrees", name);
  if (gone) fs.rmSync(w, { recursive: true });
  const before = snapshot(meta); const tree = gone ? null : snapshot(w);
  const c = await hold(join(meta, ...f.split("/")));
  const r = await app.remove(main, w);
  log(gone ? "gone" : "folder", f, res(r.res), "entry diff", diff(before, snapshot(meta)).filter((d) => !d.includes("index")), "tree same", gone ? "-" : diff(tree, snapshot(w)).length === 0, "listed", listed(repo).some((p) => p.endsWith("/" + name)), "status", gone ? "-" : gitTry(w, "status", "--porcelain").replace(/\n/g, " "), "siblings", fs.readdirSync(join(ROOT, base)).filter((x) => x.includes("removing")));
  await end(c);
  const [x] = await app.post(main, [{ path: w, token: r.q.token }]); log("  after release", res(x), fs.existsSync(w), fs.existsSync(meta));
}
// Try again in the window
const w = addWorktree(repo, "ui", { path: join(ROOT, base, "ui") });
await app.page.reload();
const row = app.page.locator('[data-testid="sidebar-row"][data-kind="worktree"]').filter({ has: app.page.getByText("ui", { exact: true }) }).first();
await row.click({ button: "right" }); await app.page.getByRole("menuitem", { name: "Remove worktree" }).click(); await app.page.getByTestId("removal-confirm").waitFor();
const c = await hold(join(repo, ".git", "worktrees", "ui", "index"));
await app.page.getByTestId("removal-confirm").click(); await app.page.getByTestId("removal-retry").waitFor(); await wait(300);
log("window", (await app.page.getByTestId("removal").innerText()).replace(/\n+/g, " | "));
await app.page.screenshot({ path: join(WT, "openspec", "changes", "remove-worktrees-safely", "screenshots", "qa-002-git-folder-in-use.png") });
await end(c); await app.page.getByTestId("removal-retry").click(); await wait(2500);
log("after retry", await app.page.getByTestId("removal").count(), fs.existsSync(w), listed(repo).length);
await app.stop();
