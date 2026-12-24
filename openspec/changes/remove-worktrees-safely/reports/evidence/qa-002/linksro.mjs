import { startApp, makeRepo, addWorktree, snapshot, diff, git, write, junction, symlink, fs, join, ROOT, log, short, res, listed } from "./lib.mjs";
const repo = makeRepo("linksro");
const shared = join(ROOT, "linksro", "shared docs ünï ж");
write(join(shared, "notes.md"), "Shared notes.\n"); write(join(shared, "sub", "deep.txt"), "deep\n"); write(join(shared, "file-target.txt"), "file target\n");
const other = addWorktree(repo, "other"); write(join(other, ".env"), "OTHER=1\n"); write(join(other, "uncommitted.txt"), "mine\n");
const w = addWorktree(repo, "work");
junction(shared, join(w, "shared-docs"));
junction(shared, join(w, "a", "b", "c", "d", "deep-junction"));
junction(shared, join(w, "node_modules", "pkg", "x", "y", "junction"));
junction(other, join(w, "to-other-worktree"));
junction(repo, join(w, "node_modules", "to-main"));
junction(join(ROOT, "linksro"), join(w, "dist", "to-parent"));
junction(join(ROOT, "linksro", "does-not-exist"), join(w, "dangling"));
for (const [t, p, k] of [[join(shared, "file-target.txt"), join(w, "file-link.txt"), "file"], [join(shared, "file-target.txt"), join(w, "node_modules", "f", "file-link"), "file"], [join(shared, "sub"), join(w, "dir-symlink"), "dir"], [join(repo, "readme.md"), join(w, "to-main-readme"), "file"]]) {
  try { symlink(t, p, k); } catch (e) { log("symlink not made", p, e.code); }
}
// A tracked folder of the branch replaced by a junction to a folder outside.
write(join(shared, "src-copy", "a.txt"), "a\n");
fs.rmSync(join(w, "src"), { recursive: true }); junction(join(shared, "src-copy"), join(w, "src"));
// A read-only junction and a junction inside a long path.
const long = join(w, "node_modules", ..."abcdefghijkl".split("").map((c) => c.repeat(30)));
fs.mkdirSync("\\\\?\\" + long, { recursive: true }); fs.symlinkSync(shared, "\\\\?\\" + join(long, "long-junction"), "junction");
fs.chmodSync(join(shared, "file-target.txt"), 0o444); fs.chmodSync(join(shared, "notes.md"), 0o444);
const before = { shared: snapshot(shared), other: snapshot(other, [".git"]), main: snapshot(repo, [".git"]), wt: listed(repo).length, branches: git(repo, "for-each-ref") };
const app = await startApp();
const main = await app.open(repo); await app.open(w);
const r = await app.remove(main, w);
log("question", short(r.q)); log("result", res(r.res));
log("folder exists", fs.existsSync(w), "removing-left", fs.readdirSync(join(ROOT, "linksro")));
log("shared diff", diff(before.shared, snapshot(shared)));
log("other diff", diff(before.other, snapshot(other, [".git"])));
log("main diff", diff(before.main, snapshot(repo, [".git"])));
log("refs same", before.branches === git(repo, "for-each-ref"), "worktrees", before.wt, "->", listed(repo).length, "tabs", (await app.tabs()).length);
await app.stop();
