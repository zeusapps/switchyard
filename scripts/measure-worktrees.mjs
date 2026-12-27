// Measures what the tabs of one repository cost (roadmap step 9d). See "Measuring worktree tabs" in docs/development.md.
//
//   node scripts/measure-worktrees.mjs [--runs 3] [--commits 60000] [--folder <empty or missing folder>] [--executable <switchyard>] [--keep]
//
// It generates a repository with no network (branches, merges, tags, three worktrees), starts the release backend with --no-window and a
// disposable data folder, and measures through the server API. The repository, the data folders and the git configuration are all in one
// folder (by default a new one in the temporary folder), which is removed at the end unless --keep is given. It stops only the processes
// that it started. `--generate-only` only makes the repository, and keeps it.
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const { values: options } = parseArgs({
  options: {
    runs: { type: "string", default: "3" },
    commits: { type: "string", default: "60000" },
    folder: { type: "string" },
    executable: { type: "string" },
    keep: { type: "boolean", default: false },
    "generate-only": { type: "boolean", default: false },
  },
});
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const executable = resolve(options.executable
  ?? join(root, "src/ZeusApps.Git.Desktop/bin/Release/net10.0", process.platform === "win32" ? "switchyard.exe" : "switchyard"));
const work = options.folder ? resolve(options.folder) : mkdtempSync(join(tmpdir(), "switchyard-measure-worktrees-"));
if (options.folder) {
  if (existsSync(work) && readdirSync(work).length > 0) throw new Error("--folder must be empty or missing.");
  mkdirSync(work, { recursive: true });
}

const runs = Number(options.runs);
const repository = join(work, "repository");
const emptyConfig = join(work, "empty.gitconfig");
writeFileSync(emptyConfig, "[maintenance]\n\tauto = false\n[gc]\n\tauto = 0\n");
const gitEnvironment = {
  ...process.env,
  GIT_CONFIG_GLOBAL: emptyConfig,
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_TERMINAL_PROMPT: "0",
  GIT_AUTHOR_NAME: "Measurement Script",
  GIT_AUTHOR_EMAIL: "measure@example.test",
  GIT_COMMITTER_NAME: "Measurement Script",
  GIT_COMMITTER_EMAIL: "measure@example.test",
};
const git = (folder, ...args) => execFileSync("git", args, { cwd: folder, env: gitEnvironment, windowsHide: true }).toString().trim();
const worktree = (number) => (number === 0 ? repository : join(work, `worktree-${number}`));

/** A history with a main line, short topic branches that are merged back, some that stay open (also as remote branches), and tags. */
async function generate(total) {
  mkdirSync(repository);
  git(repository, "init", "-q", "-b", "main");
  const importer = spawn("git", ["fast-import", "--quiet"], { cwd: repository, env: gitEnvironment, stdio: ["pipe", "inherit", "inherit"], windowsHide: true });
  const exited = once(importer, "exit");
  const authors = ["Ada Example", "Grace Example", "Linus Example", "Margaret Example", "Edsger Example"];
  let mark = 0;
  let pending = "";
  const data = (text) => `data ${Buffer.byteLength(text)}\n${text}\n`;
  const commit = (ref, from, merge) => {
    const number = ++mark;
    const author = authors[number % authors.length];
    const who = `${author} <${author.split(" ")[0].toLowerCase()}@example.test> ${1_600_000_000 + number * 600} +0000`;
    pending += `commit ${ref}\nmark :${number}\nauthor ${who}\ncommitter ${who}\n`
      + data(`Change ${number} of the generated history\n\nA body line that says what commit ${number} did, long enough to be like a real one.`);
    if (from) pending += `from :${from}\n`;
    if (merge) pending += `merge :${merge}\n`;
    if (!merge) pending += `M 100644 inline folder-${number % 20}/file-${number % 200}.txt\n${data(`commit ${number}\n`)}`;
    return number;
  };
  const send = async () => {
    if (!importer.stdin.write(pending)) await once(importer.stdin, "drain");
    pending = "";
  };

  let main = commit("refs/heads/main");
  for (let cycle = 1; mark < total; cycle++) {
    for (let i = 0; i < 6; i++) main = commit("refs/heads/main", main);
    const open = cycle % 20 === 0;
    const topic = open ? `refs/heads/topic/${cycle}` : "refs/heads/merged-topic";
    let side = main;
    for (let i = 0; i < 4; i++) side = commit(topic, side);
    for (let i = 0; i < 2; i++) main = commit("refs/heads/main", main);
    if (open) {
      if (cycle % 40 === 0) pending += `reset refs/remotes/origin/topic/${cycle}\nfrom :${side}\n\n`;
    } else {
      main = commit("refs/heads/main", main, side);
    }

    if (cycle % 50 === 0) pending += `tag v${cycle / 50}\nfrom :${main}\ntagger Ada Example <ada@example.test> ${1_600_000_000 + mark * 600} +0000\n${data(`Version ${cycle / 50}`)}`;
    if (cycle % 100 === 50) pending += `reset refs/tags/build-${cycle}\nfrom :${main}\n\n`;
    await send();
  }

  // Without a "from", the reset forgets the branch of the merged topics, so it is not written.
  pending += `reset refs/remotes/origin/main\nfrom :${main}\n\nreset refs/heads/merged-topic\n\n`;
  await send();
  importer.stdin.end();
  const [code] = await exited;
  if (code !== 0) throw new Error(`git fast-import ended with ${code}`);
  git(repository, "remote", "add", "origin", join(work, "no-such-remote"));
  git(repository, "config", "maintenance.auto", "false");
  git(repository, "reset", "-q", "--hard", "main");
  addWorktrees(1, 2);
}

function addWorktrees(first, last) {
  for (let number = first; number <= last; number++) git(repository, "worktree", "add", "-q", "-b", `wt-${number}`, worktree(number), `main~${number * 3}`);
}

/** Starts the backend with a data folder; its git writes one event to the trace file for the start and the end of every command. */
async function startBackend(data, trace) {
  const started = performance.now();
  const child = spawn(executable, ["--no-window", "--data-dir", data], {
    stdio: ["pipe", "pipe", "inherit"],
    windowsHide: true,
    env: { ...gitEnvironment, GIT_TRACE2_EVENT: trace, SWITCHYARD_BELL_TOWER: join(work, "no-bell-tower") },
  });
  const line = await new Promise((done, fail) => {
    createInterface({ input: child.stdout }).once("line", done);
    child.once("exit", (code) => fail(new Error(`switchyard ended with ${code} before printing its address`)));
  });
  const readyMs = performance.now() - started;
  const address = new URL(line);
  const signedIn = await fetch(address, { redirect: "manual" });
  const cookie = signedIn.headers.getSetCookie()[0].split(";")[0];
  const api = async (path, body) => {
    const response = await fetch(`${address.origin}${path}`, body === undefined
      ? { headers: { cookie } }
      : { method: "POST", headers: { cookie, "content-type": "application/json" }, body: JSON.stringify(body) });
    if (!response.ok) throw new Error(`${path} answered ${response.status}: ${await response.text()}`);
    return response.json();
  };
  const stop = async () => {
    if (child.exitCode !== null) return;
    const ended = once(child, "exit");
    child.stdin.end();
    await ended;
  };
  return { child, api, stop, started, readyMs };
}

function events(trace) {
  if (!existsSync(trace)) return [];
  // The last line can be half written.
  return readFileSync(trace, "utf8").split("\n").slice(0, -1).map((line) => JSON.parse(line));
}

const commands = (list, ...words) => list.filter((event) => event.event === "start" && words.every((word) => event.argv.includes(word)));

/** Waits until no git command has started or ended for two seconds, so that nothing that a change started is still running. */
async function settled(trace) {
  for (let size = -1, steady = 0; steady < 8;) {
    await sleep(250);
    const now = existsSync(trace) ? readFileSync(trace).length : 0;
    steady = now === size ? steady + 1 : 0;
    size = now;
  }
}

function memory(pid) {
  if (process.platform === "win32") {
    const script = `$p = Get-Process -Id ${pid}; "$($p.WorkingSet64) $($p.PrivateMemorySize64)"`;
    const [workingSet, privateBytes] = execFileSync("pwsh", ["-NoProfile", "-Command", script], { windowsHide: true }).toString().trim().split(" ").map(Number);
    return { workingSet: workingSet / 2 ** 20, private: privateBytes / 2 ** 20 };
  }

  return { workingSet: Number(execFileSync("ps", ["-o", "rss=", "-p", String(pid)]).toString()) / 1024, private: Number.NaN };
}

async function topSubject(backend, id) {
  return (await backend.api(`/api/repositories/${id}/graph?start=0&count=1`)).rows[0].subject;
}

/** Three worktree tabs with their history loaded, then one commit in the first worktree. */
async function measureCommit(run) {
  const trace = join(work, `trace-commit-${run}.json`);
  const backend = await startBackend(join(work, `data-commit-${run}`), trace);
  try {
    const result = {};
    const ids = [];
    await settled(trace);
    const none = memory(backend.child.pid);
    result["Working set with no tab (MB)"] = none.workingSet;
    result["Private bytes with no tab (MB)"] = none.private;
    for (let number = 0; number <= 2; number++) {
      const { id } = await backend.api("/api/repositories", { path: worktree(number) });
      ids.push(id);
      await topSubject(backend, id);
      if (number === 0) {
        await settled(trace);
        const one = memory(backend.child.pid);
        result["Working set with one tab loaded (MB)"] = one.workingSet;
        result["Private bytes with one tab loaded (MB)"] = one.private;
      }
    }

    await settled(trace);
    const three = memory(backend.child.pid);
    result["Working set with three tabs loaded (MB)"] = three.workingSet;
    result["Private bytes with three tabs loaded (MB)"] = three.private;

    const before = events(trace).length;
    const subject = `measurement ${run} ${Date.now()}`;
    const started = performance.now();
    git(repository, "commit", "--allow-empty", "--no-verify", "-q", "-m", subject);
    result["The git commit itself (ms)"] = performance.now() - started;
    const missing = new Set(ids);
    while (missing.size > 0) {
      for (const id of [...missing]) {
        if ((await topSubject(backend, id)) === subject) missing.delete(id);
      }

      if (performance.now() - started > 120_000) throw new Error("The tabs did not show the commit.");
      if (missing.size > 0) await sleep(10);
    }

    result["From the commit until all three tabs have it (ms)"] = performance.now() - started;
    await settled(trace);
    result["git log runs of the history for the commit"] = commands(events(trace).slice(before), "--date-order").length;
    const after = memory(backend.child.pid);
    result["Working set after the commit (MB)"] = after.workingSet;
    result["Private bytes after the commit (MB)"] = after.private;
    return result;
  } finally {
    await backend.stop();
  }
}

/** A start that restores 15 worktree tabs of the repository. */
async function measureStart(run, data) {
  const trace = join(work, `trace-start-${run}.json`);
  const backend = await startBackend(data, trace);
  try {
    let marked = false;
    while (!marked) {
      const { tabs } = await backend.api("/api/repositories");
      marked = tabs.length === 15 && tabs.every((tab) => tab.changedFiles !== null);
      if (performance.now() - backend.started > 120_000) throw new Error("The tabs did not get their marks.");
      if (!marked) await sleep(20);
    }

    const marksMs = performance.now() - backend.started;
    await settled(trace);
    const all = events(trace);
    const lists = commands(all, "worktree", "list");
    // Every check and every read of a history, and nothing else here, runs one status and one worktree list. The rest is the restore.
    const restore = lists.length - commands(all, "status").length;
    const sessions = new Set(lists.map((event) => event.sid));
    const times = all.filter((event) => event.event === "exit" && sessions.has(event.sid)).map((event) => event.t_abs * 1000);
    return {
      "Start until the tabs are restored (ms)": backend.readyMs,
      "Start until every tab has its mark (ms)": marksMs,
      "worktree list runs of the restore": restore,
      "worktree list runs until the marks are done": lists.length,
      "Time of one worktree list run, mean (ms)": times.reduce((sum, time) => sum + time, 0) / times.length,
    };
  } finally {
    await backend.stop();
  }
}

function print(title, results) {
  console.log(`\n${title}`);
  for (const name of Object.keys(results[0])) {
    const values = results.map((result) => result[name]).sort((a, b) => a - b);
    const median = values[Math.floor(values.length / 2)];
    console.log(`  ${name}: median ${median.toFixed(1)}, min ${values[0].toFixed(1)}, max ${values.at(-1).toFixed(1)}`);
  }
}

try {
  console.log(`Generating a repository of about ${options.commits} commits in ${work} ...`);
  await generate(Number(options.commits));
  console.log(`Commits: ${git(repository, "rev-list", "--count", "--all")}, merges: ${git(repository, "rev-list", "--count", "--merges", "--all")}, `
    + `branches: ${git(repository, "for-each-ref", "refs/heads").split("\n").length}, tags: ${git(repository, "for-each-ref", "refs/tags").split("\n").length}, worktrees: 3.`);
  if (!options["generate-only"]) {
    if (!existsSync(executable)) throw new Error(`Build the release first: ${executable} is missing.`);
    const commits = [];
    for (let run = 1; run <= runs; run++) commits.push(await measureCommit(run));
    print("Three worktree tabs, then one commit", commits);

    addWorktrees(3, 14);
    const data = join(work, "data-start");
    const first = await startBackend(data, join(work, "trace-open.json"));
    try {
      for (let number = 0; number <= 14; number++) await first.api("/api/repositories", { path: worktree(number) });
    } finally {
      await first.stop();
    }

    const starts = [];
    for (let run = 1; run <= runs; run++) starts.push(await measureStart(run, data));
    print("A start with 15 tabs of the repository", starts);
    console.log(`\n${runs} runs. ${process.platform}, git ${git(repository, "version").replace("git version ", "")}.`);
  }
} finally {
  if (!options.keep && !options["generate-only"]) rmSync(work, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
}
