import { startApp, makeRepo, addWorktree, snapshot, diff, git, gitTry, write, junction, fs, join, ROOT, log, short, res, listed, wait } from "./lib.mjs";
const repo = makeRepo("lose");
const app = await startApp();
const main = await app.open(repo);
const head = (n) => log("--- " + n);

head("clean");
let w = addWorktree(repo, "clean"); const keep = addWorktree(repo, "keep"); write(join(keep, "u.txt"));
let k = snapshot(keep, [".git"]); let refs = git(repo, "for-each-ref");
let r = await app.remove(main, w); log(short(r.q), res(r.res), fs.existsSync(w), listed(repo).length, diff(k, snapshot(keep, [".git"])), refs === git(repo, "for-each-ref"));

head("locked");
w = addWorktree(repo, "locked"); git(repo, "worktree", "lock", "--reason", "agent works here", w);
let s = snapshot(w); r = await app.remove(main, w); log(short(r.q), res(r.res), diff(s, snapshot(w)));

head("env, node_modules, skip-worktree, assume-unchanged, sub .env");
w = addWorktree(repo, "env"); write(join(w, ".env"), "KEY=1\n"); write(join(w, "node_modules", "a.js")); write(join(w, "config", "local", ".env"));
write(join(w, "readme.md"), "changed hidden\n"); git(w, "update-index", "--skip-worktree", "readme.md");
write(join(w, "src", "a.txt"), "changed hidden 2\n"); git(w, "update-index", "--assume-unchanged", "src/a.txt");
log("git status says", git(w, "status", "--porcelain"));
r = await app.question(main, w); log(short(r));

head("detached with two commits");
w = addWorktree(repo, "det", { detach: true }); git(w, "commit", "--allow-empty", "-qm", "Lonely one"); git(w, "commit", "--allow-empty", "-qm", "Lonely two");
log(short(await app.question(main, w)));

head("rebase in progress");
write(join(repo, "c.txt"), "main\n"); git(repo, "add", "-A"); git(repo, "commit", "-qm", "main c");
w = join(ROOT, "lose", "wt-reb"); git(repo, "worktree", "add", "-q", "-b", "reb", w, "HEAD~1"); write(join(w, "c.txt"), "branch\n"); git(w, "add", "-A"); git(w, "commit", "-qm", "branch c"); log(gitTry(w, "rebase", "main").slice(0, 60));
log(short(await app.question(main, w)));

head("merge in progress (no conflict, not committed)");
w = addWorktree(repo, "mrg"); git(repo, "commit", "-q", "--allow-empty", "-m", "ahead"); git(w, "commit", "-q", "--allow-empty", "-m", "side"); gitTry(w, "merge", "--no-ff", "--no-commit", "main");
log(short(await app.question(main, w)));

head("clone, bare repo, nested worktree inside");
w = addWorktree(repo, "clone"); git(w, "clone", "-q", repo, join(w, "vendor", "copy")); s = snapshot(w); r = await app.remove(main, w); log(short(r.q), res(r.res), diff(s, snapshot(w)));
w = addWorktree(repo, "bare"); git(w, "init", "-q", "--bare", join(w, "node_modules", "bare.git")); r = await app.remove(main, w); log(res(r.res), fs.existsSync(w));
w = addWorktree(repo, "outer"); const inner = addWorktree(repo, "inner", { path: join(w, "node_modules", "inner") }); write(join(inner, "mine.txt")); r = await app.remove(main, w); log(res(r.res), fs.existsSync(join(inner, "mine.txt")));

head("nested in main worktree");
const nested = addWorktree(repo, "nest", { path: join(repo, ".claude", "worktrees", "nest") }); const m = snapshot(repo, [".git", ".claude"]);
r = await app.remove(main, nested); log(res(r.res), fs.existsSync(nested), fs.existsSync(join(repo, ".claude", "worktrees")), diff(m, snapshot(repo, [".git", ".claude"])));

head("submodule: initialized, and files in an uninitialized one");
const lib = makeRepo("lose", "lib"); git(repo, "submodule", "add", "-q", lib, "mod"); git(repo, "commit", "-qm", "add mod");
w = addWorktree(repo, "subinit"); git(w, "submodule", "update", "--init", "-q"); r = await app.remove(main, w); log(res(r.res), fs.existsSync(w));
git(w, "submodule", "deinit", "-f", "--all"); r = await app.remove(main, w); log("deinit", res(r.res), fs.existsSync(w));
w = addWorktree(repo, "subun"); write(join(w, "mod", "written-here.txt"), "precious\n"); log("status:", git(w, "status", "--porcelain", "--ignored"));
r = await app.question(main, w); log(short(r));

head("question open: new file / commit / modify / new file in ignored folder / branch moves");
w = addWorktree(repo, "open1"); let q = await app.question(main, w); write(join(w, "new.txt"));
let [x] = await app.post(main, [{ path: w, token: q.token }]); log(res(x), short(x.question), fs.existsSync(join(w, "new.txt")));
q = await app.question(main, w); write(join(w, "readme.md"), "later\n"); [x] = await app.post(main, [{ path: w, token: q.token }]); log(res(x));
q = await app.question(main, w); git(w, "checkout", "-q", "--detach"); git(w, "commit", "-q", "--allow-empty", "-m", "late lonely"); [x] = await app.post(main, [{ path: w, token: q.token }]); log(res(x), short(x.question).commits);
w = addWorktree(repo, "open2"); write(join(w, "node_modules", "a.js")); q = await app.question(main, w); write(join(w, "node_modules", "report.txt")); write(join(w, "dist", "new.txt")); [x] = await app.post(main, [{ path: w, token: q.token }]); log("new ignored folder", res(x), short(x.question)?.folders);
w = addWorktree(repo, "open3", { merged: true }); q = await app.question(main, w); git(w, "commit", "-q", "--allow-empty", "-m", "moved on"); [x] = await app.post(main, [{ path: w, token: q.token, deleteBranch: true }]); log("branch moved", res(x), x.question && short(x.question).branch);
log("bad token", res((await app.post(main, [{ path: w, token: "nope" }]))[0]));

head("branches: squash, old local main, upstream only, checked out twice");
w = addWorktree(repo, "squash"); write(join(w, "s1.txt")); git(w, "add", "-A"); git(w, "commit", "-qm", "s1"); write(join(w, "s2.txt")); git(w, "add", "-A"); git(w, "commit", "-qm", "s2");
git(repo, "merge", "-q", "--squash", "squash"); git(repo, "commit", "-qm", "squashed"); log(short(await app.question(main, w)).branch);
const origin = join(ROOT, "lose", "origin.git"); git(repo, "init", "-q", "--bare", origin); git(repo, "remote", "add", "origin", origin); git(repo, "push", "-q", "origin", "main");
w = addWorktree(repo, "oldmain"); git(w, "commit", "-q", "--allow-empty", "-m", "feature"); git(w, "push", "-q", "-u", "origin", "oldmain"); git(w, "push", "-q", "origin", "oldmain:main"); git(repo, "fetch", "-q"); git(repo, "remote", "set-head", "origin", "main");
r = await app.remove(main, w, { deleteBranch: true }); log(short(r.q).branch, res(r.res), "local", gitTry(repo, "branch", "--list", "oldmain").trim() || "deleted", "remote", git(repo, "ls-remote", "origin", "oldmain").trim() ? "stays" : "gone");

head("folder gone");
w = addWorktree(repo, "gone"); const gone2 = addWorktree(repo, "gone2"); fs.renameSync(w, w + "-moved-away"); fs.renameSync(gone2, gone2 + "-moved-away");
r = await app.remove(main, w); log(short(r.q), res(r.res), listed(repo).some((p) => p.endsWith("wt-gone2")), listed(repo).some((p) => p.endsWith("wt-gone")));

head("case, spaces, non-Latin, read-only, long paths");
w = addWorktree(repo, "names", { path: join(ROOT, "lose", "Wt Ünï папка  x") });
write(join(w, "файл с пробелом.txt")); write(join(w, "node_modules", "ro.txt")); fs.chmodSync(join(w, "node_modules", "ro.txt"), 0o444);
const long = join(w, "node_modules", ..."abcdefghij".split("").map((c) => c.repeat(30))); fs.mkdirSync("\\\\?\\" + long, { recursive: true }); fs.writeFileSync("\\\\?\\" + join(long, "f.txt"), "x"); fs.writeFileSync("\\\\?\\" + join(long, "trailing."), "x"); fs.writeFileSync("\\\\?\\" + join(w, "node_modules", "nul"), "x");
const upper = w.toUpperCase(); r = await app.remove(main, w, { asPath: upper }); log(short(r.q), res(r.res), fs.existsSync(w));
if (r.res.outcome === "changed") { q = await app.question(main, upper); [x] = await app.post(main, [{ path: upper, token: q.token }]); log("upper both", res(x), fs.existsSync(w)); }
log(listed(repo));
await app.stop();
