import { app, repo, write, git, status, root } from "./harness-engines.mjs";
import { join } from "node:path";
import { rmSync } from "node:fs";
const OUT = process.env.SHOTS;
const B = process.env.B; const a = await app(B); const page = a.page;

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
const shot = "press.png";
for (const kind of ["Discard all", "Ignore the untracked"]) for (const ms of [0, 100]) {
  const missed = [];
  for (let dx = 1.5; dx <= 30; dx += 2) {
    await open(kind); const b = await cancel.boundingBox();
    await page.mouse.move(b.x + dx, b.y + b.height / 2); await page.mouse.down(); await sleep(ms); await page.mouse.up(); await sleep(400);
    if (await dlg.count()) { missed.push(dx); await page.keyboard.press("Escape"); await sleep(300); }
  }
  console.log(B, kind, "press held", ms, "ms: Cancel did nothing at dx", JSON.stringify(missed));
}
await open("Discard all"); await confirm.focus(); await sleep(100); const b = await cancel.boundingBox(); await page.mouse.move(b.x + 6, b.y + b.height / 2); await page.mouse.down(); await sleep(200);
if (B === "webkit") await page.screenshot({ path: shot, clip: { x: b.x - 220, y: b.y - 230, width: 420, height: 270 } });
await page.mouse.up(); await sleep(300); console.log("status", JSON.stringify(status(p)));
await a.stop(); rmSync(root, { recursive: true, force: true });
