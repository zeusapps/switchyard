import { chmodSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { delimiter, join, resolve } from "node:path";

/** What a fake client does. Every field is optional; a missing one is the default of a client that works. */
export interface FakeClient {
  signedIn?: boolean;
  answer?: string;
  delayMs?: number;
  fail?: boolean;
  /** The client reports that it used a tool, so the app has to discard the draft. */
  toolUse?: boolean;
}

export type FakeControl = Partial<Record<"claude" | "codex", FakeClient>>;

const script = resolve(__dirname, "fake-client.mjs");

/**
 * Fake `claude` and `codex` programs for the backend of the browser tests. The backend looks for them on its PATH like the real ones, and
 * the folder comes first, so a test never starts a real client. Nothing of this is in the shipped app.
 */
export class FakeClients {
  readonly folder: string;

  constructor(dataDirectory: string) {
    this.folder = join(dataDirectory, "fake-clients");
    mkdirSync(this.folder, { recursive: true });
    for (const name of ["claude", "codex"]) {
      if (process.platform === "win32") writeFileSync(join(this.folder, `${name}.cmd`), `@echo off\r\nnode "${script}" ${name} %*\r\n`);
      else {
        const launcher = join(this.folder, name);
        writeFileSync(launcher, `#!/bin/sh\nexec node "${script}" ${name} "$@"\n`);
        chmodSync(launcher, 0o755);
      }
    }
    this.set({});
  }

  /** The environment for the backend: the fake folder first on PATH, and where the fakes read what to do. */
  environment(base: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
    const key = Object.keys(base).find((name) => name.toLowerCase() === "path") ?? "PATH";
    return { ...base, [key]: `${this.folder}${delimiter}${base[key] ?? ""}`, FAKE_CLIENT_DIR: this.folder };
  }

  /** Replaces what the fakes do, and forgets what they were given before. The backend remembers sign-in states until it is asked to look again (`/api/draft/clients?refresh=true`). */
  set(control: FakeControl): void {
    for (const name of ["claude", "codex"]) {
      rmSync(join(this.folder, `input-${name}.txt`), { force: true });
      rmSync(join(this.folder, `arguments-${name}.txt`), { force: true });
    }
    writeFileSync(join(this.folder, "control.json"), JSON.stringify(control));
  }

  /** The prompt and diff that a fake client was given on standard input, or null before it drafted. */
  input(name: "claude" | "codex"): string | null {
    try {
      return readFileSync(join(this.folder, `input-${name}.txt`), "utf8");
    } catch {
      return null;
    }
  }

  /** The command line that a fake client was started with, one argument per line, or null before it drafted. */
  arguments(name: "claude" | "codex"): string | null {
    try {
      return readFileSync(join(this.folder, `arguments-${name}.txt`), "utf8");
    } catch {
      return null;
    }
  }
}
