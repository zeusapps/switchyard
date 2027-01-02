// Run with QA_WORKTREE=<top of the worktree> and B=webkit or B=edge. Enter held in the command panel (QA-082).
import { start } from "./probe-common-qa-010.mjs";
const { B, page, dlg, end, who, sleep, git, p, tab } = await start();
const n = () => git(p, "stash", "list").trim().split("\n").length;
await tab("ui1"); const before = n();
await page.keyboard.press("Control+p"); await sleep(600); await page.keyboard.type("stash changes with a message"); await sleep(500);
await page.keyboard.down("Enter"); for (let i = 0; i < 6; i++) { await sleep(120); await page.keyboard.down("Enter"); } await page.keyboard.up("Enter"); await sleep(2500);
console.log(B, "Enter held in the command panel on 'Stash with a message': prompt open", await dlg.count(), "| new stashes", n() - before, "| focus", await who());
await end();
