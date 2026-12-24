import { startApp, makeRepo, addWorktree, snapshot, diff, git, write, fs, join, ROOT, log, short, res, listed, wait, env } from "./lib.mjs";
import { spawn } from "node:child_process";
const repo = makeRepo("use2"); const lib = makeRepo("use2", "lib");
const app = await startApp();
const main = await app.open(repo);
const mine = [];
const run = (file, args, opts = {}) => { const c = spawn(file, args, { stdio: "ignore", windowsHide: true, env, ...opts }); mine.push(c); return c; };
const end = async (c) => { const e = new Promise((d) => c.once("exit", d)); c.kill(); await e; await wait(300); };
const head = (n) => log("--- " + n);
async function inUse(name, prepare) {
  head(name);
  const w = addWorktree(repo, name); write(join(w, "node_modules", "a.txt")); write(join(w, "dist", "keep.txt"));
  const holder = await prepare(w); await wait(1500);
  const before = snapshot(w);
  let r = await app.remove(main, w); log(res(r.res), "unchanged", diff(before, snapshot(w)).length === 0, "listed", listed(repo).some((p) => p.endsWith("wt-" + name)), "siblings", fs.readdirSync(join(ROOT, "use2")).filter((x) => x.includes("removing")));
  await end(holder);
  const [x] = await app.post(main, [{ path: w, token: r.q.token }]); log("retry", res(x), fs.existsSync(w));
}
await inUse("dll", async (w) => { const dll = join(w, "dist", "Held.dll"); fs.copyFileSync("C:\\Program Files\\dotnet\\dotnet.exe", join(w, "dist", "x.bin")); fs.copyFileSync(join("D:\\Code\\ZeusApps.Git-worktrees\\remove-worktrees-safely\\src\\ZeusApps.Git.Core\\bin\\Release\\net10.0", "ZeusApps.Git.Core.dll"), dll); return run("pwsh", ["-NoProfile", "-NonInteractive", "-Command", `$a=[Reflection.Assembly]::LoadFrom('${dll}'); Start-Sleep 60`]); });
await inUse("exe", async (w) => { const exe = join(w, "node_modules", "myping.exe"); fs.copyFileSync("C:\\Windows\\System32\\PING.EXE", exe); return run(exe, ["-n", "60", "127.0.0.1"], { cwd: ROOT }); });
await inUse("cwd", async (w) => run("cmd.exe", ["/d", "/c", "ping -n 60 127.0.0.1"], { cwd: w, detached: false }));
await inUse("deepcwd", async (w) => run("C:\\Windows\\System32\\PING.EXE", ["-n", "60", "127.0.0.1"], { cwd: join(w, "node_modules") }));
await inUse("openfile", async (w) => run("pwsh", ["-NoProfile", "-NonInteractive", "-Command", `$f=[IO.File]::Open('${join(w, "dist", "keep.txt")}','Open','ReadWrite','None'); Start-Sleep 60`]));
head("remove right after opening the tab");
for (let i = 0; i < 3; i++) { const w = addWorktree(repo, "quick" + i); for (let f = 0; f < 300; f++) write(join(w, "many", i + "-" + f)); await app.open(w); const r = await app.remove(main, w); if (r.res.outcome === "changed") { const q = await app.question(main, w); const [x] = await app.post(main, [{ path: w, token: q.token }]); log(res(x)); } else log(res(r.res)); }

head("written during the removal (into the renamed folder, at once)");
function watcher(w, script) { return run("pwsh", ["-NoProfile", "-NonInteractive", "-Command", `$d='${w}.removing-1'; $end=(Get-Date).AddSeconds(60); while((Get-Date) -lt $end){ if([IO.Directory]::Exists($d)){ ${script}; break } Start-Sleep -Milliseconds 1 }`]); }
function big(w, n = 6000) { for (let f = 0; f < n; f++) write(join(w, "node_modules", "d" + (f % 40), "f" + f)); }
for (const [name, delay] of [["during1", 0], ["during2", 700]]) {
  const w = addWorktree(repo, name); for (let f = 0; f < 3000; f++) write(join(w, "src", "gen", "f" + f)); git(w, "add", "-A"); git(w, "commit", "-qm", "gen"); big(w, 500);
  const c = watcher(w, `Start-Sleep -Milliseconds ${delay}; [IO.Directory]::CreateDirectory($d+'\\late')|Out-Null; [IO.File]::WriteAllText($d+'\\late\\late.txt','late'); 'ok'`); await wait(2000);
  const r = await app.remove(main, w); log(delay + " ms", res(r.res), "folder", fs.existsSync(w), "late", fs.existsSync(join(w, "late", "late.txt")), fs.existsSync(w + ".removing-1"), r.res.question ? short(r.res.question).changes : "");
  await end(c).catch(() => {});
}
head("file held during the deletion");
{
  const w = addWorktree(repo, "held"); big(w); write(join(w, "node_modules", "zz-held.txt"), "h");
  const c = watcher(w, `while([IO.Directory]::Exists('${join(repo, ".git", "worktrees", "wt-held")}')){}; $f=[IO.File]::Open($d+'\\node_modules\\zz-held.txt','Open','Read','Read'); Start-Sleep 25`); await wait(2000);
  const r = await app.remove(main, w); log(res(r.res), "listed", listed(repo).some((p) => p.endsWith("wt-held")));
  if (r.res.left) { const again = async () => res(await (await app.context.request.post(`/api/worktree-leftovers/${r.res.left.id}/delete`)).json()); log("retry held", await again()); await end(c); log("retry free", await again(), fs.existsSync(w + ".removing-1")); log("retry again", (await app.context.request.post(`/api/worktree-leftovers/${r.res.left.id}/delete`)).status()); }
}
head("same worktree twice at once");
{
  const w = addWorktree(repo, "twice"); big(w, 2000); const q = await app.question(main, w);
  const [a, b] = await Promise.all([app.post(main, [{ path: w, token: q.token }]), app.post(main, [{ path: w, token: q.token }])]);
  log(res(a[0]), res(b[0]), fs.existsSync(w));
  const w2 = addWorktree(repo, "twice2"); const t2 = await app.open(w2); const q1 = await app.question(main, w2); const q2 = await app.question(t2, w2);
  log("older token", res((await app.post(main, [{ path: w2, token: q1.token }]))[0]));
}
head("during fetch, commit, check");
{
  git(repo, "remote", "add", "origin", lib);
  const w = addWorktree(repo, "busy"); big(w, 3000); const t = await app.open(w); const k = addWorktree(repo, "stays"); const tk = await app.open(k); write(join(k, "s.txt"));
  const q = await app.question(main, w);
  const api = app.context.request;
  write(join(repo, "c.txt"));
  const jobs = [app.post(main, [{ path: w, token: q.token }]), api.post(`/api/repositories/${main}/fetch`), api.post(`/api/repositories/${tk}/stage`, { data: { paths: ["s.txt"] } }), api.get(`/api/repositories/${t}/status`), api.get(`/api/repositories/${t}/references`)];
  const out = await Promise.all(jobs); log(res(out[0][0]), out.slice(1).map((o) => o.status()), fs.existsSync(w), git(k, "status", "--porcelain").trim());
}
log(listed(repo), (await app.tabs()).map((t) => t.path));
await app.stop();
for (const c of mine) if (c.exitCode === null && c.signalCode === null) c.kill();
