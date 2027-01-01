const L = require("./lib"); const { check, sleep } = L;
(async () => {
  const r = L.repo("p6");
  r.write("a.txt", "a\n"); r.write("same/unchanged.txt", "u\n"); r.commit("First one"); r.git("tag", "-a", "v1", "-m", "Annotated one"); r.git("tag", "light");
  r.write("a.txt", "b\n"); r.commit("Second one"); r.write("a.txt", "in stash\n"); r.git("stash", "push", "-q", "-m", "Parked"); r.write("new.txt", "n\n");
  const app = await L.start("p6"); const { page } = app; const u = L.ui(page); await app.open(r); await u.ready();
  const panel = page.getByTestId("comparison-panel"); const item = page.getByRole("menuitem", { name: "Compare with uncommitted changes" });
  const sides = async () => (await page.getByTestId("comparison-sides").innerText()).replace(/\s+/g, " ");
  for (const n of ["v1", "light"]) { await u.side(n).click({ button: "right" }); await item.click(); await panel.waitFor(); await sleep(500); check("tag " + n + " menu compares", (await sides()).includes("First one"), await sides()); console.log(await u.names()); await page.getByTestId("comparison-end").click(); }
  const stash = page.locator('[data-testid="sidebar-row"][data-kind="stash"]').first(); await stash.click({ button: "right" }); await item.click(); await panel.waitFor(); await sleep(500); check("stash menu compares", (await sides()).includes("Parked"), await sides()); console.log(await u.names(), (await page.getByTestId("comparison-panel").innerText()).replace(/\n/g, " "));
  await page.getByTestId("comparison-end").click(); await u.wip().click(); await stash.click({ modifiers: ["Control"] }); await panel.waitFor(); check("sidebar Ctrl+click on a stash with wip selected", (await sides()).includes("Parked"));
  await page.getByTestId("comparison-end").click(); check("end after wip-first returns to wip", (await u.wip().getAttribute("aria-selected")) === "true");
  // by keys only
  await page.getByTestId("graph").focus(); await page.keyboard.press("End"); await sleep(300); await page.keyboard.press("Shift+F10"); await item.waitFor(); await item.focus(); await page.keyboard.press("Enter"); await panel.waitFor(); check("menu key starts the comparison", (await sides()).includes("First one"));
  // All files
  await page.getByTestId("file-list").focus(); await page.keyboard.press("l"); await sleep(1500);
  console.log("all files", JSON.stringify((await page.getByTestId("file-list").innerText()).replace(/\n/g, " ")));
  const same = page.getByTestId("file-list").getByText("same", { exact: true }); await same.click(); await sleep(600); await page.getByTestId("file-list").getByText("unchanged.txt").click(); await page.getByTestId("diff-view").waitFor(); await sleep(600);
  console.log("unchanged view:", (await page.getByTestId("diff-view").innerText()).replace(/\n/g, " ").slice(0, 200));
  r.write("same/unchanged.txt", "u\nnow changed\n"); await sleep(2500);
  console.log("after change:", (await page.getByTestId("diff-view").innerText()).replace(/\n/g, " ").slice(0, 300));
  r.write("same/extra.txt", "e\n"); await sleep(2500); check("All files follows a new file", (await page.getByTestId("file-list").getByText("extra.txt").count()) === 1);
  check("no write controls", (await page.getByTestId("stage-file").count()) + (await page.getByTestId("discard-file").count()) === 0 && app.writes.length === 0);
  check("no console errors", app.consoleErrors.length === 0, app.consoleErrors.slice(0, 4));
  await app.stop(); console.log("failures", L.failures());
})().catch(async (e) => { console.log("CRASH", e.stack); process.exit(1); });
