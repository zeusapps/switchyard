import { startApp, makeRepo, addWorktree, git, write, fs, join, ROOT, log, short, res, listed, wait } from "./lib.mjs";
const base = process.argv[2];
const repo = makeRepo(base);
for (const [mode, when] of [["close", "renamed"], ["close", "forgotten"], ["kill", "renamed"], ["kill", "forgotten"]]) {
  const app = await startApp(); const main = await app.open(repo);
  const name = mode + "-" + when; const w = addWorktree(repo, name);
  for (let f = 0; f < 4000; f++) write(join(w, "src", "gen", "f" + f)); git(w, "add", "-A"); git(w, "commit", "-qm", "gen");
  for (let f = 0; f < 8000; f++) write(join(w, "node_modules", "d" + (f % 40), "f" + f)); write(join(w, ".env"), "S=1\n"); write(join(w, "staged.txt"), "staged\n"); git(w, "add", "staged.txt");
  const q = await app.question(main, w);
  const job = app.post(main, [{ path: w, token: q.token }]).then(res, (e) => "no answer: " + e.message.split("\n")[0]);
  const meta = join(repo, ".git", "worktrees", "wt-" + name);
  const until = when === "renamed" ? () => fs.existsSync(w + ".removing-1") : () => !fs.existsSync(meta);
  while (!until()) await wait(2);
  const t = Date.now();
  if (mode === "close") app.child.stdin.end(); else app.child.kill();
  await new Promise((d) => (app.child.exitCode !== null || app.child.signalCode !== null ? d() : app.child.once("exit", d)));
  await wait(500);
  const count = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { recursive: true }).length : null);
  log(name, "app ended after", Date.now() - t, "ms; old folder", count(w), "removing folder", count(w + ".removing-1"), "git lists", listed(repo).some((p) => p.endsWith("wt-" + name)), await job);
  await app.browser.close();
  if (listed(repo).some((p) => p.endsWith("wt-" + name))) {
    const again = await startApp(); const m = await again.open(repo);
    log("  sidebar", (await again.sidebar(m)).worktrees.filter((x) => x.name.includes(name)).map((x) => ({ missing: x.missing, finished: x.finished })));
    log("  question", short((await again.finished(m)).worktrees.find((x) => x.path.endsWith(name))?.question));
    await again.stop();
  }
}
