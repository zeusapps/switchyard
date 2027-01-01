import { app, repo, write, status, git, root } from "./harness.mjs";
import { join } from "node:path";
import { readFileSync, writeFileSync, appendFileSync, existsSync, rmSync, readdirSync } from "node:fs";
const a = await app();
const post = async (id, entries) => { const r = await a.context.request.post(`/api/repositories/${id}/ignore`, { data: { entries } }); return [r.status(), r.status() === 204 ? "" : await r.text()]; };
// 1: names
const names = ["notes[1].txt","notes1.txt","#hash.txt","!bang.txt"," lead.txt","sp ace.txt","a{b}.txt","per%.txt","amp&.txt","ünï-файл-中.txt","emoji-😀.txt","nfd-é.txt","nfd-é.txt","[dir]/x.y[z]","[dir]/other","d/!x","d/#y","x]","[x","q^$.()+|".replace("|",""),"tab~1.txt",".env",".env.local","noext","trail.dot.a b"];
const p = repo("names");
for (const n of names) write(p, n);
const id = await a.open(p);
const all = () => status(p).filter((l) => l.startsWith("??")).map((l) => l.slice(3)).filter((n) => n !== ".gitignore");
console.log("untracked", all().length, "of", names.length);
for (const n of all()) {
  const before = all();
  const [code, body] = await post(id, [{ path: n, kind: "file" }]);
  const after = all();
  const gone = before.filter((x) => !after.includes(x));
  if (code !== 204 || gone.length !== 1 || gone[0] !== n) console.log("BAD file", JSON.stringify(n), code, body, JSON.stringify(gone));
}
console.log("file kind: remaining", all(), "files intact", names.every((n) => readFileSync(join(p, n), "utf8") === "x\n"));
rmSync(join(p, ".gitignore"));
// endings and folders
for (const [n, kind, want] of [["[dir]/x.y[z]","ending",["[dir]/x.y[z]"]],["[dir]/other","folder",["[dir]/other"]],[".env.local","ending",[".env.local"]],["ünï-файл-中.txt","ending",null],["trail.dot.a b","ending",["trail.dot.a b"]]]) {
  const before = all(); const [code, body] = await post(id, [{ path: n, kind }]); const after = all();
  console.log(kind, JSON.stringify(n), code, body, "gone", JSON.stringify(before.filter((x) => !after.includes(x))));
}
console.log(".gitignore:", JSON.stringify(readFileSync(join(p, ".gitignore"), "utf8")));
// invalid
for (const e of [[], [{ path: "noext", kind: "ending" }], [{ path: ".env", kind: "ending" }], [{ path: "noext", kind: "folder" }], [{ path: "../x", kind: "file" }], [{ path: "C:/x", kind: "file" }], [{ path: "a\nb", kind: "file" }], [{ path: "a\\b", kind: "file" }], [{ path: "d/", kind: "nope" }], [null], [{ path: "noext", kind: "file" }, { path: "noext", kind: "ending" }], [{path:"x\u0000y",kind:"file"}], [{path:"/",kind:"file"}], [{path:"a//b",kind:"file"}]]) {
  const h = readFileSync(join(p, ".gitignore"), "utf8");
  const [code, body] = await post(id, e);
  console.log("invalid", JSON.stringify(e), code, body, h === readFileSync(join(p, ".gitignore"), "utf8") ? "unchanged" : "CHANGED");
}
console.log("unknown tab", await post("nope", [{ path: "noext", kind: "file" }]));
// 2: bytes
const cases = { bomCrlf: Buffer.from("\uFEFF*.bak\r\nkeep\r\n"), noEol: Buffer.from("*.bak"), noEolCrlf: Buffer.from("a\r\nb"), mixed: Buffer.from("a\nb\r\nc\r\n"), cp1251: Buffer.from([0xef, 0xf0, 0x0a, 0xff, 0xfe, 0x00, 0x0a]), empty: Buffer.alloc(0), onlyBom: Buffer.from([0xef,0xbb,0xbf]), dup: Buffer.from("/new.txt\r\n"), dupNoEol: Buffer.from("\uFEFF/new.txt") };
for (const [k, v] of Object.entries(cases)) {
  const q = repo("b-" + k); write(q, "new.txt"); writeFileSync(join(q, ".gitignore"), v);
  const t = await a.open(q); const [code] = await post(t, [{ path: "new.txt", kind: "file" }]);
  const out = readFileSync(join(q, ".gitignore"));
  console.log(k, code, out.subarray(0, v.length).equals(v) ? "prefix-kept" : "PREFIX CHANGED", JSON.stringify(out.subarray(v.length).toString("latin1")), git(q, "check-ignore", "-q", "new.txt") === "" ? "ignored" : "", "staged:" + JSON.stringify(git(q, "diff", "--cached", "--name-only")), readdirSync(q).filter((f) => f.endsWith(".tmp")).length ? "TMP LEFT" : "");
}
// 3: linked worktree
const m = repo("main-wt"); const wt = join(root, "linked"); git(m, "worktree", "add", "-q", "-b", "side", wt); write(wt, "sub/new.txt"); write(m, "sub/new.txt");
const w = await a.open(wt); console.log("worktree", await post(w, [{ path: "sub/new.txt", kind: "file" }]), existsSync(join(wt, ".gitignore")), existsSync(join(m, ".gitignore")), status(wt), status(m));
// 4: concurrent
const c = repo("conc"); for (let i = 0; i < 20; i++) write(c, `f${i}.x`);
const ci = await a.open(c); const res = await Promise.all(Array.from({ length: 20 }, (_, i) => post(ci, [{ path: `f${i}.x`, kind: "file" }])));
console.log("concurrent", res.filter((r) => r[0] === 204).length, readFileSync(join(c, ".gitignore"), "utf8").split("\n").filter(Boolean).length, status(c).length);
// 5: external writer
const { spawn } = await import("node:child_process");
const e = repo("race"); writeFileSync(join(e, ".gitignore"), "# start\n"); for (let i = 0; i < 100; i++) write(e, `g${i}.x`);
const ei = await a.open(e);
const writer = spawn(process.execPath, ["-e", `const fs=require("fs");let i=0,ok=0;const t=setInterval(()=>{for(;;){try{fs.appendFileSync(process.argv[1],"ext-"+i+"\\n");i++;break}catch{}}if(i>=300){clearInterval(t);console.log(i)}},7)`, join(e, ".gitignore")]);
let done = 0; writer.on("exit", () => (done = 1));
const codes = {}; const ok = [];
for (let i = 0; i < 100; i++) { const [code] = await post(ei, [{ path: `g${i}.x`, kind: "file" }]); codes[code] = (codes[code] ?? 0) + 1; if (code === 204) ok.push(i); await new Promise((r) => setTimeout(r, 15)); }
while (!done) await new Promise((r) => setTimeout(r, 50));
const lines = new Set(readFileSync(join(e, ".gitignore"), "utf8").split("\n"));
console.log("race codes", codes, "ext lost", Array.from({ length: 300 }, (_, i) => i).filter((i) => !lines.has("ext-" + i)).length, "ours lost", ok.filter((i) => !lines.has(`/g${i}.x`)).length, "tmp", readdirSync(e).filter((f) => f.endsWith(".tmp")).length);
await a.stop();
rmSync(root, { recursive: true, force: true });
