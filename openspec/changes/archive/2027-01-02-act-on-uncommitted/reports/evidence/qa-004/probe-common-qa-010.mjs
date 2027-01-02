// Run with QA_WORKTREE=<top of the worktree> and B=webkit or B=edge. Shared repositories and dialogs.
import { app, repo, write, git, status, root } from "./probe-harness-qa-010.mjs";
import { rmSync, mkdirSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
export { repo, write, git, status };
export async function start({ stubUpdate = "offer" } = {}) {
  const B = process.env.B; const a = await app(B); const page = a.page;
  const errors = []; page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 160)));
  const sleep = (ms) => page.waitForTimeout(ms);
  const dlg = page.locator("dialog[open]");
  const updates = { state: { installed: true, current: "0.1.0", automatic: true, lastChecked: null, checking: false, offer: { version: "0.1.1", notesUrl: "https://example.test/notes" }, phase: "idle", percent: 0, message: null, checkKind: null, checkMessage: null }, calls: [], delay: 0 };
  await page.route(/\/api\/updates(\/[a-z]+)?$/, async (r) => { const q = r.request(), path = new URL(q.url()).pathname.replace("/api/updates", ""); updates.calls.push(q.method() + " " + path);
    if (q.method() !== "GET") { await new Promise((d) => setTimeout(d, updates.delay)); return r.fulfill({ status: 200, json: updates.state }); } return r.fulfill({ json: updates.state }); });
  const p = repo("ui1");
  const bare = (name) => { const d = p + "-" + name; mkdirSync(d); git(d, "init", "-q", "--bare", "-b", "main"); return d; };
  git(p, "remote", "add", "origin", bare("origin.git")); git(p, "push", "-q", "-u", "origin", "main");
  git(p, "branch", "feat/one"); git(p, "branch", "feat/two");
  git(p, "checkout", "-q", "-b", "side"); write(p, "side.txt"); git(p, "add", "-A"); git(p, "commit", "-qm", "Side"); git(p, "checkout", "-q", "main");
  git(p, "worktree", "add", "-q", p + "-wt", "-b", "fix/three"); for (let i = 0; i < 30; i++) write(p + "-wt", `lost-file-number-${i}.txt`);
  git(p, "worktree", "add", "-q", p + "-done", "-b", "done"); write(p + "-done", "d.txt"); git(p + "-done", "add", "-A"); git(p + "-done", "commit", "-qm", "Done"); git(p, "merge", "-q", "--no-ff", "-m", "Merge done", "done");
  const dirty = () => { write(p, "a.txt", "two\n"); for (let i = 0; i < 40; i++) write(p, `untracked-file-number-${i}.tmp`); };
  git(p, "tag", "v1"); write(p, "a.txt", "stashed\n"); git(p, "stash", "-q"); git(p, "branch", "unmerged", git(p, "commit-tree", "HEAD^{tree}", "-p", "HEAD", "-m", "Only here").trim()); git(p, "push", "-q", "origin", "side:gone-soon");
  dirty();
  // a second repository: its branch tracks another name (the question with three buttons), and one without an upstream with two remotes
  const q = repo("other"); git(q, "remote", "add", "origin", (() => { const d = q + "-o.git"; mkdirSync(d); git(d, "init", "-q", "--bare", "-b", "main"); return d; })()); git(q, "push", "-q", "origin", "main:elsewhere"); git(q, "fetch", "-q"); git(q, "branch", "-u", "origin/elsewhere"); write(q, "n.txt"); git(q, "add", "-A"); git(q, "commit", "-qm", "New");
  const s = repo("second"); for (const n of ["origin", "backup"]) { const d = s + "-" + n + ".git"; mkdirSync(d); git(d, "init", "-q", "--bare", "-b", "main"); git(s, "remote", "add", n, d); }
  git(p, "push", "-q", "origin", "main"); await page.reload(); await sleep(500);
  await a.open(q); await a.open(s); await a.open(p); await sleep(2000);
  const tab = async (name) => { const ids = { ui1: 2, other: 0, second: 1 }; await page.getByTestId("tab").nth(ids[name]).getByRole("tab").click(); await sleep(900); };
  await tab("ui1");
  const command = async (t) => { await page.keyboard.press("Control+p"); await sleep(300); await page.getByRole("combobox").fill(t); await sleep(400); await page.keyboard.press("Enter"); await sleep(1000); };
  const wip = page.getByTestId("graph").locator("app-graph-row.wip");
  const menu = async (name) => { await wip.click({ button: "right" }); await sleep(500); await page.getByRole("menuitem", { name, exact: !name.includes("untracked") }).click(); await sleep(700); };
  const rowMenu = async (row, item) => { await row.click({ button: "right" }); await sleep(900); await page.getByRole("menuitem", { name: item }).first().click(); await sleep(1200); };
  let count = 0;
  const opens = {
    ignore: async () => { await tab("ui1"); await menu("Ignore the untracked"); }, discard: async () => { await tab("ui1"); await menu("Discard all"); },
    closetab: async () => { await tab("ui1"); await page.keyboard.press("Control+w"); await sleep(800); },
    three: async () => { await tab("other"); await command("Push"); await sleep(1500); },
    remote: async () => { await tab("second"); await command("Push"); await sleep(1500); },
    stash: async () => { await tab("ui1"); await command("Stash changes with a message"); }, branch: async () => { await tab("ui1"); await command("Create branch"); },
    tag: async () => { await tab("ui1"); await command("Create tag at the checked-out"); },
    drafts: async () => { await tab("ui1"); await wip.click(); await sleep(700); await page.getByTestId("draft-settings-open").click(); await sleep(2500); },
    worktree: async () => { await tab("ui1"); await command("New worktree"); await page.getByTestId("create-name").fill("topic"); await sleep(2000); },
    removal: async () => { await tab("ui1"); await rowMenu(page.getByText("fix/three", { exact: true }).first(), "Remove worktree"); await sleep(1500); },
    cleanup: async () => { await tab("ui1"); await command("Clean up worktrees"); await sleep(2500); },
    explain: async () => { await tab("ui1"); await rowMenu(page.getByText("side", { exact: true }).first(), "What is the difference?"); },
    panel: async () => { await tab("ui1"); await page.keyboard.press("Control+p"); await sleep(700); }, themes: async () => { await tab("ui1"); await command("theme"); },
    rename: async () => { await tab("ui1"); await rowMenu(page.getByText("unmerged", { exact: true }).first(), "Rename"); },
    delbranch: async () => { await tab("ui1"); await rowMenu(page.getByText("unmerged", { exact: true }).first(), "Delete"); },
    delremote: async () => { await tab("ui1"); await rowMenu(page.getByText("gone-soon", { exact: true }).first(), "Delete on the remote"); },
    deltag: async () => { await tab("ui1"); await rowMenu(page.getByText("v1", { exact: true }).first(), "Delete"); },
    dropstash: async () => { await tab("ui1"); await rowMenu(page.getByText(/WIP on main/).first(), "Drop"); },
    elsewhere: async () => { await tab("ui1"); await command("Check out fix/three"); },
    removalres: async () => { await tab("ui1"); const n = "rm" + ++count; git(p, "worktree", "add", "-q", p + "-" + n, "-b", n); await sleep(2500); const busy = spawn(process.execPath, ["-e", "setTimeout(() => {}, 12000)"], { cwd: p + "-" + n, stdio: "ignore", windowsHide: true }); await command("Remove worktree " + p.split(/[\\/]/).pop() + "-" + n); await sleep(1500); await page.getByTestId("removal-confirm").click(); await sleep(5000); busy.kill(); },
    cleanupres: async () => { await tab("ui1"); const n = "cl" + ++count; git(p, "worktree", "add", "-q", p + "-" + n, "-b", n); write(p + "-" + n, n + ".txt"); git(p + "-" + n, "add", "-A"); git(p + "-" + n, "commit", "-qm", n); git(p, "stash", "push", "-q", "-u"); git(p, "merge", "-q", "--no-ff", "-m", n, n); git(p, "push", "-q", "origin", "main"); git(p, "stash", "pop", "-q"); await sleep(2500); await command("Clean up worktrees"); await sleep(2500); await page.getByTestId("cleanup-confirm").click(); await sleep(7000); },
    createres: async () => { await tab("ui1"); writeFileSync(p + "/.git/hooks/post-checkout", "#!/bin/sh\nexit 1\n"); await command("New worktree"); await page.getByTestId("create-name").fill("made" + ++count); await sleep(2000); await page.getByTestId("create-confirm").click(); await sleep(4000); rmSync(p + "/.git/hooks/post-checkout"); },
    shortcuts: async () => { await tab("ui1"); await command("Keyboard shortcuts"); },
    update: async () => { await tab("ui1"); await page.getByTestId("update-notice").click(); await sleep(800); },
  };
  const close = async () => { for (let i = 0; i < 4 && (await dlg.count()); i++) { await page.keyboard.press("Escape"); await sleep(350); } };
  const open = async (name) => { await close(); await opens[name](); return (await dlg.count()) > 0; };
  /** What a user sees of the buttons: place, size, the Enter hint, the rings of everything, the dialog's place. */
  const snap = () => page.evaluate(() => { const d = document.querySelector("dialog[open]"); if (!d) return ["CLOSED"]; const box = (e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((n) => Math.round(n)).join(","); };
    const label = (e) => (e.dataset.testid ?? e.getAttribute("aria-label") ?? e.textContent.trim().slice(0, 20)) || e.tagName;
    const out = ["dialog " + box(d)];
    for (const b of d.querySelectorAll("button")) if (b.offsetParent) out.push(`button ${label(b)} @${box(b)}${b.disabled ? " disabled" : ""}${[...b.querySelectorAll("app-dialog-keys:not([hidden]) app-keys")].some((k) => k.getAttribute("aria-label").includes("Enter")) ? " ENTER" : ""}`);
    for (const e of d.querySelectorAll("*")) { const s = getComputedStyle(e); if (s.outlineStyle !== "none") out.push(`ring ${label(e)} ${s.outlineWidth} ${s.outlineOffset}`); }
    return out; });
  const delta = (x, y) => { const gone = x.filter((l) => !y.includes(l)), came = y.filter((l) => !x.includes(l)); return gone.length + came.length ? `-[${gone.join("; ")}] +[${came.join("; ")}]` : ""; };
  const who = () => page.evaluate(() => { const e = document.activeElement; return (e.dataset.testid ?? e.tagName + ":" + (e.getAttribute("aria-label") ?? e.textContent ?? "").trim().slice(0, 18)) + (e.matches(":focus-visible") ? " (ring)" : ""); });
  const end = async () => { console.log("errors", [...new Set(errors)].slice(0, 5)); await a.stop(); rmSync(root, { recursive: true, force: true }); };
  return { B, a, page, write, git, p, q, s, dirty, sleep, dlg, snap, delta, who, command, menu, tab, opens, open, close, updates, end, errors };
}
