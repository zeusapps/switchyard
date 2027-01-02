import { app, repo, write, git, status, root } from "./harness.mjs";
import { join } from "node:path";
import { rmSync } from "node:fs";
const OUT = process.env.SHOTS;
const a = await app(); const page = a.page;
await a.context.grantPermissions(["clipboard-read", "clipboard-write"]);
const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
const sleep = (ms) => page.waitForTimeout(ms);
const graph = page.getByTestId("graph"), wip = graph.locator("app-graph-row.wip"), dlg = page.locator("dialog[open]"), q = page.getByTestId("confirmation");
const cancel = page.getByTestId("confirmation-cancel"), confirm = page.getByTestId("confirmation-confirm");
const p = repo("ui1"); write(p, "a.txt", "two\n"); write(p, "x.tmp"); write(p, "y.tmp");
await a.open(p); await sleep(1500);
const focus = () => page.evaluate(() => { const e = document.activeElement; return e?.getAttribute("data-testid") ?? e?.tagName; });
const hints = () => dlg.locator("button").evaluateAll((bs) => bs.map((b) => `${b.textContent.trim()}=[${[...b.querySelectorAll("app-dialog-keys:not([hidden]) app-keys")].map((k) => k.getAttribute("aria-label")).join(",")}]`).join(" "));
const open = async (name) => { await wip.click({ button: "right" }); await sleep(500); await page.getByRole("menuitem", { name, exact: !name.includes("untracked") }).click(); await sleep(600); };
const press = async (x, y) => { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.up(); await sleep(60); };
const mid = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const drag = async (from, to) => { await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move(...to, { steps: 5 }); await page.mouse.up(); await sleep(150); };
for (const kind of ["Discard all", "Ignore the untracked"]) {
  await open(kind); const start = await focus(); console.log("##", kind, "opens on", start, await hints());
  for (const other of [false, true]) {
    if (other) await page.keyboard.press("Tab");
    const f = await focus();
    const targets = { title: dlg.getByRole("heading"), text: dlg.locator(".body p").first(), list: page.getByTestId("confirmation-items"), item: page.getByTestId("confirmation-items").locator("li").first() };
    for (const [n, l] of Object.entries(targets)) { const b = await l.boundingBox(); await press(b.x + 3, b.y + 3); const ok = (await focus()) === f; if (!ok) console.log("  FOCUS LOST after", n, f, await focus()); }
    const d = await dlg.boundingBox(); await press(d.x + 4, d.y + 4); await press(d.x + d.width - 4, d.y + d.height - 4);
    console.log("  after clicks: focus", await focus(), "was", f, await hints(), "ring", await dlg.evaluate((e) => getComputedStyle(e).outlineStyle), "open", await dlg.count());
  }
  const inside = await mid(dlg.locator(".body p").first()), outsidePt = [20, 500];
  await page.mouse.move(...inside); await page.mouse.down(); await sleep(50); console.log("  while pressed: focus", await focus(), "outline", await dlg.evaluate((e) => getComputedStyle(e).outlineStyle)); await page.mouse.up(); await sleep(100);
  await drag(inside, outsidePt); console.log("  press inside release outside: open", await dlg.count(), await focus());
  if (!(await dlg.count())) await open(kind);
  await drag(outsidePt, await mid(dlg.locator(".body p").first())); console.log("  press outside release inside: open", await dlg.count(), await focus());
  if (!(await dlg.count())) await open(kind);
  await press(...outsidePt); await sleep(200); console.log("  backdrop click: open", await dlg.count(), "focus after", await focus());
  // selection and copy
  await open(kind);
  const para = await dlg.locator(".body p").first().boundingBox();
  await drag([para.x + 1, para.y + 6], [para.x + para.width - 2, para.y + 6]);
  await page.keyboard.press("ControlOrMeta+c"); await sleep(200);
  console.log("  selected:", JSON.stringify((await page.evaluate(() => document.getSelection().toString())).slice(0, 40)), "clip:", JSON.stringify((await page.evaluate(() => navigator.clipboard.readText())).slice(0, 40)), "focus", await focus(), await hints());
  await page.keyboard.press("Escape"); await sleep(400); console.log("  Escape: open", await dlg.count(), status(p).length);
}
// edge presses
async function edges(label) {
  await page.evaluate(() => { window.__hits = []; window.__rec = (e) => { const b = e.target.closest?.("dialog button"); window.__hits.push(b ? b.textContent.trim() : e.target.tagName); e.stopPropagation(); e.preventDefault(); }; window.addEventListener("click", window.__rec, true); });
  let total = 0; const bad = [];
  const buttons = dlg.locator("footer button, .prompt button[type=submit], .prompt button[type=button]");
  const n = await buttons.count();
  for (let t = 0; t < n; t++) for (let from = 0; from < n; from++) {
    if (t === from) continue;
    await buttons.nth(from).focus(); await sleep(30);
    const name = (await buttons.nth(t).textContent()).trim();
    const pts = async () => { const b = await buttons.nth(t).boundingBox(); const out = [];
      for (const f of [0.15, 0.3, 0.5, 0.7, 0.85]) { for (const dx of [0.6, 1.5, 3, 5, 7]) { out.push([b.x + dx, b.y + b.height * f]); out.push([b.x + b.width - dx, b.y + b.height * f]); } }
      for (let k = 1; k < 10; k++) { out.push([b.x + (b.width * k) / 10, b.y + 1]); out.push([b.x + (b.width * k) / 10, b.y + b.height - 1]); } return out; };
    for (const [x, y] of await pts()) {
      await buttons.nth(from).focus();
      // only points that the button covers (its corners are round)
      const on = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest("button")?.textContent.trim(), [x, y]);
      if (on !== name) continue;
      await page.evaluate(() => (window.__hits = [])); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.up();
      const hits = await page.evaluate(() => window.__hits); total++;
      if (hits.length !== 1 || hits[0] !== name) bad.push([name, Math.round(x), Math.round(y), hits.join()]);
    }
  }
  await page.evaluate(() => window.removeEventListener("click", window.__rec, true));
  console.log("edges", label, "presses", total, "bad", bad.length, JSON.stringify(bad.slice(0, 6)));
}
const prefs = async (over) => { const now = await (await a.context.request.get("/api/preferences")).json(); await a.context.request.put("/api/preferences", { data: { ...now, ...over } }); await page.reload(); await sleep(2000); };
for (const hintsOn of [true, false]) {
  if (!hintsOn) await prefs({ keyHints: false });
  for (const [w, h] of [[1440, 900], [520, 700], [380, 700]]) {
    await page.setViewportSize({ width: 1440, height: 900 }); await sleep(200);
    for (const kind of ["Discard all", "Ignore the untracked"]) {
      await page.setViewportSize({ width: 1440, height: 900 }); await open(kind); await page.setViewportSize({ width: w, height: h }); await sleep(300);
      const boxes = await dlg.locator("footer button").evaluateAll((bs) => bs.map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width)]; }));
      console.log(`hints=${hintsOn} ${w}`, kind, await hints(), JSON.stringify(boxes));
      await edges(`hints=${hintsOn} ${w} ${kind}`);
      if (hintsOn && w !== 520) for (const theme of ["light", "dark"]) { await page.emulateMedia({ colorScheme: theme }); await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme); await cancel.focus(); await sleep(300); await page.screenshot({ path: `${OUT}/qa-004-${kind.startsWith("Dis") ? "discard" : "ignore"}-${w}-${theme}.png` }); }
      if (!hintsOn) { await cancel.click(); await sleep(300); console.log("  click Cancel closes:", await dlg.count()); }
      else { await page.keyboard.press("Escape"); await sleep(300); }
    }
  }
}
console.log("status", status(p));
console.log("errors", errors);
await a.stop(); rmSync(root, { recursive: true, force: true });
