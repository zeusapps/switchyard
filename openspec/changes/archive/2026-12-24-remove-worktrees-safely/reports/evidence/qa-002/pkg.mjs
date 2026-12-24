import { makeRepo, addWorktree, git, write, fs, join, ROOT, env, log, wait, listed, chromium } from "./lib.mjs";
import { spawn, execFileSync } from "node:child_process";
import { createInterface } from "node:readline";
const exe = join(ROOT, "package", "switchyard-0.1.2-win-x64", "switchyard.exe");
const base = process.argv[2] ?? "pkgt";
const repo = makeRepo(base); const home = join(ROOT, base);
const at = (n) => join(home, "wt-" + n);
for (const n of ["a", "b", "c", "d", "e"]) { addWorktree(repo, n, { path: at(n) }); write(join(at(n), "sub", "deeper", ".keep.log")); }
const browser = await chromium.launch({ channel: "msedge", headless: true });
async function start(cwd, args) {
  const child = spawn(exe, args, { cwd, env, stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
  let err = ""; child.stderr.on("data", (d) => (err += d));
  const url = await new Promise((ok, no) => { createInterface({ input: child.stdout }).once("line", ok); child.once("exit", (c) => no(new Error("exit " + c + " " + err))); setTimeout(() => no(new Error("no address " + err)), 40000); });
  const context = await browser.newContext(); const page = await context.newPage(); await page.goto(url); const api = context.request; const o = new URL(url).origin;
  const tabs = async () => (await (await api.get(o + "/api/repositories")).json()).tabs;
  const remove = async (path) => { const t = (await tabs())[0].id; const q = await (await api.get(`${o}/api/repositories/${t}/worktrees/removal?path=${encodeURIComponent(path)}`)).json(); const r = (await (await api.post(`${o}/api/repositories/${t}/worktrees/remove`, { data: { items: [{ path, token: q.token }] } })).json()).results[0]; return { outcome: r.outcome, message: r.message }; };
  const stop = async () => { await context.close(); const e = new Promise((d) => child.once("exit", d)); child.stdin.end(); await e; };
  return { child, tabs, remove, stop };
}
const paths = async (a) => (await a.tabs()).map((t) => t.path.slice(home.length + 1) || t.path);
const procs = () => execFileSync("powershell", ["-NoProfile", "-Command", `Get-CimInstance Win32_Process | ? { $_.Name -eq 'switchyard.exe' -and $_.CommandLine -match 'sw-qa-002' } | % { $_.ExecutablePath.Replace('${join(ROOT, "package")}','') }`], { encoding: "utf8", windowsHide: true }).trim().split(/\r?\n/);
// 1: "." through the launcher from inside a worktree
let app = await start(at("a"), ["--no-window", "--data-dir", join(home, "data1"), "."]);
await wait(1500); log("started '.' in wt-a: tabs", await paths(app), "processes", procs());
log("remove wt-a", await app.remove(at("a")), "exists", fs.existsSync(at("a")), fs.existsSync(at("a") + ".removing-1"), "listed", listed(repo).length);
await app.stop();
// 1b: from a folder deep inside
app = await start(join(at("b"), "sub", "deeper"), ["--no-window", "--data-dir", join(home, "data2"), "."]);
await wait(1500); log("started '.' deep in wt-b: tabs", await paths(app)); log("remove wt-b", await app.remove(at("b")), fs.existsSync(at("b")));
await app.stop();
// 2: relative folder and relative --data-dir
app = await start(home, ["--no-window", "--data-dir", "rel-data", "wt-c"]);
await wait(1500); log("relative: tabs", await paths(app), "data here", fs.existsSync(join(home, "rel-data")), "in install", fs.existsSync(join(ROOT, "package", "switchyard-0.1.2-win-x64", "rel-data")));
// 3: second start hands its folder over, from inside a worktree, with a relative data folder
const second = spawn(exe, ["--no-window", "--data-dir", "..\\rel-data", "."], { cwd: at("d"), env, stdio: ["pipe", "ignore", "ignore"], windowsHide: true });
const code = await new Promise((d) => second.once("exit", d)); await wait(2000);
log("second start exit", code, "tabs", await paths(app));
const third = spawn(exe, ["--data-dir", join(home, "rel-data"), "..\\wt-e"], { cwd: at("d"), env, stdio: ["pipe", "ignore", "ignore"], windowsHide: true });
const code3 = await new Promise((d) => third.once("exit", d)); await wait(2000);
log("relative folder handed over, exit", code3, "tabs", await paths(app));
for (const n of ["d", "c", "e"]) log("remove wt-" + n, await app.remove(at(n)), fs.existsSync(at(n)));
await app.stop();
// 4: no argument, started inside a worktree
addWorktree(repo, "f", { path: at("f") });
app = await start(at("f"), ["--no-window", "--data-dir", join(home, "data4")]);
await wait(1000); await (async () => { const t = await paths(app); log("no argument: tabs", t); })();
app.stop && 0;
const s = spawn(exe, ["--data-dir", join(home, "data4"), repo], { cwd: at("f"), env, stdio: "ignore", windowsHide: true }); await new Promise((d) => s.once("exit", d)); await wait(1500);
log("remove wt-f", await app.remove(at("f")), fs.existsSync(at("f")));
await app.stop(); await browser.close();
log("left over", procs());
