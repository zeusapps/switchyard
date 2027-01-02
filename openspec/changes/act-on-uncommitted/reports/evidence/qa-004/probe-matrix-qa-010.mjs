// Run with QA_WORKTREE=<top of the worktree> and B=webkit or B=edge. D=<dialog names>: every mouse action on every part of a dialog.
// For each dialog: each target, each action of the mouse that should change nothing, at the first focus and after Tab.
import { start } from "./probe-common-qa-010.mjs";
const { B, page, sleep, dlg, snap, delta, who, open, close, end } = await start();
for (const name of process.env.D.split(",")) {
  const t0 = Date.now();
  let ok = false; try { ok = await open(name); } catch (e) { console.log(B, name, "OPEN FAILED", e.message.split("\n")[0]); }
  if (!ok) { console.log(B, name, "DID NOT OPEN"); continue; }
  const targets = await page.evaluate(() => { const d = document.querySelector("dialog[open]"), b = d.getBoundingClientRect(); const out = []; const vis = (r) => r.width > 2 && r.height > 2 && r.y >= b.y && r.y + r.height <= b.bottom + 1;
    const add = (kind, e, label) => { let r = e.getBoundingClientRect(); const x = r.x + Math.min(r.width / 2, 60), y = r.y + r.height / 2; const hit = document.elementFromPoint(x, y); if (vis(r) && (hit === e || e.contains(hit) || (e.matches(":disabled") ))) out.push({ kind, label, x, y }); };
    for (const btn of d.querySelectorAll("button")) add(btn.disabled ? "disabled" : "button", btn, (btn.dataset.testid ?? btn.textContent.trim()).slice(0, 24));
    for (const [kind, sel] of [["heading", "h2"], ["text", "p"], ["listitem", "li"], ["h3", "h3"], ["mascot", "sy-mascot"], ["scroller", "[tabindex='0']"], ["progress", "progress"], ["picture", "app-history-picture"], ["link", "a"], ["footer", "footer"]]) { const e = [...d.querySelectorAll(sel)].find((e) => vis(e.getBoundingClientRect())); if (e) add(kind, e, kind); }
    out.push({ kind: "empty", label: "corner", x: b.x + 4, y: b.bottom - 4 }); out.push({ kind: "backdrop", label: "backdrop", x: Math.max(3, b.x - 40), y: b.y + 30 });
    return out; });
  const seenKinds = {}; const chosen = targets.filter((t) => (seenKinds[t.kind] = (seenKinds[t.kind] ?? 0) + 1) <= (t.kind === "button" ? 6 : 3));
  const corner = targets.find((t) => t.kind === "empty");
  const found = []; let n = 0;
  for (const state of ["first", "tab"]) {
    if (!(await open(name))) break;
    if (state === "tab") { await page.keyboard.press("Tab"); await sleep(150); }
    const opened = await who();
    for (const t of chosen) {
      const acting = t.kind === "button" || t.kind === "link";
      const actions = ["hold", "right", ...(acting || t.kind === "backdrop" ? [] : ["click", "double", "drag"])];
      for (const action of actions) {
        const before = await snap(); if (before[0] === "CLOSED") break; const focus = await who(); const steps = []; { const b = await dlg.boundingBox(); corner.x = b.x + 20; corner.y = b.y + b.height - 12; }
        const look = async (step) => { await sleep(step.startsWith("up") ? 350 : 90); const now = await snap(); const d = delta(before, now); if (d) steps.push(step + ": " + d); };
        await page.mouse.move(t.x, t.y); await sleep(60);
        if (action === "hold") { await page.mouse.down(); await look("down"); const to = t.kind === "empty" ? { x: t.x + 40, y: t.y } : corner; await page.mouse.move(to.x, to.y, { steps: 3 }); await look("moved"); await page.mouse.up(); await look("up"); }
        if (action === "right") { await page.mouse.down({ button: "right" }); await look("down"); await page.mouse.up({ button: "right" }); await look("up"); }
        if (action === "click") { await page.mouse.down(); await page.mouse.up(); await look("up"); }
        if (action === "double") { await page.mouse.click(t.x, t.y, { clickCount: 2 }); await look("up"); }
        if (action === "drag") { await page.mouse.down(); await page.mouse.move(t.x + 90, t.y - 14, { steps: 5 }); await look("down"); await page.mouse.up(); await look("up"); }
        n++;
        if (steps.length) { found.push(`${state} ${action} on ${t.kind}:${t.label} (focus ${focus} -> ${await who()}) | ${steps.join(" || ").slice(0, 420)}`); await open(name); if (state === "tab") { await page.keyboard.press("Tab"); await sleep(150); } }
        else { await page.evaluate(() => document.getSelection().removeAllRanges()); await page.mouse.click(corner.x, corner.y); await sleep(120); }
      }
    }
    console.log(B, name, state, "focus at open", opened);
  }
  console.log(B, "##", name, "targets", chosen.map((t) => t.kind + (t.kind === "button" || t.kind === "disabled" ? ":" + t.label : "")).join(" "), "| actions", n, "changes", found.length, `| ${Math.round((Date.now() - t0) / 1000)}s`);
  for (const f of found.slice(0, 8)) console.log("    ", f);
}
await end();
