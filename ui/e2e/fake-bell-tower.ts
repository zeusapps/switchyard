import { chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

/** A session of the stand-in's list, in the shape that `bell-tower list` prints. */
export interface FakeSession {
  client: "claude" | "codex" | "other";
  folder: string;
  name: string;
  activity: "working" | "background work" | "idle" | "unavailable";
  reason?: "Done" | "Question" | "Permission" | "Error";
}

const helperFolder = resolve(__dirname, "../../tests/ZeusApps.Git.Tests.Helper/bin/Release/net10.0");
const helper = "ZeusApps.Git.Tests.Helper";
const executable = (name: string) => (process.platform === "win32" ? `${name}.exe` : name);

/**
 * The stand-in for Bell Tower: the .NET test helper, copied under the name `bell-tower`. The backend of every browser test is told
 * to use this program and no other, so none reaches the user's Bell Tower; until a test installs it, there is no Bell Tower.
 */
export class FakeBellTower {
  readonly folder: string;
  readonly program: string;

  constructor(dataDirectory: string) {
    this.folder = join(dataDirectory, "fake-bell-tower");
    this.program = join(this.folder, executable("bell-tower"));
  }

  install(): void {
    mkdirSync(this.folder, { recursive: true });
    for (const file of readdirSync(helperFolder)) {
      if (!file.startsWith(helper) || file.endsWith(".pdb")) continue;
      const target = join(this.folder, file === executable(helper) ? executable("bell-tower") : file);
      // A copy that is there is left: the backend may be running it.
      if (existsSync(target)) continue;
      copyFileSync(join(helperFolder, file), target);
      if (process.platform !== "win32") chmodSync(target, 0o755);
    }
    this.set([]);
  }

  /** Takes the program away, so that there is no Bell Tower. */
  uninstall(): void {
    rmSync(this.program, { force: true, maxRetries: 10, retryDelay: 100 });
  }

  /** What the next `bell-tower list` prints. */
  set(sessions: readonly FakeSession[]): void {
    const list = sessions.map((session, index) => ({
      key: `${session.client}:${index}`,
      identity: { manualName: session.name, nativeTitle: null, defaultName: "Session" },
      activity: session.activity,
      reason: session.reason ?? null,
      checkout: session.folder,
    }));
    writeFileSync(join(this.folder, "list.json"), JSON.stringify(list));
  }

  /** Empties the list. The program stays, because the backend may be running it. */
  clear(): void {
    rmSync(join(this.folder, "list.json"), { force: true });
  }
}
