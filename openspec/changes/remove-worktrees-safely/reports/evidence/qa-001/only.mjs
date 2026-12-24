import { startApp, makeRepo, addWorktree, git, write, fs, join, ROOT, log, short, res, listed, wait, env } from "./lib.mjs";
import { spawn } from "node:child_process";
const base = process.argv[2];
const repo = makeRepo(base, "shop"); const at = (n) => join(ROOT, base, "shop-" + n);
addWorktree(repo, "one", { path: at("one"), merged: true }); addWorktree(repo, "two", { path: at("two"), merged: true });
// sent: pushed, deleted on the remote
const origin = join(ROOT, base, "origin.git"); git(repo, "init", "-q", "--bare", "--initial-branch=main", origin); git(repo, "remote", "add", "origin", origin); git(repo, "push", "-q", "origin", "main");
addWorktree(repo, "sent", { path: at("sent") }); git(at("sent"), "commit", "-q", "--allow-empty", "-m", "sent work"); git(at("sent"), "push", "-q", "-u", "origin", "sent"); git(origin, "branch", "-q", "-D", "sent");
const app = await startApp(); const page = app.page;
const t = await app.open(at("one")); await page.reload();
const row = (n) => page.locator('[data-testid="sidebar-row"][data-kind="worktree"]').filter({ has: page.getByText("shop-" + n, { exact: true }) });
await row("sent").waitFor(); await wait(800);
log("before fetch", (await row("sent").innerText()).replace(/\s+/g, " "));
await page.getByRole("button", { name: "Fetch", exact: true }).click(); await wait(3000);
log("after fetch", (await row("sent").innerText()).replace(/\s+/g, " "));
const hold = spawn("C:\\Windows\\System32\\PING.EXE", ["-n", "60", "127.0.0.1"], { cwd: at("two"), stdio: "ignore", windowsHide: true });
await page.getByRole("button", { name: "Commands" }).click(); await page.getByRole("combobox").fill("clean up worktrees"); await page.keyboard.press("Enter");
const win = page.getByTestId("cleanup"); await win.getByTestId("cleanup-confirm").click(); await win.getByTestId("cleanup-rest").first().waitFor(); await wait(2500);
const text = async () => (await win.innerText()).replace(/\n+/g, " | ");
log("results", await text(), "tabs", (await app.tabs()).length);
hold.kill(); await wait(500);
await page.getByRole("button", { name: "Try again with shop-two" }).click(); await wait(2000);
log("retry", await text(), fs.existsSync(at("two")));
await app.stop();
// bare repository with worktrees
const bare = join(ROOT, base, "proj", ".bare"); git(repo, "clone", "-q", "--bare", repo, bare);
const bw = join(ROOT, base, "proj", "feature"); git(bare, "worktree", "add", "-q", "-b", "feature", bw, "main"); const bm = join(ROOT, base, "proj", "main"); git(bare, "worktree", "add", "-q", bm, "main"); write(join(bm, "keep.txt"));
const app2 = await startApp(); const m = await app2.open(bm); const r = await app2.remove(m, bw); log("bare", short(r.q), res(r.res), fs.existsSync(bw), fs.existsSync(join(bm, "keep.txt")), listed(bare));
await app2.stop();
