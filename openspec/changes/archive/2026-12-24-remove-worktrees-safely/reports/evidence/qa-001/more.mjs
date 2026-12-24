import { startApp, makeRepo, addWorktree, git, write, fs, join, ROOT, log, short, res, listed, wait, env } from "./lib.mjs";
import { spawn } from "node:child_process";
const base = process.argv[2];
const repo = makeRepo(base); const lib = makeRepo(base, "lib");
git(repo, "submodule", "add", "-q", lib, "mod"); git(repo, "commit", "-qm", "add mod");
const app = await startApp(); const main = await app.open(repo); const api = app.context.request;
// uninitialized submodule folder
let w = addWorktree(repo, "subun"); write(join(w, "mod", "notes", "written-here.txt"), "precious\n");
let r = await app.remove(main, w); log("uninit submodule: question", short(r.q), res(r.res), "file still there", fs.existsSync(join(w, "mod", "notes", "written-here.txt")), "folder", fs.existsSync(w));
// own tab watches again after a refusal
w = addWorktree(repo, "resume"); const t = await app.open(w);
const hold = spawn("C:\\Windows\\System32\\PING.EXE", ["-n", "30", "127.0.0.1"], { cwd: w, stdio: "ignore", windowsHide: true }); await wait(800);
r = await app.remove(main, w); log(res(r.res)); hold.kill(); await wait(500);
write(join(w, "after.txt")); await wait(3000); log("tab after refusal", (await app.tabs()).find((x) => x.id === t));
// ignored folder contents and files
w = addWorktree(repo, "ign"); write(join(w, ".venv", ".gitignore"), "*\n"); write(join(w, ".venv", "lib", "a.py")); write(join(w, "deep", "er", ".env")); write(join(w, "node_modules", ".env"));
log("ignored shapes", short(await app.question(main, w)));
// fetch during removal
git(repo, "remote", "add", "origin", lib);
w = addWorktree(repo, "fetching"); for (let f = 0; f < 3000; f++) write(join(w, "node_modules", "f" + f));
const q = await app.question(main, w);
const [rm, sync] = await Promise.all([app.post(main, [{ path: w, token: q.token }]), api.post(`/api/repositories/${main}/sync`, { data: { kind: "fetch" } })]);
log("with fetch", res(rm[0]), sync.status(), (await sync.text()).slice(0, 100), fs.existsSync(w));
// stale and unknown identifiers, invalid input
const bad = async (name, p) => { const x = await p; log(name, x.status(), (await x.text()).slice(0, 160)); };
await bad("question unknown tab", api.get(`/api/repositories/nope/worktrees/removal?path=${encodeURIComponent(w)}`));
await bad("question relative path", api.get(`/api/repositories/${main}/worktrees/removal?path=..%2Fx`));
await bad("question no path", api.get(`/api/repositories/${main}/worktrees/removal`));
await bad("question main", api.get(`/api/repositories/${main}/worktrees/removal?path=${encodeURIComponent(repo)}`));
await bad("question other folder", api.get(`/api/repositories/${main}/worktrees/removal?path=${encodeURIComponent(lib)}`));
await bad("question nul", api.get(`/api/repositories/${main}/worktrees/removal?path=D%3A%5Ca%00b`));
await bad("remove empty", api.post(`/api/repositories/${main}/worktrees/remove`, { data: { items: [] } }));
await bad("remove null item", api.post(`/api/repositories/${main}/worktrees/remove`, { data: { items: [null] } }));
await bad("remove no body", api.post(`/api/repositories/${main}/worktrees/remove`, { data: {} }));
await bad("remove main", api.post(`/api/repositories/${main}/worktrees/remove`, { data: { items: [{ path: repo }] } }));
await bad("finished unknown", api.get(`/api/repositories/nope/worktrees/finished`));
await bad("leftover unknown", api.post(`/api/worktree-leftovers/abc/delete`));
log("main intact", fs.existsSync(join(repo, "readme.md")), git(repo, "status", "--porcelain").trim());
await app.stop();
