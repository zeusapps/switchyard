import { startApp, makeRepo, addWorktree, git, write, fs, join, ROOT, WT, log, short, wait } from "./lib.mjs";
const base = process.argv[2] ?? "bare";
const repo = makeRepo(base); const proj = join(ROOT, base, "proj"); const bare = join(proj, ".bare"); git(repo, "clone", "-q", "--bare", repo, bare);
const bm = join(proj, "main"); git(bare, "worktree", "add", "-q", bm, "main");
git(bare, "worktree", "add", "-q", "-b", "just-made", join(proj, "just-made"), "main");
const app = await startApp(); const m = await app.open(bm);
log("marks", (await app.sidebar(m)).worktrees.map((w) => [w.name, w.finished]));
log("cleanup", (await app.finished(m)).worktrees.map((w) => [w.branch, w.reason, "chosen at first:", !w.question.losesWork && !w.question.refusal]));
await app.page.reload(); await app.page.locator('[data-testid="sidebar-row"][data-kind="worktree"]').first().waitFor(); await wait(700);
await app.page.screenshot({ path: join(WT, "openspec", "changes", "remove-worktrees-safely", "screenshots", "qa-031-new-branch-marked-merged.png") });
// non-bare with reflogs off
const r2 = makeRepo(base, "plain"); git(r2, "config", "core.logAllRefUpdates", "false"); addWorktree(r2, "just-made-2", { path: join(ROOT, base, "just-made-2") });
const p = await app.open(r2); await wait(1000); log("logAllRefUpdates=false", (await app.sidebar(p)).worktrees.map((w) => [w.name, w.finished]));
await app.stop();
