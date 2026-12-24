import { startApp, makeRepo, addWorktree, git, gitTry, write, fs, join, ROOT, WT, log, res, wait, snapshot, diff, listed } from "./lib.mjs";
const repo = makeRepo("gone"); const at = (n) => join(ROOT, "gone", "wt-" + n); const meta = (n) => join(repo, ".git", "worktrees", "wt-" + n);
const add = (n, o = {}) => addWorktree(repo, n, { path: at(n), ...o });
const gone = (n) => fs.rmSync(at(n), { recursive: true });
add("nothing", { merged: true }); gone("nothing");
add("newfile"); write(join(at("newfile"), "новый файл ü.txt")); git(at("newfile"), "add", "-A"); gone("newfile");
add("change"); write(join(at("change"), "readme.md"), "edited\n"); git(at("change"), "add", "-A"); gone("change");
add("deletion"); git(at("deletion"), "rm", "-q", "readme.md"); gone("deletion");
add("rename"); git(at("rename"), "mv", "readme.md", "moved.md"); gone("rename");
add("missing"); gone("missing"); fs.rmSync(join(meta("missing"), "index"));
add("damaged"); gone("damaged"); fs.writeFileSync(join(meta("damaged"), "index"), "this is not an index, it is damaged data ".repeat(10));
add("empty"); gone("empty"); fs.writeFileSync(join(meta("empty"), "index"), "");
git(repo, "worktree", "add", "-q", "--no-checkout", "-b", "nocheckout", at("nocheckout")); gone("nocheckout");
add("detached", { detach: true }); gone("detached");
add("detstaged", { detach: true }); write(join(at("detstaged"), "d.txt")); git(at("detstaged"), "add", "-A"); gone("detstaged");
add("detown", { detach: true }); git(at("detown"), "commit", "-q", "--allow-empty", "-m", "only here"); gone("detown");
git(repo, "worktree", "add", "-q", "--orphan", "-b", "orphan", at("orphan")); gone("orphan");
git(repo, "worktree", "add", "-q", "--orphan", "-b", "orphanstaged", at("orphanstaged")); write(join(at("orphanstaged"), "o.txt")); git(at("orphanstaged"), "add", "-A"); gone("orphanstaged");
git(repo, "branch", "other"); git(repo, "switch", "-q", "other"); write(join(repo, "src", "a.txt"), "other\n"); git(repo, "commit", "-qam", "other"); git(repo, "switch", "-q", "main"); write(join(repo, "src", "a.txt"), "main\n"); git(repo, "commit", "-qam", "main");
add("conflict"); gitTry(at("conflict"), "merge", "other"); gone("conflict");
add("present"); write(join(at("present"), "p.txt")); add("presentclean");
const names = ["nothing", "newfile", "change", "deletion", "rename", "missing", "damaged", "empty", "nocheckout", "detached", "detstaged", "detown", "orphan", "orphanstaged", "conflict", "present", "presentclean"];
const app = await startApp(); const page = app.page; const main = await app.open(repo); await page.reload();
const entries = () => snapshot(join(repo, ".git", "worktrees"));
const row = (n) => page.locator('[data-testid="sidebar-row"][data-kind="worktree"]').filter({ has: page.getByText("wt-" + n, { exact: true }) }).first();
const lines = (scope) => scope.locator("ul.lines > li").evaluateAll((a) => a.map((li) => (li.classList.contains("checked") ? "[v] " : li.classList.contains("lost") ? "[!] " : "[ ] ") + [...li.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join("").trim() + [...li.querySelectorAll("ul li")].map((x) => " {" + x.textContent.trim() + "}").join("")));
const shot = (n) => page.screenshot({ path: join(WT, "openspec", "changes", "remove-worktrees-safely", "screenshots", "qa-005-" + n + ".png") });
await row("nothing").waitFor(); await wait(1500);
log("version", (await page.locator("body").innerText()).split("\n").find((l) => l.startsWith("Version")));
const before = entries();
for (const n of names) {
  await row(n).click({ button: "right", force: true }); await page.getByRole("menuitem", { name: /Remove worktree|Forget worktree/ }).click();
  await page.locator('[data-testid="removal-confirm"], [data-testid="removal-refusal"]').first().waitFor();
  const win = page.getByTestId("removal");
  log("question", n, await lines(win), await page.getByTestId("removal-confirm").innerText().catch(async () => (await win.innerText()).replace(/\n+/g, " | ")));
  if (n === "damaged") await shot("question-damaged-index");
  await page.keyboard.press("Escape"); await win.waitFor({ state: "detached" });
}
await page.getByRole("button", { name: "Commands" }).click(); await page.getByRole("combobox").fill("clean up worktrees"); await page.keyboard.press("Enter");
const win = page.getByTestId("cleanup"); await win.getByTestId("cleanup-confirm").waitFor(); await wait(300);
for (const li of await win.getByTestId("cleanup-worktree").all()) log("cleanup", (await li.getAttribute("data-name")).slice(3), (await li.locator("input").isChecked()) ? "CHOSEN" : "not chosen", await lines(li));
await win.getByTestId("cleanup-worktree").filter({ hasText: "wt-damaged" }).scrollIntoViewIfNeeded(); await shot("cleanup-gone-folders");
await page.keyboard.press("Escape");
await app.question(main, at("nothing"));
log("read changed git's folder:", diff(before, entries()));
// staged after the question
const stage = (n, file) => { const h = git(repo, "hash-object", "-w", join(repo, "readme.md")).trim(); git(repo, "--git-dir=" + meta(n), "update-index", "--add", "--cacheinfo", "100644," + h + "," + file); };
for (const [n, how] of [["nothing", () => stage("nothing", "late.txt")], ["orphan", () => stage("orphan", "late.txt")], ["nocheckout", () => fs.writeFileSync(join(meta("nocheckout"), "index"), "damaged ".repeat(30))], ["newfile", () => stage("newfile", "second.txt")]]) {
  const q = await app.question(main, at(n)); how(); const [x] = await app.post(main, [{ path: at(n), token: q.token, deleteBranch: false }]);
  log("after question", n, res(x).outcome, res(x).message, "entry stays", fs.existsSync(meta(n)), "new question", x.question ? [x.question.changes.names, x.question.indexUnread, x.question.losesWork] : "-");
  const q2 = x.question ?? await app.question(main, at(n)); const [y] = await app.post(main, [{ path: at(n), token: q2.token }]); log("  confirmed again", y.outcome, y.message, "entry stays", fs.existsSync(meta(n)));
}
for (const n of ["damaged", "empty", "detached", "conflict", "change"]) { const r = await app.remove(main, at(n)); log("forget", n, r.res.outcome, r.res.message, fs.existsSync(meta(n))); }
await app.stop();
