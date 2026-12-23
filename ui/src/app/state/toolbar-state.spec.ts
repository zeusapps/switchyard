import type { LocalBranch, References } from "../core/repository-types";
import { toolbarState } from "./toolbar-state";

const branch = (overrides: Partial<LocalBranch> = {}): LocalBranch => ({
  name: "main", targetHash: "a".repeat(40), isHead: true, upstream: "origin/main", ahead: 2, behind: 1, upstreamGone: false, ...overrides,
});
const refs = (overrides: Partial<References> = {}): References => ({
  version: 1,
  head: { hash: "a".repeat(40), branch: "main" },
  local: [branch()],
  remotes: [{ name: "origin", branches: [] }],
  tags: [],
  stashes: [],
  worktrees: [],
  brokenReferences: [],
  ...overrides,
});
const status = { modified: 1, added: 0, deleted: 0, hasChanges: true };
const state = (references: References | undefined, extra: { running?: Parameters<typeof toolbarState>[0]["running"] } = {}) =>
  toolbarState({ references, status, running: extra.running ?? null, writing: [] });

describe("toolbarState", () => {
  it("shows how many commits the branch is behind and ahead", () => {
    const result = state(refs());
    expect(result.behind).toBe(1);
    expect(result.ahead).toBe(2);
    expect(result.buttons.pull.enabled && result.buttons.push.enabled).toBe(true);
  });

  it("disables Pull and Push with the reason when HEAD is detached", () => {
    const result = state(refs({ head: { hash: "a".repeat(40), branch: null } }));
    expect(result.buttons.pull).toMatchObject({ enabled: false, reason: "No branch is checked out." });
    expect(result.buttons.push).toMatchObject({ enabled: false, reason: "No branch is checked out." });
  });

  it("says that Pull needs an upstream, and that a gone upstream cannot be pulled", () => {
    expect(state(refs({ local: [branch({ upstream: null })] })).buttons.pull.reason).toBe("The branch has no upstream.");
    const gone = state(refs({ local: [branch({ upstreamGone: true })] }));
    expect(gone.buttons.pull.enabled).toBe(false);
    expect(gone.behind).toBeNull();
  });

  it("allows the first push of a branch without an upstream", () => {
    expect(state(refs({ local: [branch({ upstream: null })] })).buttons.push.enabled).toBe(true);
  });

  it("leaves Fetch and Push off without a remote", () => {
    const result = state(refs({ remotes: [] }));
    expect(result.buttons.fetch.reason).toBe("This repository has no remote.");
    expect(result.buttons.push.enabled).toBe(false);
  });

  it("disables Branch, Pull, Push and Pop before the first commit but keeps Fetch", () => {
    const result = state(refs({ head: { hash: null, branch: "main" }, local: [] }));
    for (const key of ["branch", "pull", "push", "pop"] as const) expect(result.buttons[key].enabled).toBe(false);
    expect(result.buttons.fetch.enabled).toBe(true);
  });

  it("enables Stash only with changes and Pop only with a stash", () => {
    expect(state(refs()).buttons.pop.reason).toBe("There is no stash to pop.");
    expect(toolbarState({ references: refs(), status: { ...status, hasChanges: false }, running: null, writing: [] }).buttons.stash.enabled).toBe(false);
    expect(state(refs({ stashes: [{ name: "stash@{0}", hash: "b".repeat(40), baseHash: null, time: "", message: "m" }] })).buttons.pop.enabled).toBe(true);
  });

  it("shows the working state and keeps the writing buttons usable while the network works", () => {
    const result = toolbarState({ references: refs(), status, running: "push", writing: [] });
    expect(result.buttons.push.working).toBe(true);
    expect(result.buttons.fetch.enabled).toBe(false);
    expect(result.buttons.branch.enabled && result.buttons.stash.enabled).toBe(true);
    expect(toolbarState({ references: refs(), status, running: null, writing: ["stash"] }).buttons.stash.working).toBe(true);
  });

  it("keeps Update all branches with a detached HEAD, and off without a remote, without a commit and while the network works", () => {
    expect(state(refs({ head: { hash: "a".repeat(40), branch: null } })).buttons.updateAll.enabled).toBe(true);
    expect(state(refs({ remotes: [] })).buttons.updateAll.enabled).toBe(false);
    expect(state(refs({ head: { hash: null, branch: "main" }, local: [] })).buttons.updateAll.enabled).toBe(false);
    expect(state(refs(), { running: "fetch" }).buttons.updateAll.enabled).toBe(false);
  });

  it("is off while the references are read", () => {
    expect(state(undefined).buttons.fetch.enabled).toBe(false);
  });
});
