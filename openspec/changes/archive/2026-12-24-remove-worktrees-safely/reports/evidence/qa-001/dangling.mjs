import { startApp, makeRepo, addWorktree, git, write, junction, symlink, fs, join, ROOT, log, short, res } from "./lib.mjs";
const repo = makeRepo("dang");
const app = await startApp();
const main = await app.open(repo);
let n = 0;
for (const [name, at] of [["junction at root", "dangling"], ["junction in untracked folder", "notes/dangling"], ["junction deep in ignored folder", "node_modules/a/b/dangling"], ["junction named as ignored", "dist"]]) {
  const w = addWorktree(repo, "d" + ++n); const target = join(ROOT, "dang", "target" + n); write(join(target, "f.txt"));
  junction(target, join(w, at)); fs.renameSync(target, target + "-moved");
  const r = await app.remove(main, w); log(name, short(r.q).refusal ?? short(r.q).links, res(r.res));
}
for (const kind of ["dir", "file"]) {
  const w = addWorktree(repo, "d" + ++n); symlink(join(ROOT, "dang", "nothing" + n), join(w, "dangling-" + kind), kind);
  const r = await app.remove(main, w); log("dangling symlink " + kind, short(r.q).refusal ?? short(r.q).links, res(r.res));
}
// a junction that points at itself (loop)
{ const w = addWorktree(repo, "loop"); junction(join(w, "loop"), join(w, "loop")); const r = await app.remove(main, w); log("self loop", short(r.q).refusal ?? short(r.q).links, res(r.res)); }
await app.stop();
