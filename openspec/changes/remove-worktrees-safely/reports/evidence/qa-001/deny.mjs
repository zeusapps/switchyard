import { startApp, makeRepo, addWorktree, git, write, junction, fs, join, ROOT, log, short, res, env } from "./lib.mjs";
import { execFileSync } from "node:child_process";
const base = process.argv[2];
const repo = makeRepo(base); const app = await startApp(); const main = await app.open(repo);
const shared = join(ROOT, base, "shared"); write(join(shared, "private", "f"));
execFileSync("icacls", [join(shared, "private"), "/deny", "*S-1-1-0:(RD)"], { stdio: "ignore" });
try {
  const w = addWorktree(repo, "deny"); junction(shared, join(w, "docs"));
  const r = await app.remove(main, w); log("junction to folder with an unreadable subfolder", short(r.q).refusal ?? "", res(r.res));
  const w2 = addWorktree(repo, "deny2"); junction(shared, join(w2, "node_modules", "docs"));
  const r2 = await app.remove(main, w2); log("same under ignored", res(r2.res));
} finally { execFileSync("icacls", [join(shared, "private"), "/remove:d", "*S-1-1-0"], { stdio: "ignore" }); }
await app.stop();
