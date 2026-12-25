const { createRequire } = require('module');
const WT = process.env.QA_WORKTREE; // the root of the reviewed checkout
const req = createRequire(WT + '/ui/package.json');
const { chromium } = req('@playwright/test');
const { spawn, execFileSync, spawnSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os'), readline = require('readline'), crypto = require('crypto');

const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'qa-cw-')));
if (root.toLowerCase().includes('-worktrees')) throw new Error('bad root');
const gitconfig = path.join(root, 'gitconfig');
fs.writeFileSync(gitconfig, '[user]\n\tname = Ada Example\n\temail = ada@example.test\n[core]\n\tautocrlf = false\n');
const env = { ...process.env, GIT_CONFIG_GLOBAL: gitconfig, GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0' };
const git = (cwd, ...a) => execFileSync('git', a, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const tryGit = (cwd, ...a) => spawnSync('git', a, { cwd, env, encoding: 'utf8' });
const write = (f, t) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
function project(name, { remote = false, parent = root } = {}) {
  const repo = path.join(parent, name);
  fs.mkdirSync(repo, { recursive: true });
  git(repo, 'init', '-q', '--initial-branch=main');
  write(path.join(repo, 'readme.md'), 'app\n');
  write(path.join(repo, '.gitignore'), 'node_modules/\nopenspec\nopenspec/\n');
  git(repo, 'add', '-A'); git(repo, 'commit', '-qm', 'Start the project');
  if (remote) {
    const bare = path.join(parent, name + '-origin.git');
    fs.mkdirSync(bare); git(bare, 'init', '-q', '--bare', '--initial-branch=main');
    git(repo, 'remote', 'add', 'origin', bare); git(repo, 'push', '-qu', 'origin', 'main');
  }
  return repo;
}
function colleague(repo, msg = 'From a colleague') {
  const bare = repo + '-origin.git', other = repo + '-colleague';
  if (!fs.existsSync(other)) git(root, 'clone', '-q', bare, other);
  write(path.join(other, msg.replace(/\W/g, '') + '.txt'), 'x\n');
  git(other, 'add', '-A'); git(other, 'commit', '-qm', msg); git(other, 'push', '-q', 'origin', 'HEAD:main');
  return git(other, 'rev-parse', 'HEAD');
}
/** A file-by-file picture of a folder; links are listed, never followed. */
function snapshot(dir) {
  const out = [];
  (function walk(d, rel) {
    for (const n of fs.readdirSync(d).sort()) {
      const f = path.join(d, n), r = rel + n, s = fs.lstatSync(f);
      if (s.isSymbolicLink()) out.push(r + ' -> link');
      else if (s.isDirectory()) { out.push(r + '/'); walk(f, r + '/'); }
      else out.push(`${r} ${s.size} ${s.mtimeMs} ${crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex')}`);
    }
  })(dir, '');
  return out.join('\n');
}
function links(dir) {
  const out = [];
  (function walk(d) {
    for (const n of fs.readdirSync(d)) {
      const f = path.join(d, n), s = fs.lstatSync(f);
      if (s.isSymbolicLink()) out.push(f); else if (s.isDirectory()) walk(f);
    }
  })(dir);
  return out;
}
/** Removes this run's own sandbox: the links themselves first, then a check, then the rest. */
function cleanup() {
  if (!path.basename(root).startsWith('qa-cw-')) throw new Error('not mine');
  for (const l of links(root)) { try { fs.unlinkSync(l); } catch { fs.rmdirSync(l); } }
  if (links(root).length) throw new Error('links left');
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
let server, browser, context, base;
async function start(dataName = 'data') {
  const data = path.join(root, dataName); fs.mkdirSync(data, { recursive: true });
  const exe = WT + '/src/ZeusApps.Git.Desktop/bin/Release/net10.0/switchyard.exe';
  server = spawn(exe, ['--no-window', '--data-dir', data], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true, env });
  const url = await new Promise((ok, no) => { readline.createInterface({ input: server.stdout }).once('line', ok); server.once('exit', c => no(new Error('exit ' + c))); });
  browser ??= await chromium.launch({ channel: 'msedge', headless: true });
  base = new URL(url).origin;
  context = await browser.newContext({ baseURL: base, viewport: { width: 1440, height: 900 } });
  const page = await context.newPage(); await page.goto(url);
  await context.route(/open-in-editor$/, r => r.fulfill({ status: 204 }));
  await context.request.put('/api/preferences', { data: { theme: 'light', lightTheme: 'switchyard', darkTheme: 'switchyard', calmMode: false, sidebarWidth: 280, detailsWidth: 360, labelsWidth: 220, fileListMode: 'path', diffLayout: 'unified', ignoreWhitespace: false, markdownView: 'rendered', authorPictures: false } });
  await page.reload();
  return { page, data };
}
async function stopServer() {
  if (context) await context.close(); context = null;
  if (server && server.exitCode === null) { const e = new Promise(d => server.once('exit', d)); server.stdin.end(); await e; }
}
async function stop() { await stopServer(); if (browser) await browser.close(); browser = null; }
const api = {
  async call(method, url, data) { const r = await context.request.fetch(url, { method, data }); const t = await r.text(); let b; try { b = JSON.parse(t); } catch { b = t; } return { status: r.status(), body: b }; },
  async open(p) { const r = await api.call('POST', '/api/repositories', { path: p }); if (!r.body.id) throw new Error('open ' + JSON.stringify(r.body)); return r.body.id; },
  read: (id, q = '') => api.call('GET', `/api/repositories/${id}/worktrees/new${q}`),
  check: (id, name, extra = '') => api.call('GET', `/api/repositories/${id}/worktrees/new/name?name=${encodeURIComponent(name)}${extra}`),
  async create(id, name, { folder = null, links = [], kind, value } = {}) {
    const q = (kind ? `&kind=${kind}&value=${encodeURIComponent(value)}` : '') + (folder ? `&folder=${encodeURIComponent(folder)}` : '');
    const c = await api.check(id, name, q);
    if (!c.body.commit || c.body.problem || c.body.folderProblem) return { check: c.body, status: c.status };
    const r = await api.call('POST', `/api/repositories/${id}/worktrees`, { kind, value, name, folder, action: c.body.action, commit: c.body.commit, links });
    return { check: c.body, status: r.status, result: r.body };
  },
};
const mask = s => String(s).split(root).join('<sandbox>').split(root.replace(/\\/g, '/')).join('<sandbox>').split(root.replace(/\\/g, '\\\\')).join('<sandbox>').split(os.homedir()).join('~').split(os.userInfo().username).join('<user>');
const log = (label, v) => console.log(mask(label + ' ' + (typeof v === 'string' ? v : JSON.stringify(v))));
module.exports = { root, env, git, tryGit, write, project, colleague, snapshot, links, cleanup, start, stop, stopServer, api, log, mask, fs, path, WT, gitconfig, get context() { return context; } };
