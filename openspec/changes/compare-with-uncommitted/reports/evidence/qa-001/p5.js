const L = require("./lib"); const { check, fs } = L;
(async () => {
  const sub = L.repo("p5sub"); sub.write("s.txt", "1\n"); sub.commit("s1");
  const r = L.repo("p5");
  r.write(".gitignore", "*.log\n");
  const ten = Array.from({ length: 10 }, (_, i) => "line " + i).join("\n") + "\n";
  for (const f of ["both.txt", "old name.txt", "del.txt", "back.txt", "crlf.txt", "conflict.txt", "readd.txt", "readdsame.txt", "cached.txt", "cachedign.txt", "tofolder", "пример файл.txt", "[a]*.txt".replace("*", "x")]) r.write(f, f === "old name.txt" ? ten : f + " base\nsecond\n");
  r.write("back.txt", "original\n"); r.write("crlf.txt", "a\nb\nc\n"); r.write("pic.png", Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpXqQAAAABJRU5ErkJggg==", "base64"));
  r.git("submodule", "add", "-q", sub.dir, "mod");
  const base = r.commit("Base");
  r.git("branch", "side");
  r.write("back.txt", "changed later\n"); r.write("conflict.txt", "ours\n"); r.git("rm", "-q", "readd.txt", "readdsame.txt"); r.commit("Later");
  r.git("switch", "-q", "side"); r.write("conflict.txt", "theirs\n"); r.commit("Side"); r.git("switch", "-q", "main");
  r.tryGit("merge", "side");
  r.write("both.txt", "staged\nsecond\n"); r.git("add", "both.txt"); r.write("both.txt", "staged\nunstaged\n");
  r.git("mv", "old name.txt", "new name.txt"); r.rm("del.txt"); r.write("back.txt", "original\n"); r.write("crlf.txt", "a\r\nb\r\nc\r\n");
  r.write("readd.txt", "different now\n"); r.write("readdsame.txt", "readdsame.txt base\nsecond\n");
  r.git("rm", "-q", "--cached", "cached.txt", "cachedign.txt"); fs.appendFileSync(r.dir + "/.gitignore", "cachedign.txt\n");
  r.rm("tofolder"); r.write("tofolder/inner.txt", "inner\n");
  r.write("untracked/deep/u.txt", "u\n"); r.write("trace.log", "ignored\n"); r.write("untracked/x.log", "ignored\n");
  L.fs.mkdirSync(r.dir + "/nested"); L.git(r.dir + "/nested", "init", "-q"); r.write("nested/n.txt", "n\n");
  r.write("mod/s.txt", "2\n"); L.git(r.dir + "/mod", "commit", "-qam", "s2"); r.write("mod/s.txt", "3 dirty\n");
  r.write("pic.png", Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"));

  const app = await L.start("p5"); await app.open(r);
  const origin = new URL(app.page.url()).origin;
  const get = async (u) => { const res = await app.context.request.get(origin + u); let body; try { body = await res.json(); } catch { body = await res.text(); } return { status: res.status(), body }; };
  const tabs = (await get("/api/repositories")).body.tabs; const id = tabs[0].id;
  const q = (o) => new URLSearchParams(o).toString();
  const before = L.state(r);
  const list = async (o) => (await get(`/api/repositories/${id}/changes?` + q(o)));
  const show = (res) => res.body.files ? res.body.files.map((f) => `${f.status ?? f.kind}${f.untracked ? "?" : ""}${f.conflicted ? "!" : ""} ${f.oldPath ? f.oldPath + " -> " : ""}${f.path} +${f.added} -${f.removed}${f.binary ? " bin" : ""}`) : res;
  const all = await list({ kind: "compareWorking", base });
  console.log("LIST", JSON.stringify(show(all), null, 1));
  const paths = all.body.files.map((f) => f.path);
  check("each path once", new Set(paths).size === paths.length);
  check("ignored not listed", !paths.some((p) => p.endsWith(".log")));
  check("taken-back change not listed", !paths.includes("back.txt"));
  check("one row for readd / readdsame / cached", ["readd.txt", "readdsame.txt", "cached.txt"].map((p) => paths.filter((x) => x === p).length).join() === "1,1,1");
  for (const f of all.body.files) {
    const d = await get(`/api/repositories/${id}/changes/diff?` + q({ kind: "compareWorking", base, path: f.path, ...(f.oldPath ? { oldPath: f.oldPath } : {}) }));
    console.log("DIFF", f.path, d.status, JSON.stringify({ kind: d.body.kind, status: d.body.status, conflicted: d.body.conflicted, writable: d.body.writable, untracked: d.body.untracked, hash: d.body.hash ?? d.body.guard, lines: (d.body.lines || []).slice(0, 8), error: d.body.error }));
  }
  const unrelated = (() => { const t = r.git("commit-tree", r.git("rev-parse", base + "^{tree}").trim(), "-m", "Unrelated").trim(); r.git("branch", "unrelated", t); return t; })();
  const u = await list({ kind: "compareWorking", base: unrelated, sinceSplit: "true" });
  check("no common ancestor: plain comparison, split not applied", u.status === 200 && u.body.sinceSplitApplied === false && u.body.commonAncestor == null, { s: u.status, n: u.body.files?.length, a: u.body.commonAncestor, applied: u.body.sinceSplitApplied });
  r.git("branch", "-D", "unrelated");
  console.log("-- invalid input");
  for (const [n, o] of [["no base", { kind: "compareWorking" }], ["short", { kind: "compareWorking", base: base.slice(0, 8) }], ["ref name", { kind: "compareWorking", base: "HEAD" }], ["option", { kind: "compareWorking", base: "--output=x" }], ["unknown hash", { kind: "compareWorking", base: "1".repeat(40) }], ["unknown split", { kind: "compareWorking", base: "1".repeat(40), sinceSplit: "true" }], ["blob", { kind: "compareWorking", base: r.git("rev-parse", base + ":both.txt").trim() }], ["bad bool", { kind: "compareWorking", base, sinceSplit: "maybe" }], ["bad kind", { kind: "compareworking", base }]]) {
    const res = await list(o); console.log("ERR", n, res.status, JSON.stringify(res.body).slice(0, 220));
  }
  for (const p of ["nope.txt", "../x", "trace.log", "back.txt", ".git/config"]) { const d = await get(`/api/repositories/${id}/changes/diff?` + q({ kind: "compareWorking", base, path: p })); console.log("DIFFERR", p, d.status, JSON.stringify(d.body).slice(0, 200)); }
  for (const k of ["unstaged", "staged"]) console.log("BASELINE", k, JSON.stringify(show(await list({ kind: k }))));
  const h = r.git("rev-parse", "HEAD").trim();
  console.log("BASE compare unknown hash", (await list({ kind: "compare", base: "1".repeat(40), other: h })).status, "compare unknown path", JSON.stringify((await get(`/api/repositories/${id}/changes/diff?` + q({ kind: "compare", base, other: h, path: "nope.txt" }))).body).slice(0, 80));
  console.log("UNKNOWN TAB", (await get(`/api/repositories/nope/changes?` + q({ kind: "compareWorking", base }))).status);
  check("state unchanged by all reads (index bytes too)", L.state(r) === before);

  // conflict gone, stash as base
  r.git("reset", "-q", "--hard"); r.git("clean", "-qfdx"); r.git("submodule", "update", "-q", "--force");
  r.write("both.txt", "in stash\n"); r.write("stash-untracked.txt", "su\n"); r.git("stash", "push", "-q", "-u");
  const stash = r.git("rev-parse", "stash@{0}").trim();
  r.write("kept-new.txt", "n\n"); r.write("del.txt", "changed\n");
  const s = await list({ kind: "compareWorking", base: stash }); console.log("STASH BASE", JSON.stringify(show(s)));
  const s2 = await list({ kind: "compareWorking", base: stash, sinceSplit: "true" }); console.log("STASH SPLIT", JSON.stringify(show(s2)), s2.body.commonAncestor === r.git("rev-parse", "HEAD").trim());
  // clean tree
  r.git("checkout", "-q", "--", "."); r.git("clean", "-qfd");
  const c = await list({ kind: "compareWorking", base: r.git("rev-parse", "HEAD").trim() }); check("clean tree vs HEAD is empty", c.body.files?.length === 0, show(c));
  // unborn HEAD
  r.git("switch", "-q", "--orphan", "fresh"); r.write("only.txt", "o\n");
  const o = await list({ kind: "compareWorking", base, sinceSplit: "true" }); console.log("UNBORN", o.status, o.body.sinceSplitApplied, JSON.stringify(show(o)).slice(0, 500));
  console.log("errors", app.errors().slice(0, 1500));
  await app.stop(); console.log("failures", L.failures());
})().catch(async (e) => { console.log("CRASH", e.stack); process.exit(1); });
