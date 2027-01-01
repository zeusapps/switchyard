// Run with QA_WORKTREE=<top of the worktree>, B=webkit or B=edge, and T=dark for the dark theme.
import { app, repo, write, git, status, root } from "./harness-engines.mjs";
import { rmSync } from "node:fs";
export { repo, write, git, status };
export async function start() {
  const B = process.env.B; const a = await app(B); const page = a.page;
  if (process.env.T) { const c = a.context.request, now = await (await c.get("/api/preferences")).json(); await c.put("/api/preferences", { data: { ...now, theme: process.env.T } }); await page.reload(); }
  const errors = []; page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  const sleep = (ms) => page.waitForTimeout(ms);
  const dlg = page.locator("dialog[open]");
  const blankPage = await a.context.newPage(); await blankPage.goto("about:blank"); await page.bringToFront();
  const diff = async (x, y) => x.equals(y) ? null : blankPage.evaluate(async ([x, y]) => {
    const load = async (s) => { const i = new Image(); i.src = "data:image/png;base64," + s; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height); };
    const p = await load(x), q = await load(y); if (p.width !== q.width || p.height !== q.height) return "size " + p.width + "x" + p.height + " " + q.width + "x" + q.height;
    let n = 0, x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0;
    for (let i = 0; i < p.data.length; i += 4) if (Math.abs(p.data[i] - q.data[i]) + Math.abs(p.data[i + 1] - q.data[i + 1]) + Math.abs(p.data[i + 2] - q.data[i + 2]) > 6) { n++; const X = (i / 4) % p.width, Y = Math.floor(i / 4 / p.width); x0 = Math.min(x0, X); y0 = Math.min(y0, Y); x1 = Math.max(x1, X); y1 = Math.max(y1, Y); }
    return n ? `${n}px @${x0},${y0}-${x1},${y1}` : null;
  }, [x.toString("base64"), y.toString("base64")]);
  const shot = async (sel = "dialog[open]") => { const b = await page.locator(sel).first().boundingBox(); return page.screenshot({ clip: { x: b.x - 4, y: b.y - 4, width: b.width + 8, height: b.height + 8 }, animations: "disabled" }); };
  const who = () => page.evaluate(() => { const e = document.activeElement; return (e.getAttribute("data-testid") ?? e.tagName + ":" + (e.getAttribute("aria-label") ?? e.textContent ?? "").trim().slice(0, 18)) + (e.matches(":focus-visible") ? " (ring)" : ""); });
  /** Every button's hint and width, and the controls that carry data-held. */
  const state = () => page.evaluate(() => { const d = document.querySelector("dialog[open]"); if (!d) return "closed"; return [...d.querySelectorAll("button")].map((b) => { const h = [...b.querySelectorAll("app-dialog-keys:not([hidden]) app-keys")].map((k) => k.getAttribute("aria-label")).filter((k) => k.includes("Enter")); return h.length ? b.textContent.trim().slice(0, 14) + ":Enter" : null; }).filter(Boolean).join(" ") + (d.querySelector("[data-held]") ? " +held" : ""); });
  const command = async (t) => { await page.keyboard.press("ControlOrMeta+p"); await sleep(300); await page.keyboard.type(t); await sleep(300); await page.keyboard.press("Enter"); await sleep(900); };
  const p = repo("ui1"); const dirty = () => { write(p, "a.txt", "two\n"); write(p, "x.tmp"); write(p, "y.tmp"); };
  git(p, "branch", "feat/one"); git(p, "branch", "feat/two"); git(p, "worktree", "add", "-q", p + "-wt", "-b", "fix/three");
  git(p, "worktree", "add", "-q", p + "-done", "-b", "done"); write(p + "-done", "d.txt"); git(p + "-done", "add", "-A"); git(p + "-done", "commit", "-qm", "Done"); git(p, "merge", "-q", "--no-ff", "-m", "Merge done", "done");
  dirty(); await a.open(p); await sleep(1800);
  const wip = page.getByTestId("graph").locator("app-graph-row.wip");
  const menu = async (name) => { await wip.click({ button: "right" }); await sleep(500); await page.getByRole("menuitem", { name, exact: !name.includes("untracked") }).click(); await sleep(700); };
  const dialogs = {
    ignore: () => menu("Ignore the untracked"), discard: () => menu("Discard all"),
    closetab: async () => { await page.keyboard.press("Control+w"); await sleep(700); },
    stash: () => command("Stash changes with a message"), branch: () => command("Create branch"),
    worktree: () => command("New worktree"), cleanup: () => command("Clean up worktrees"), shortcuts: () => command("Keyboard shortcuts"),
    drafts: async () => { await wip.click(); await sleep(700); await page.getByTestId("draft-settings-open").click(); await sleep(900); },
    update: async () => { await page.route(/\/api\/updates(\/[a-z]+)?$/, (r) => r.fulfill({ json: { installed: true, current: "0.1.0", automatic: true, lastChecked: null, checking: false, offer: { version: "0.1.1", notesUrl: "https://example.test/notes" }, phase: "idle", percent: 0, message: null, checkKind: null, checkMessage: null } })); await page.reload(); await sleep(2500); await page.getByTestId("update-notice").click(); await sleep(800); },
    panel: async () => { await page.keyboard.press("Control+p"); await sleep(600); }, themes: async () => { await command("theme"); },
  };
  const close = async () => { for (let i = 0; i < 3 && (await dlg.count()); i++) { await page.keyboard.press("Escape"); await sleep(350); } };
  const end = async () => { console.log("errors", errors.slice(0, 5)); await a.stop(); rmSync(root, { recursive: true, force: true }); };
  return { B, a, page, p, dirty, sleep, dlg, diff, shot, who, state, command, dialogs, close, end };
}
