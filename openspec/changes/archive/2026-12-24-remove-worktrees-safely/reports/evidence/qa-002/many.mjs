import { startApp, makeRepo, addWorktree, git, write, fs, join, ROOT, log, wait } from "./lib.mjs";
const base = process.argv[2];
const repo = makeRepo(base, "shop");
for (let i = 0; i < 60; i++) addWorktree(repo, "feature-with-a-long-name-" + i, { path: join(ROOT, base, "shop-" + i), merged: true });
const app = await startApp(); const main = await app.open(repo); await app.sidebar(main);
let t = Date.now(); const s = await app.sidebar(main); log("sidebar ms", Date.now() - t, "marked", s.worktrees.filter((w) => w.finished).length);
t = Date.now(); const f = await app.finished(main); log("finished ms", Date.now() - t, f.worktrees.length);
t = Date.now(); const out = await app.post(main, f.worktrees.map((w) => ({ path: w.path, token: w.question.token }))); log("remove ms", Date.now() - t, out.filter((r) => r.outcome === "removed").length, git(repo, "worktree", "list").trim().split("\n").length);
await app.stop();
