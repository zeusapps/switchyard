import { app, repo, write, status, git, root } from "./harness.mjs";
import { join } from "node:path";
import { writeFileSync, existsSync, rmSync, readFileSync, mkdirSync } from "node:fs";
const a = await app(); const page = a.page;
const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
const sleep = (ms) => page.waitForTimeout(ms);
const graph = page.getByTestId("graph"), wip = graph.locator("app-graph-row.wip"), commits = graph.locator("app-graph-row:not(.wip)"), menu = page.getByRole("menu");
const item = (n) => page.getByRole("menuitem", { name: n, exact: !n.includes("the untracked") });
const focus = () => page.evaluate(() => { const e = document.activeElement; return e ? `${e.tagName.toLowerCase()}[${e.getAttribute("data-testid") ?? ""}|${e.className}|${e.getAttribute("aria-activedescendant") ?? ""}] ${(e.textContent ?? "").slice(0, 30)}` : "none"; });
function make(name) { const p = repo(name); write(p, "a.txt", "two\n"); git(p, "commit", "-qam", "Second"); write(p, "a.txt", "three\n"); write(p, "fresh.txt"); return p; }
const p = make("ui1"), other = make("ui2");
const id = await a.open(p); await sleep(1500);
await commits.first().click(); await sleep(500);
let delay = 0;
await page.route(/\/changes\?/, async (r) => { if (delay) await new Promise((d) => setTimeout(d, delay)); await r.continue(); });
async function lateMenu(label, act) {
  delay = 1500; await wip.click({ button: "right" }); await sleep(200); await act(); await sleep(2200); delay = 0;
  console.log(label, "-> menu shown:", await menu.count(), "focus", await focus());
  if (await menu.count()) { await page.keyboard.press("Escape"); await sleep(200); }
}
await lateMenu("A1 click another commit", () => commits.nth(1).click());
await lateMenu("A2 type in search", async () => { await page.keyboard.press("ControlOrMeta+F"); await sleep(100); await page.keyboard.type("Sec"); });
await page.keyboard.press("Escape"); await sleep(200);
await lateMenu("A3 press Escape", () => page.keyboard.press("Escape"));
await lateMenu("A4 command panel", () => page.keyboard.press("ControlOrMeta+K"));
await page.keyboard.press("Escape"); await sleep(200);
// B: files change while the menu is open
await commits.first().click(); await sleep(500);
await wip.click({ button: "right" }); await item("Discard all").waitFor(); write(p, "later.txt"); await sleep(800);
console.log("B menu still open", await menu.count());
await item("Discard all").click(); await sleep(600);
console.log("B question items", JSON.stringify(await page.getByTestId("confirmation-items").getByRole("listitem").allTextContents()), "focus", await focus());
await page.keyboard.press("Escape"); await sleep(500);
console.log("B after Escape", status(p), "question", await page.getByTestId("confirmation").count(), "focus", await focus());
await wip.click({ button: "right" }); await item("Discard all").click(); await sleep(500); await page.keyboard.press("Enter"); await sleep(500);
console.log("B Enter on default", status(p), await page.getByTestId("confirmation").count());
// C: comparison
await commits.first().click(); await commits.nth(1).click({ modifiers: ["ControlOrMeta"] }); await sleep(800);
const sel = () => graph.locator('app-graph-row[aria-selected="true"]').count();
console.log("C selected rows", await sel());
await wip.click({ button: "right" }); await item("Stage all").waitFor();
console.log("C entries disabled", await menu.getByRole("menuitem").evaluateAll((els) => els.map((e) => `${e.textContent.trim()}:${e.disabled || e.getAttribute("aria-disabled")}`)), "selected", await sel());
await item("Discard all").click(); await sleep(500);
console.log("C question", JSON.stringify(await page.getByTestId("confirmation-items").getByRole("listitem").allTextContents())); await page.getByTestId("confirmation-cancel").click();
writeFileSync(join(p, ".git", "index.lock"), "");
await wip.click({ button: "right" }); await item("Stage all").click(); await sleep(800);
console.log("C refused notice", await page.getByTestId("repo-notice").count(), (await page.getByTestId("repo-notice").allTextContents()).join().slice(0, 100), "write-message", await page.getByTestId("write-message").count(), "selected", await sel());
rmSync(join(p, ".git", "index.lock"));
// D: tab switch before lists arrive, on the chosen entry
await commits.first().click(); await sleep(500);
await wip.click({ button: "right" }); await item("Stage all").waitFor();
const id2 = await a.open(other); await sleep(1000);
const tabs = page.getByRole("tab");
console.log("D tabs", await tabs.count(), "menu", await menu.count());
await tabs.filter({ hasText: "ui1" }).click(); await sleep(800);
console.log("D notice in ui1 still", await page.getByTestId("repo-notice").count());
if (await page.getByTestId("repo-notice").count()) { await tabs.filter({ hasText: "ui2" }).click(); await sleep(500); console.log("D notice in other tab", await page.getByTestId("repo-notice").count()); await tabs.filter({ hasText: "ui1" }).click(); await sleep(500); }
for (const entry of ["Stage all", "Discard all", "Ignore the untracked files"]) {
  await tabs.filter({ hasText: "ui1" }).click(); await commits.first().click(); await sleep(600);
  await wip.click({ button: "right" }); await item(entry).waitFor();
  const before = [status(p), status(other)];
  delay = 1500; await item(entry).click(); await sleep(200); await tabs.filter({ hasText: "ui2" }).click(); await sleep(2500); delay = 0;
  console.log("D", entry, "question", await page.getByTestId("confirmation").count(), "unchanged", JSON.stringify([status(p), status(other)]) === JSON.stringify(before));
  // and before the menu itself
  await tabs.filter({ hasText: "ui1" }).click(); await commits.first().click(); await sleep(600);
  delay = 1500; await wip.click({ button: "right" }); await sleep(200); await tabs.filter({ hasText: "ui2" }).click(); await sleep(2200); delay = 0;
  console.log("D late menu after tab switch", await menu.count());
}
// F: keyboard
await tabs.filter({ hasText: "ui1" }).click(); await commits.first().click(); await sleep(400);
await page.keyboard.press("ArrowUp"); await sleep(600);
console.log("F wip selected", await wip.getAttribute("aria-selected"), await focus());
await page.keyboard.press("Shift+F10"); await sleep(500); console.log("F open focus", await focus());
for (let i = 0; i < 7; i++) { await page.keyboard.press("ArrowDown"); await sleep(50); console.log("  down", await focus()); }
await page.keyboard.press("Escape"); await sleep(300); console.log("F after Escape", await menu.count(), await focus());
await page.keyboard.press("Shift+F10"); await sleep(400); await page.keyboard.press("Enter"); await sleep(900); console.log("F Enter(Stage all)", status(p), await focus());
await page.keyboard.press("Shift+F10"); await sleep(400); console.log("F menu after staging", await menu.getByRole("menuitem").evaluateAll((els) => els.map((e) => `${e.textContent.trim()}:${e.disabled}`)));
await page.keyboard.press("End"); await page.keyboard.press("Escape"); await sleep(200);
git(p, "reset", "-q"); await sleep(1500);
// keyboard to ignore all
const pick = async (name) => { await page.keyboard.press("Shift+F10"); await sleep(400); for (let i = 0; i < 8; i++) { if ((await focus()).includes(name)) break; await page.keyboard.press("ArrowDown"); await sleep(50); } await page.keyboard.press("Enter"); await sleep(600); };
await wip.click(); await sleep(400);
await pick("Discard all"); console.log("F question focus", await focus()); await page.keyboard.press("Escape"); await sleep(400); console.log("F after question Escape", await focus());
await pick("Ignore the untracked"); console.log("F ignore question focus", await focus()); await page.keyboard.press("Tab"); console.log("  tab", await focus()); await page.keyboard.press("Enter"); await sleep(1500);
console.log("F after ignore", status(p), existsSync(join(p, "fresh.txt")), existsSync(join(p, "later.txt")), await focus());
// H: refusal notice states, ignore
rmSync(join(p, ".gitignore")); mkdirSync(join(p, ".gitignore")); await sleep(1500);
const notices = async (label) => console.log(label, "notice", await page.getByTestId("repo-notice").count(), "write-message", await page.getByTestId("write-message").count(), (await page.getByTestId("write-message").allTextContents()).join().slice(0, 90));
const dismiss = async () => { for (const t of ["write-message-dismiss"]) if (await page.getByTestId(t).count()) await page.getByTestId(t).click(); const b = page.getByTestId("repo-notice").getByRole("button"); if (await b.count()) await b.last().click(); await sleep(200); };
await wip.click(); await sleep(500); await notices("H before");
await wip.click({ button: "right" }); await item("Ignore the untracked files").click(); await page.getByTestId("confirmation-confirm").click(); await sleep(900); await notices("H wip selected"); await dismiss();
// narrow window
await page.setViewportSize({ width: 760, height: 600 }); await sleep(600);
console.log("H narrow details visible", await page.getByTestId("working-tree-summary").isVisible());
await wip.click({ button: "right" }); await item("Ignore the untracked files").click(); await page.getByTestId("confirmation-confirm").click(); await sleep(900); await notices("H narrow");
console.log("  narrow write-message visible", await page.getByTestId("write-message").isVisible().catch(() => false)); await dismiss();
console.log("errors", errors);
await a.stop(); rmSync(root, { recursive: true, force: true });
