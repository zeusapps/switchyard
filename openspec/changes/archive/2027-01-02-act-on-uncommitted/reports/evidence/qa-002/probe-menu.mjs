import { app, repo, write, status, git, root } from "./harness.mjs";
import { join } from "node:path";
import { writeFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
const a = await app(); const page = a.page;
const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
const sleep = (ms) => page.waitForTimeout(ms);
const graph = page.getByTestId("graph"), wip = graph.locator("app-graph-row.wip"), commits = graph.locator("app-graph-row:not(.wip)"), menu = page.getByRole("menu");
const item = (n) => page.getByRole("menuitem", { name: n, exact: !n.includes("the untracked") });
const focus = () => page.evaluate(() => { const e = document.activeElement; return e ? `${e.tagName.toLowerCase()}[${e.getAttribute("data-testid") ?? e.getAttribute("type") ?? ""}] ${(e.textContent ?? "").slice(0, 25)}` : "none"; });
const notice = async () => JSON.stringify((await page.getByTestId("repo-notice").allTextContents()).map((t) => t.replace(/'[A-Za-z]:.*?'/, "'<path>'").slice(0, 80)));
const p = repo("ui1"); write(p, "a.txt", "two\n"); git(p, "commit", "-qam", "Second"); write(p, "a.txt", "three\n"); write(p, "fresh.txt");
await a.open(p); await sleep(1500); await commits.first().click(); await sleep(600);
let delay = 0, writeDelay = 0;
await page.route(/\/changes\?/, async (r) => { if (delay) await new Promise((d) => setTimeout(d, delay)); await r.continue(); });
await page.route(/\/(stage|ignore)$/, async (r) => { if (writeDelay) await new Promise((d) => setTimeout(d, writeDelay)); await r.continue(); });
async function late(label, act) {
  await commits.first().click(); await sleep(500);
  delay = 1500; await wip.click({ button: "right" }); await sleep(200); await act(); await sleep(2200); delay = 0;
  console.log(label, "-> menu:", await menu.count(), "focus", await focus());
  if (await menu.count()) { await page.keyboard.press("Escape"); await sleep(200); }
}
await late("A0 nothing pressed", async () => {});
await late("A1 click another commit", () => commits.nth(1).click());
await late("A2 type in search", async () => { await page.keyboard.press("ControlOrMeta+F"); await sleep(100); await page.keyboard.type("Sec"); });
await page.keyboard.press("Escape"); await sleep(200);
await late("A2b click search and type", async () => { await page.getByPlaceholder("Filter").click(); await page.keyboard.type("x"); });
await page.getByPlaceholder("Filter").fill(""); 
await late("A3 press Escape", () => page.keyboard.press("Escape"));
await late("A4 command panel", () => page.keyboard.press("ControlOrMeta+P"));
await page.keyboard.press("Escape"); await sleep(200);
await late("A5 second right click", () => wip.click({ button: "right" }));
// chosen entries with a delayed second read
async function chosen(entry, press) {
  await commits.first().click(); await sleep(600);
  await wip.click({ button: "right" }); await item(entry).waitFor();
  delay = 1500; await item(entry).click(); await sleep(200); if (press) await press(); await sleep(2800); delay = 0;
  const q = await page.getByTestId("confirmation").count();
  console.log("E", entry, press ? "with press" : "no press", "question", q, JSON.stringify(status(p)));
  if (q) { await page.getByTestId("confirmation-cancel").click(); await sleep(300); }
}
for (const e of ["Discard all", "Ignore the untracked files"]) { await chosen(e); await chosen(e, () => page.keyboard.press("ArrowDown")); await chosen(e, () => commits.nth(1).click()); }
await chosen("Stage all", () => page.keyboard.press("ArrowDown")); git(p, "reset", "-q"); await sleep(1500);
await chosen("Stage all", () => commits.nth(1).click()); git(p, "reset", "-q"); await sleep(1500);
// by keyboard: entry chosen with Enter opens the question
await commits.first().click(); await sleep(500); await wip.click({ button: "right" }); await item("Discard all").waitFor(); await item("Discard all").focus();
delay = 800; await page.keyboard.press("Enter"); await sleep(2200); delay = 0;
console.log("E Enter on Discard all: question", await page.getByTestId("confirmation").count(), await focus()); await page.keyboard.press("Escape"); await sleep(300);
// normal, by mouse and by Shift+F10
await commits.first().click(); await sleep(500); await wip.click({ button: "right" }); await sleep(600); console.log("N mouse menu", await menu.count()); await page.keyboard.press("Escape"); await sleep(200);
await page.keyboard.press("ControlOrMeta+1"); await wip.click(); await sleep(600); await page.keyboard.press("Shift+F10"); await sleep(600); console.log("N Shift+F10 menu", await menu.count(), await focus()); await page.keyboard.press("Escape"); await sleep(300);
console.log("N focus after", await focus());
// QA-001
const lock = join(p, ".git", "index.lock");
const stage = async (wait = 1200) => { await wip.click({ button: "right" }); await item("Stage all").click(); await sleep(wait); };
await commits.first().click(); await sleep(500);
writeFileSync(lock, ""); await stage(); console.log("Q1 refused", await notice()); rmSync(lock); await stage(); console.log("Q1 retried", JSON.stringify(status(p)), await notice());
git(p, "reset", "-q"); await sleep(1500);
writeFileSync(lock, ""); await stage(); rmSync(lock); await wip.click(); await sleep(700);
await page.getByTestId("file-entry").filter({ hasText: "a.txt" }).first().hover(); await page.getByTestId("stage-file").first().click(); await sleep(1200); console.log("Q1 retried from the list", JSON.stringify(status(p)), await notice(), "wm", await page.getByTestId("write-message").count());
git(p, "reset", "-q"); await sleep(1500);
// ignore refused then works
await commits.first().click(); await sleep(500); mkdirSync(join(p, ".gitignore"));
const ig = async () => { await wip.click({ button: "right" }); await item("Ignore the untracked files").click(); await page.getByTestId("confirmation-confirm").click(); await sleep(1200); };
await ig(); console.log("Q1 ignore refused", await notice()); rmSync(join(p, ".gitignore"), { recursive: true }); await ig(); console.log("Q1 ignore retried", await notice(), JSON.stringify(status(p)));
rmSync(join(p, ".gitignore")); await sleep(1500);
// other notice stays
await page.route(/\/changes\?/, (r) => r.fulfill({ status: 500, json: { error: "boom" } }), { times: 2 });
await commits.nth(1).click().catch(() => {}); await sleep(500);
await wip.click({ button: "right" }); await sleep(800); console.log("Q2 other notice", await notice()); await page.keyboard.press("Escape"); await sleep(300);
await commits.first().click(); await sleep(600); await stage(); console.log("Q2 after a write that works", JSON.stringify(status(p)), await notice());
git(p, "reset", "-q"); await sleep(1500);
const dismiss = async () => { const b = page.getByTestId("repo-notice").getByRole("button", { name: "Dismiss" }); if (await b.count()) await b.click(); };
await dismiss();
// ANALYSIS-003: refusal while another tab is in view
const other = repo("ui2"); write(other, "a.txt", "two\n"); await a.open(other); await sleep(1500);
const tabs = page.getByRole("tab");
for (const state of ["commit selected", "lists in view"]) {
  await tabs.filter({ hasText: "ui1" }).click(); await sleep(600);
  if (state === "commit selected") await commits.first().click(); else await wip.click();
  await sleep(600); writeFileSync(lock, ""); writeDelay = 1500; await stage(200);
  await tabs.filter({ hasText: "ui2" }).click(); await sleep(2000); writeDelay = 0;
  console.log("T", state, "in other tab: notice", await notice(), "wm", await page.getByTestId("write-message").count());
  await tabs.filter({ hasText: "ui1" }).click(); await sleep(900);
  console.log("T", state, "back: notice", await notice(), "wm", await page.getByTestId("write-message").count());
  rmSync(lock); await dismiss(); const w = page.getByTestId("write-message-dismiss"); if (await w.count()) await w.click(); await sleep(300);
}
console.log("errors", errors);
await a.stop(); rmSync(root, { recursive: true, force: true });
