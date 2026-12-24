import { createRequire } from "node:module";
import { spawn, execFileSync } from "node:child_process";
import * as fs from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { createHash } from "node:crypto";
import { createInterface } from "node:readline";

export const WT = "D:\\Code\\ZeusApps.Git-worktrees\\remove-worktrees-safely";
export const ROOT = "D:\\sw-qa-002";
export const { chromium, webkit } = createRequire(join(WT, "ui", "package.json"))("@playwright/test");
export { fs, join };
const cfg = join(ROOT, "gitconfig");
if (!fs.existsSync(cfg)) fs.writeFileSync(cfg, "[user]\n\tname = Ada Example\n\temail = ada@example.test\n[core]\n\tautocrlf = false\n[protocol \"file\"]\n\tallow = always\n");
export const env = { ...process.env, GIT_CONFIG_GLOBAL: cfg, GIT_CONFIG_NOSYSTEM: "1", GIT_TERMINAL_PROMPT: "0" };

export function guard(p) {
  const r = relative(ROOT, resolve(p));
  if (!r || r.startsWith("..") || r.includes(":")) throw new Error("outside the trial folder: " + p);
  return p;
}
export function git(cwd, ...args) { guard(cwd); return execFileSync("git", args, { cwd, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); }
export function gitTry(cwd, ...args) { try { return git(cwd, ...args); } catch (e) { return String(e.stdout) + String(e.stderr); } }
export function write(p, text = "x\n") { guard(p); fs.mkdirSync(join(p, ".."), { recursive: true }); fs.writeFileSync(p, text); }
export function junction(target, p) { guard(p); guard(target); fs.mkdirSync(join(p, ".."), { recursive: true }); fs.symlinkSync(target, p, "junction"); }
export function symlink(target, p, type) { guard(p); guard(target); fs.mkdirSync(join(p, ".."), { recursive: true }); fs.symlinkSync(target, p, type); }

export function makeRepo(dir, name = "repo") {
  const repo = join(ROOT, dir, name);
  fs.mkdirSync(guard(repo), { recursive: true });
  git(repo, "init", "--quiet", "--initial-branch=main");
  write(join(repo, ".gitignore"), "node_modules/\ndist/\n.env\n*.log\n");
  write(join(repo, "readme.md"), "The application.\n");
  write(join(repo, "src", "a.txt"), "a\n");
  git(repo, "add", "-A"); git(repo, "commit", "--quiet", "-m", "Start the project");
  return repo;
}
export function addWorktree(repo, branch, opts = {}) {
  const path = opts.path ?? join(repo, "..", "wt-" + branch);
  guard(path);
  if (opts.detach) git(repo, "worktree", "add", "--quiet", "--detach", path);
  else git(repo, "worktree", "add", "--quiet", "-b", branch, path);
  if (opts.merged) {
    git(path, "commit", "--quiet", "--allow-empty", "-m", "Work of " + branch);
    git(repo, "merge", "--no-ff", "--quiet", "-m", "Merge " + branch, branch);
  }
  return path;
}

/** Every entry below the folder, links as links: the proof that what must stay is unchanged. */
export function snapshot(root, skip = []) {
  const out = {};
  const walk = (d) => {
    for (const name of fs.readdirSync(d)) {
      const p = join(d, name);
      const rel = relative(root, p);
      if (skip.some((s) => rel === s || rel.startsWith(s + sep))) continue;
      const st = fs.lstatSync(p);
      if (st.isSymbolicLink()) out[rel] = "link:" + fs.readlinkSync(p);
      else if (st.isDirectory()) { out[rel + sep] = "dir"; walk(p); }
      else { let h; try { h = createHash("sha1").update(fs.readFileSync(p)).digest("hex"); } catch (e) { h = "locked" + st.size; } out[rel] = h + ":" + (st.mode & 0o222 ? "rw" : "ro"); }
    }
  };
  walk(root);
  return out;
}
export function diff(a, b) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].filter((k) => a[k] !== b[k]).map((k) => (!(k in b) ? "gone " : !(k in a) ? "new " : "changed ") + k);
}

export async function startApp(name = "data") {
  const data = join(ROOT, name + "-" + Date.now());
  fs.mkdirSync(data, { recursive: true });
  const exe = join(WT, "src", "ZeusApps.Git.Desktop", "bin", "Release", "net10.0", "switchyard.exe");
  const child = spawn(exe, ["--no-window", "--data-dir", data], { stdio: ["pipe", "pipe", "ignore"], windowsHide: true, env });
  const lines = createInterface({ input: child.stdout });
  const url = await new Promise((ok, no) => { lines.once("line", ok); child.once("exit", (c) => no(new Error("exit " + c))); });
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, baseURL: new URL(url).origin });
  const page = await context.newPage();
  await page.goto(url);
  await context.request.put("/api/preferences", { data: { theme: "light", lightTheme: "switchyard", darkTheme: "switchyard", calmMode: false, sidebarWidth: 280, detailsWidth: 360, labelsWidth: 220, fileListMode: "path", diffLayout: "unified", ignoreWhitespace: false, markdownView: "rendered", authorPictures: false } });
  await page.goto("/");
  const app = {
    child, browser, context, page, data, url,
    async open(path) {
      guard(path);
      const r = await context.request.post("/api/repositories", { data: { path } });
      const j = await r.json();
      const tabs = (await app.tabs());
      const t = tabs.find((x) => resolve(x.path).toLowerCase() === resolve(path).toLowerCase());
      if (!t) throw new Error("no tab " + r.status() + JSON.stringify(j));
      return t.id;
    },
    async tabs() { return (await (await context.request.get("/api/repositories")).json()).tabs; },
    async question(id, path) { const r = await context.request.get(`/api/repositories/${id}/worktrees/removal?path=${encodeURIComponent(path)}`); return r.ok() ? r.json() : { status: r.status(), body: await r.text() }; },
    async finished(id) { return (await context.request.get(`/api/repositories/${id}/worktrees/finished`, { timeout: 150000 })).json(); },
    async sidebar(id) { return (await context.request.get(`/api/repositories/${id}/references`)).json(); },
    async post(id, items) { const r = await context.request.post(`/api/repositories/${id}/worktrees/remove`, { data: { items }, timeout: 120000 }); return r.ok() ? (await r.json()).results : { status: r.status(), body: await r.text() }; },
    async remove(id, path, extra = {}) { guard(path); const q = await app.question(id, path); const [res] = await app.post(id, [{ path: extra.asPath ?? path, token: q.token, deleteBranch: !!extra.deleteBranch }]); return { q, res }; },
    async closeAll() { for (const t of await app.tabs()) await context.request.delete(`/api/repositories/${t.id}`); },
    async stop() {
      await browser.close();
      if (child.exitCode === null) { const e = new Promise((d) => child.once("exit", d)); child.stdin.end(); await e; }
    },
  };
  return app;
}
export const listed = (repo) => git(repo, "worktree", "list", "--porcelain").split("\n").filter((l) => l.startsWith("worktree ")).map((l) => l.slice(9));
export const short = (q) => q && { losesWork: q.losesWork, gone: q.folderGone, refusal: q.refusal?.message, changes: q.changes.names, ignored: q.ignoredFiles.names, folders: q.ignoredFolders.names, commits: q.commits.items.map((c) => c.subject), op: q.operation, links: q.links.names, branch: q.branchChoice };
export const res = (r) => r && { outcome: r.outcome, message: r.message, files: r.files, programs: r.programs?.map((p) => p.name), branchDeleted: r.branchDeleted, branchMessage: r.branchMessage, left: r.left?.folder };
export const log = (...a) => console.log(...a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))));
export const wait = (ms) => new Promise((d) => setTimeout(d, ms));
