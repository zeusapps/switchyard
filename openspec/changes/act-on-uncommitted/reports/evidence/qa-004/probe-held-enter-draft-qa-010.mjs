// Run with QA_WORKTREE=<top of the worktree> and B=webkit or B=edge. Enter held on Draft.
import { start } from "./probe-common-qa-010.mjs";
const { B, page, dlg, open, end, who, sleep, git, p, close, dirty } = await start();
const at = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const tabTo = async (id) => { for (let i = 0; i < 14; i++) { if ((await who()).startsWith(id)) return true; await page.keyboard.press("Tab"); await sleep(90); } return false; };
const stashes = () => git(p, "stash", "list").trim().split("\n").map((l) => l.replace(/^[^:]+: /, "")).join(" / ");
for (const pick of ["stash-draft-button"]) for (const how of ["held"]) {
  dirty(); await sleep(2000); await open("stash"); await sleep(300);
  const reached = await tabTo(pick); const f0 = await who(); const before = stashes();
  await page.keyboard.down("Enter"); if (how === "held") for (let i = 0; i < 40; i++) { await sleep(90); await page.keyboard.down("Enter"); } await page.keyboard.up("Enter"); await sleep(3500);
  console.log(B, pick, how, "| focus before", f0, "| open", await dlg.count(), "| value", (await dlg.count()) ? JSON.stringify(await page.getByTestId("prompt-name").inputValue()) : "-", "| focus", await who(), "| new stash", stashes() === before ? "none" : stashes().split(" / ")[0]);
  await close();
}
await end();
