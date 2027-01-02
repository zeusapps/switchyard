// Run with QA_WORKTREE=<top of the worktree> and B=webkit or B=edge. A second Enter after Draft and Keep mine (QA-081).
import { start } from "./probe-common-qa-010.mjs";
const { B, page, dlg, open, end, who, sleep, git, p, close, dirty, snap } = await start();
const at = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const tabTo = async (id) => { for (let i = 0; i < 14; i++) { if ((await who()).startsWith(id)) return true; await page.keyboard.press("Tab"); await sleep(60); } return false; };
const count = () => git(p, "stash", "list").trim().split("\n").length;
const hold = async () => { await page.keyboard.down("Enter"); for (let i = 0; i < 30; i++) { await sleep(90); await page.keyboard.down("Enter"); } await page.keyboard.up("Enter"); await sleep(2500); };
const out = async (label, n) => console.log(B, label, "| open", await dlg.count(), "| value", (await page.getByTestId("prompt-name").count()) ? JSON.stringify(await page.getByTestId("prompt-name").inputValue()) : "-", "| focus", await who(), "| new stashes", count() - n);
await open("stash"); await page.keyboard.type("typed name"); await page.mouse.click(...await at(page.getByTestId("stash-draft-button"))); await sleep(300); await page.mouse.click(...await at(page.getByTestId("stash-draft-replace-confirm"))); await sleep(200);
let n = count(); console.log("   Cancel draft reached", await tabTo("stash-draft-cancel")); await hold(); await out("Enter held on Cancel draft", n); await close(); dirty(); await sleep(2000);
await open("stash"); await page.keyboard.type("typed name"); await page.mouse.click(...await at(page.getByTestId("stash-draft-button"))); await sleep(300); n = count(); await tabTo("stash-draft-keep"); await page.keyboard.press("Enter"); await sleep(300); await out("Keep mine by Enter", n); await page.keyboard.press("Enter"); await sleep(1200); await out("second Enter", n);
await close(); await open("stash"); await page.keyboard.type("typed name"); n = count(); await tabTo("stash-draft-button"); await page.keyboard.press("Enter"); await sleep(400); await out("Tab to Draft, Enter, typed name", n); await page.keyboard.press("Enter"); await sleep(800); await out("second Enter", n);
await end();
