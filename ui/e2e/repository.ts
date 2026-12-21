import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Runs git in a folder with its own configuration, isolated from the user's and the system's. */
export function git(cwd: string, args: string[], extra: Record<string, string> = {}, input?: string): string {
  const isolated = join(cwd, "..", ".git-test-config");
  writeFileSync(isolated, "");
  return execFileSync("git", args, {
    cwd,
    input,
    encoding: "utf8",
    env: {
      PATH: process.env["PATH"] ?? "",
      SystemRoot: process.env["SystemRoot"] ?? "",
      GIT_CONFIG_GLOBAL: isolated,
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_TERMINAL_PROMPT: "0",
      ...extra,
    },
  });
}

export interface Person {
  name: string;
  email: string;
}

export const ADA: Person = { name: "Ada Example", email: "ada@example.test" };
export const SAM: Person = { name: "Sam Sample", email: "sam@example.test" };
export const LEE: Person = { name: "Lee Tester", email: "lee@example.test" };

/**
 * Removes a folder tree. Windows refuses while a process still has a file open in it, and a git process that the backend was
 * ending, or a scan by the system, can hold one for a moment after the tab or the backend is gone. The asynchronous `rm` retries
 * such a refusal, and `rmSync` does not on Node 24. The waits grow by 100 ms per attempt (100, 200, ... 1000 ms), about 5.5 s
 * in all, and when a handle is held for longer the error is thrown, not hidden.
 */
export function removeFolder(path: string): Promise<void> {
  return rm(path, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}

/** A temporary folder that holds repositories, removed by `dispose`. */
export class Sandbox {
  private folderRoot: string | undefined;
  private clock = Date.parse("2026-11-02T09:00:00Z");

  /** The folder is made on first use, so a spec that is only listed or skipped leaves nothing in the temporary folder. */
  get root(): string {
    return (this.folderRoot ??= realpathSync.native(mkdtempSync(join(tmpdir(), "switchyard-e2e-repos-"))));
  }

  /** A repository on the branch "main". */
  create(name: string): Repo {
    const path = join(this.root, name);
    mkdirSync(path, { recursive: true });
    git(path, ["init", "--quiet", "--initial-branch=main"]);
    return new Repo(path, () => (this.clock += 3_600_000));
  }

  folder(name: string): string {
    const path = join(this.root, name);
    mkdirSync(path, { recursive: true });
    return path;
  }

  async dispose(): Promise<void> {
    const root = this.folderRoot;
    this.folderRoot = undefined;
    if (root !== undefined) await removeFolder(root);
  }
}

export class Repo {
  constructor(
    readonly path: string,
    private readonly tick: () => number,
  ) {}

  git(...args: string[]): string {
    return git(this.path, args, this.identity(ADA));
  }

  write(file: string, text: string): void {
    mkdirSync(join(this.path, file, ".."), { recursive: true });
    writeFileSync(join(this.path, file), text);
  }

  /** Commits a change of `file`, as `author`, an hour after the previous commit. */
  commit(subject: string, options: { body?: string; author?: Person; file?: string; merge?: boolean } = {}): string {
    const author = options.author ?? ADA;
    this.write(options.file ?? "notes.txt", `${subject}\n${this.tick()}\n`);
    this.git("add", "--all");
    const message = options.body ? `${subject}\n\n${options.body}` : subject;
    git(this.path, ["commit", "--quiet", "--message", message], this.identity(author));
    return this.git("rev-parse", "HEAD").trim();
  }

  merge(branch: string, message: string): void {
    git(this.path, ["merge", "--no-ff", "--quiet", "--message", message, branch], this.identity(ADA));
  }

  /** Makes a remote in the same sandbox, pushes the given branches and sets them as upstreams. */
  withRemote(remote: string, ...branches: string[]): void {
    const remotePath = join(this.path, "..", remote);
    mkdirSync(remotePath, { recursive: true });
    git(remotePath, ["init", "--quiet", "--bare", "--initial-branch=main"]);
    this.git("remote", "add", "origin", remotePath);
    for (const branch of branches) this.git("push", "--quiet", "--set-upstream", "origin", branch);
  }

  stash(message: string): void {
    git(this.path, ["stash", "push", "--message", message], this.identity(SAM, this.tick()));
  }

  private identity(person: Person, time = this.tick()): Record<string, string> {
    const date = new Date(time).toISOString();
    return {
      GIT_AUTHOR_NAME: person.name,
      GIT_AUTHOR_EMAIL: person.email,
      GIT_COMMITTER_NAME: person.name,
      GIT_COMMITTER_EMAIL: person.email,
      GIT_AUTHOR_DATE: date,
      GIT_COMMITTER_DATE: date,
    };
  }
}

/**
 * A repository with what the graph shows: two branches that were merged, tags (one commit has so many that its labels overflow),
 * a branch with an upstream, a branch that only exists on the remote, a stash and a dirty working tree.
 */
export function createDemoRepository(sandbox: Sandbox, name = "demo-app"): Repo {
  const repo = sandbox.create(name);
  const first = repo.commit("Start the project", { body: "A first outline of the application and its folders." });
  for (const tag of ["v0.1", "v0.2", "v0.3", "release-candidate-with-a-long-name"]) repo.git("tag", tag);
  repo.commit("Add the settings page", { file: "settings.txt" });
  repo.git("branch", "feature/login");
  repo.git("branch", "release/1.0");
  repo.commit("Fix the layout of the header", { author: LEE, body: "The header grew taller than the page on narrow windows." });
  repo.git("tag", "-a", "v1.0", "-m", "Version 1.0");
  repo.git("switch", "--quiet", "feature/login");
  repo.commit("Add the login form", { author: SAM, file: "login.txt", body: "Uses the new form component." });
  repo.commit("Validate the password length", { author: SAM, file: "login.txt" });
  repo.git("switch", "--quiet", "main");
  repo.commit("Speed up the start of the application", { author: LEE });
  repo.merge("feature/login", "Merge the login branch");
  repo.commit("Prepare version 1.1");
  repo.withRemote(`${name}-origin.git`, "main", "release/1.0");
  repo.git("branch", "--delete", "release/1.0"); // only origin/release/1.0 is left
  repo.git("tag", "v1.1");
  repo.git("branch", "wip-ideas", first);

  repo.write("notes.txt", "A change that is stashed\n");
  repo.stash("Try a different parser");
  // The dirty working tree: one modified, one added and one deleted file.
  repo.write("notes.txt", "A change that is not committed\n");
  repo.write("fresh.txt", "new\n");
  repo.git("rm", "--quiet", "settings.txt");
  return repo;
}

/**
 * A repository for the sidebar: branch folders, a remote with a branch that is ahead and one that is behind, a branch whose
 * upstream is gone, tags, two stashes, and two more worktrees of which one has lost its folder.
 */
export function createSidebarRepository(sandbox: Sandbox, name = "sidebar-app"): Repo {
  const repo = sandbox.create(name);
  repo.commit("Start the project");
  repo.git("tag", "v0.1");
  repo.commit("Add the settings page", { file: "settings.txt" });
  repo.git("branch", "feature/login");
  repo.git("branch", "feature/signup");
  repo.git("branch", "hotfix/old-bug");
  repo.git("branch", "release/1.0");
  repo.withRemote(`${name}-origin.git`, "main", "feature/login", "hotfix/old-bug");
  // ahead: two commits that origin does not have
  repo.commit("Prepare version 1.1");
  repo.commit("Update the changelog", { file: "changelog.txt" });
  // behind: origin has a commit that this branch does not have
  repo.git("switch", "--quiet", "feature/login");
  repo.commit("Add the login form", { file: "login.txt" });
  repo.git("push", "--quiet", "origin", "feature/login");
  repo.git("reset", "--quiet", "--hard", "HEAD~1");
  // the upstream is gone: the branch was deleted on the remote
  repo.git("push", "--quiet", "origin", "--delete", "hotfix/old-bug");
  repo.git("switch", "--quiet", "main");
  repo.git("tag", "-a", "v1.0", "-m", "Version 1.0", "HEAD~1");
  repo.git("tag", "v1.1");

  repo.write("notes.txt", "A first stashed change\n");
  repo.stash("Try a different parser");
  repo.write("notes.txt", "A second stashed change\n");
  repo.stash("Rework the header");

  const review = join(repo.path, "..", `${name}-review`);
  const spike = join(repo.path, "..", `${name}-spike`);
  repo.git("worktree", "add", "--quiet", "-b", "review/pass-1", review);
  repo.git("worktree", "add", "--quiet", "-b", "spike/gone", spike);
  rmSync(spike, { recursive: true, force: true });
  return repo;
}

/** A repository with `count` commits in one line, made with fast-import. The newest is "Commit <count>" and the oldest "Commit 1". */
export function createLongHistory(sandbox: Sandbox, name: string, count: number): Repo {
  const repo = sandbox.create(name);
  const base = Date.parse("2026-10-01T08:00:00Z") / 1000;
  const parts: string[] = [];
  for (let index = 1; index <= count; index++) {
    const message = `Commit ${index}

The body of commit ${index}.`;
    const time = `${base + index * 600} +0000`;
    parts.push(
      `commit refs/heads/main
mark :${index}
author Ada Example <ada@example.test> ${time}
committer Ada Example <ada@example.test> ${time}
` +
        `data ${Buffer.byteLength(message)}
${message}
${index > 1 ? `from :${index - 1}
` : ""}M 100644 inline file.txt
data ${String(index).length}
${index}

`,
    );
  }
  git(repo.path, ["fast-import", "--quiet"], {}, parts.join(""));
  git(repo.path, ["reset", "--quiet", "--hard"]);
  return repo;
}

/**
 * A repository for the shapes of graph lines, made with fast-import: a side branch "side-a" that forks from the main line and
 * is merged again, with the fork and the merge on both sides of row 200 (the page boundary), then four branches that are merged
 * into main by one octopus merge, and a stash on top. 170 commits lie between the merge and the octopus group, so that the fork
 * is at about rows 192 to 207. `tail` is the number of commits below the fork.
 */
export function createGraphShapes(sandbox: Sandbox, name: string, tail: number): Repo {
  const repo = sandbox.create(name);
  const base = Date.parse("2026-10-01T08:00:00Z") / 1000;
  let count = 0;
  const parts: string[] = [];
  const make = (ref: string, subject: string, parents: number[]): number => {
    const mark = ++count;
    const message = `${subject}\n`;
    const time = `${base + mark * 600} +0000`;
    parts.push(
      `commit refs/heads/${ref}\nmark :${mark}\nauthor Ada Example <ada@example.test> ${time}\ncommitter Ada Example <ada@example.test> ${time}\ndata ${Buffer.byteLength(message)}\n${message}` +
        (parents.length > 0 ? `from :${parents[0]}\n` : "") +
        parents.slice(1).map((parent) => `merge :${parent}\n`).join("") +
        `M 100644 inline file${mark}.txt\ndata 1\nx\n\n`,
    );
    return mark;
  };
  let main = 0;
  for (let index = 1; index <= tail; index++) main = make("main", `Base ${index}`, main ? [main] : []);
  let side = main;
  for (let index = 1; index <= 8; index++) {
    side = make("side-a", `Side ${index}`, [side]);
    main = make("main", `Main while side ${index}`, [main]);
  }
  main = make("main", "Merge side-a", [main, side]);
  for (let index = 1; index <= 170; index++) main = make("main", `Main after the merge ${index}`, [main]);
  const heads: number[] = [];
  for (const letter of ["b", "c", "d", "e"]) {
    let head = main;
    for (let index = 1; index <= 2; index++) {
      head = make(`side-${letter}`, `Side ${letter} ${index}`, [head]);
      main = make("main", `Main near side ${letter} ${index}`, [main]);
    }
    heads.push(head);
  }
  main = make("main", "Merge four branches", [main, ...heads]);
  for (let index = 1; index <= 3; index++) main = make("main", `Latest ${index}`, [main]);
  git(repo.path, ["fast-import", "--quiet"], {}, parts.join(""));
  git(repo.path, ["reset", "--quiet", "--hard"]);
  repo.write("file1.txt", "A change that is stashed\n"); // a tracked file, because a stash leaves untracked files alone
  repo.stash("Try a different parser");
  return repo;
}

/** A shallow clone of a repository, with only its latest commit. */
export function shallowClone(sandbox: Sandbox, source: Repo, name: string): string {
  const path = join(sandbox.root, name);
  git(sandbox.root, ["clone", "--quiet", "--depth", "1", `file://${source.path.startsWith("/") ? "" : "/"}${source.path.replaceAll("\\", "/")}`, path]);
  return path;
}

/** A repository with a remote, as a fetch leaves it, and the pointer at the remote's default branch cut short to 30 NUL bytes. */
export function createBrokenRemoteHeadRepository(sandbox: Sandbox, name: string): Repo {
  const repo = sandbox.create(name);
  repo.commit("Start the project");
  repo.git("branch", "feature/login");
  repo.commit("Add the settings page", { file: "settings.txt" });
  repo.withRemote(`${name}-origin.git`, "main", "feature/login");
  writeFileSync(join(repo.path, ".git", "refs", "remotes", "origin", "HEAD"), Buffer.alloc(30));
  return repo;
}

/**
 * Removes the object of a commit, so that the refs can be listed and the history cannot be walked. Answers a function that puts the
 * object back.
 */
export function loseObject(repo: Repo, hash: string): () => void {
  const object = join(repo.path, ".git", "objects", hash.slice(0, 2), hash.slice(2));
  const saved = readFileSync(object);
  chmodSync(object, 0o666);
  rmSync(object);
  return () => writeFileSync(object, saved);
}
