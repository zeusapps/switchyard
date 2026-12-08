import { TestBed } from "@angular/core/testing";
import { signalStore } from "@ngrx/signals";
import { ApiClient, GitStatus } from "../core/api-client";
import { withGitStatus } from "./with-git-status";

const Store = signalStore({ providedIn: "root" }, withGitStatus());

function setup(git: () => Promise<GitStatus>) {
  TestBed.configureTestingModule({ providers: [{ provide: ApiClient, useValue: { git } }] });
  return TestBed.inject(Store);
}

describe("withGitStatus", () => {
  it("records the version when git is found", async () => {
    const store = setup(async () => ({ found: true, version: "2.51.0", problem: null }));

    await store.checkGit();

    expect(store.gitFound()).toBe(true);
    expect(store.gitVersion()).toBe("2.51.0");
  });

  it("works again after git was missing, and shows progress while it checks", async () => {
    const results: GitStatus[] = [
      { found: false, version: null, problem: "not installed" },
      { found: true, version: "2.51.0", problem: null },
    ];
    let release!: () => void;
    const gate = new Promise<void>((done) => (release = done));
    const store = setup(async () => {
      const next = results.shift()!;
      if (next.found) await gate;
      return next;
    });

    await store.checkGit();
    expect(store.gitResult()).toBe("missing");
    expect(store.gitProblem()).toBe("not installed");

    const second = store.checkGit();
    expect(store.gitChecking()).toBe(true);
    expect(store.gitResult()).toBe("missing");
    release();
    await second;

    expect(store.gitChecking()).toBe(false);
    expect(store.gitFound()).toBe(true);
  });

  it("shows a failed check as its own state", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const store = setup(() => Promise.reject(new Error("500")));

    await store.checkGit();

    expect(store.gitResult()).toBe("failed");
    expect(store.gitChecking()).toBe(false);
  });
});
