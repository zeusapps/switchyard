// Run with QA_WORKTREE=<top of the worktree> and B=webkit or B=edge. The harness starts fake claude and codex, never a real client.
import { createRequire } from "node:module";
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { createInterface } from "node:readline";
const W = process.env.QA_WORKTREE; // the top of the worktree
export const pw = createRequire(W + "/ui/package.json")("@playwright/test");
export const root = mkdtempSync(join(tmpdir(), "sy-qa-"));
const cfg = join(root, "gitconfig");
writeFileSync(cfg, "[user]\n\tname = Ada Example\n\temail = ada@example.test\n[core]\n\tautocrlf = false\n[maintenance]\n\tauto = false\n");
const env = { ...process.env, GIT_CONFIG_GLOBAL: cfg, GIT_CONFIG_NOSYSTEM: "1", SWITCHYARD_BELL_TOWER: join(root, "none.exe") };
// Fake claude and codex first on PATH, as the browser tests do: no probe starts a real client.
const fakes = join(root, "fake-clients"); mkdirSync(fakes, { recursive: true });
for (const name of ["claude", "codex"]) writeFileSync(join(fakes, `${name}.cmd`), `@echo off\r\nnode "${W}/ui/e2e/fake-client.mjs" ${name} %*\r\n`);
writeFileSync(join(fakes, "control.json"), JSON.stringify({ claude: { delayMs: 1500, answer: "drafted line" }, codex: { delayMs: 1500, answer: "drafted line" } }));
const pathKey = Object.keys(env).find((k) => k.toLowerCase() === "path") ?? "PATH";
env[pathKey] = fakes + ";" + env[pathKey]; env.FAKE_CLIENT_DIR = fakes;
export const git = (cwd, ...a) => execFileSync("git", a, { cwd, env, encoding: "utf8" });
export function repo(name, files = { "a.txt": "one\n", "b.txt": "one\n" }) {
  const p = join(root, name); mkdirSync(p);
  git(p, "init", "-q", "-b", "main");
  for (const [f, t] of Object.entries(files)) write(p, f, t);
  git(p, "add", "-A"); git(p, "commit", "-qm", "Start");
  return p;
}
export function write(p, f, t = "x\n") { mkdirSync(dirname(join(p, f)), { recursive: true }); writeFileSync(join(p, f), t); }
export const status = (p) => git(p, "status", "--porcelain", "-z", "--untracked-files=all").split("\0").filter(Boolean).sort();
export async function app(browserName) {
  const data = join(root, "data-" + Math.random().toString(36).slice(2)); mkdirSync(data);
  const child = spawn(W + "/src/ZeusApps.Git.Desktop/bin/Release/net10.0/switchyard.exe", ["--no-window", "--data-dir", data], { env, stdio: ["pipe", "pipe", "ignore"], windowsHide: true });
  const url = await new Promise((done) => createInterface({ input: child.stdout }).once("line", done));
  const browser = browserName === "webkit" ? await pw.webkit.launch({ headless: true }) : await pw.chromium.launch({ channel: "msedge", headless: true });
  const context = await browser.newContext({ baseURL: new URL(url).origin, viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(url);
  await context.request.put("/api/preferences", { data: { theme: process.env.T ?? "light", lightTheme: "switchyard", darkTheme: "switchyard", calmMode: false, sidebarWidth: 280, detailsWidth: 360, labelsWidth: 220, fileListMode: "path", diffLayout: "unified", ignoreWhitespace: false, markdownView: "rendered", authorPictures: false, keyHints: true, keyLayout: "default", sidebarCollapsed: false, detailsCollapsed: false } });
  await page.reload();
  const open = async (p) => {
    const r = await context.request.post("/api/repositories", { data: { path: p } });
    const j = await r.json();
    const list = await (await context.request.get("/api/repositories")).json();
    return (j.id ?? list.tabs.at(-1).id);
  };
  const stop = async () => { await browser.close(); const e = new Promise((d) => child.once("exit", d)); child.stdin.end(); await e; };
  return { page, context, open, stop, data };
}
