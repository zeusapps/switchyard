import { app, repo, write, status, root } from "./harness.mjs";
import { join } from "node:path";
import { existsSync, rmSync, readFileSync } from "node:fs";
const a = await app(); const page = a.page;
const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
const sleep = (ms) => page.waitForTimeout(ms);
const graph = page.getByTestId("graph"), wip = graph.locator("app-graph-row.wip"), commits = graph.locator("app-graph-row:not(.wip)"), q = page.getByTestId("confirmation");
const p = repo("ui1"); write(p, "x.tmp"); write(p, "y.tmp"); write(p, "a.txt", "two\n");
await a.open(p); await sleep(1500);
let delay = 0; await page.route(/\/changes\?/, async (r) => { if (delay) await new Promise((d) => setTimeout(d, delay)); await r.continue(); });
const gi = join(p, ".gitignore");
const focus = () => page.evaluate(() => `${document.activeElement?.getAttribute("data-testid") ?? document.activeElement?.tagName}`);
const hints = () => q.locator("button").evaluateAll((bs) => bs.map((b) => `${b.textContent.trim()}=[${[...b.querySelectorAll("app-dialog-keys:not([hidden]) app-keys:not(.off)")].map((k) => k.getAttribute("aria-label")).join(",")}]`).join(" "));
const text = async () => (await q.allTextContents()).join("").replace(/\s+/g, " ").slice(0, 200);
async function toMenu(state, name) {
  if (state === "wip") { await wip.click(); await sleep(500); }
  else { await commits.first().click(); await sleep(500); }
  if (state === "wip") await page.keyboard.press("Shift+F10"); else await wip.click({ button: "right" });
  await sleep(600);
  for (let i = 0; i < 8; i++) { if ((await page.evaluate(() => document.activeElement.textContent)).trim().startsWith(name)) break; await page.keyboard.press("ArrowDown"); await sleep(40); }
}
const done = () => (existsSync(gi) ? "IGNORED" : "no-write");
for (const [state, d] of [["wip", 0], ["commit", 0], ["commit", 1500]]) {
  const label = `${state} delay ${d}`;
  // held Enter
  await toMenu(state, "Ignore the untracked"); delay = d; await page.keyboard.down("Enter"); await sleep(100);
  for (let i = 0; i < 5; i++) { await page.keyboard.down("Enter"); await sleep(60); }
  await sleep(d + 700); for (let i = 0; i < 5; i++) { await page.keyboard.down("Enter"); await sleep(60); } await page.keyboard.up("Enter"); await sleep(700); delay = 0;
  console.log(label, "held Enter: question", await q.count(), "focus", await focus(), done(), hints && (await hints()));
  await page.keyboard.press("Escape"); await sleep(500); console.log(label, "Escape: question", await q.count(), done(), "focus", await focus());
  // Tab and hints
  await toMenu(state, "Ignore the untracked"); delay = d; await page.keyboard.press("Enter"); await sleep(d + 800); delay = 0;
  console.log(label, "open:", await focus(), await hints());
  await page.keyboard.press("Tab"); await sleep(100); console.log("  Tab:", await focus(), await hints());
  await page.keyboard.press("Shift+Tab"); await sleep(100); console.log("  Shift+Tab:", await focus(), await hints());
  await page.keyboard.press("Tab"); await page.keyboard.press("Enter"); await sleep(600); console.log("  Enter on Cancel: question", await q.count(), done());
  // held Space
  await toMenu(state, "Ignore the untracked"); delay = d; await page.keyboard.down("Space"); await sleep(d ? d + 700 : 500);
  for (let i = 0; i < 5; i++) { await page.keyboard.down("Space"); await sleep(60); } await page.keyboard.up("Space"); await sleep(900); delay = 0;
  console.log(label, "held Space: question", await q.count(), done());
  if (await q.count()) await page.keyboard.press("Escape"); await sleep(300); if (existsSync(gi)) { rmSync(gi); await sleep(1500); }
  // new Enter confirms
  await toMenu(state, "Ignore the untracked"); delay = d; await page.keyboard.press("Enter"); await sleep(d + 800); delay = 0;
  console.log(label, "text:", await text());
  await page.keyboard.press("Enter"); await sleep(1200); console.log(label, "new Enter: question", await q.count(), done(), existsSync(gi) ? JSON.stringify(readFileSync(gi, "utf8")) : "");
  rmSync(gi, { force: true }); await sleep(1500);
  // Discard all keeps Enter on Cancel
  await toMenu(state, "Discard all"); delay = d; await page.keyboard.press("Enter"); await sleep(d + 800); delay = 0;
  console.log(label, "Discard all:", await focus(), await hints());
  await page.keyboard.press("Enter"); await sleep(600); console.log("  Enter: question", await q.count(), JSON.stringify(status(p)));
}
rmSync(join(p, "y.tmp")); await sleep(1500);
await toMenu("wip", "Ignore the untracked"); await page.keyboard.press("Enter"); await sleep(800); console.log("one file:", await text());
await page.keyboard.press("Escape");
console.log("errors", errors);
await a.stop(); rmSync(root, { recursive: true, force: true });
