import { makeRepo, addWorktree, git, write, fs, join, ROOT, log } from "./lib.mjs";
const repo = makeRepo("staged"); const w = addWorktree(repo, "g", { path: join(ROOT, "staged", "wt-g") });
write(join(w, "only.txt"), "only in the index\n"); git(w, "add", "only.txt"); fs.rmSync(w, { recursive: true });
const meta = join(repo, ".git", "worktrees", "wt-g");
log("index before:", git(repo, "--git-dir=" + meta, "ls-files", "--", "only.txt").trim());
git(repo, "worktree", "remove", w);
log("entry after:", fs.existsSync(meta), "| fsck:", git(repo, "fsck", "--unreachable").trim());
