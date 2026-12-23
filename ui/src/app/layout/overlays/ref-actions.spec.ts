import { TestBed } from "@angular/core/testing";
import { AppStore } from "../../state/app.store";
import type { Confirmation } from "../../state/with-overlay";
import { RefActions, splitRemoteBranch, stashMessage } from "./ref-actions";

function setup(refs: unknown, files: string[] | null = []) {
  const store = {
    activeId: () => "tab",
    references: () => ({ tab: refs }),
    askConfirmation: vi.fn<(confirmation: Confirmation) => void>(),
    askPrompt: vi.fn(),
    startSync: vi.fn(),
    readStashFiles: vi.fn(async () => files),
    stashAction: vi.fn(),
    checkoutBranch: vi.fn(async () => true),
    checkoutRemoteBranch: vi.fn(async () => true),
    createBranch: vi.fn(async () => true),
    showWorktree: vi.fn(),
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
  return { store, actions: TestBed.inject(RefActions) };
}

const branch = (name: string, extra: object = {}) => ({ name, isHead: false, upstream: null, otherUpstream: null, targetHash: "h", ...extra });

describe("the push question for a branch that tracks a branch of another name", () => {
  const refs = (other: boolean, remoteBranches: string[] = []) => ({
    local: [branch("feature/x", { isHead: true, upstream: "origin/develop", otherUpstream: other ? "origin/develop" : null, otherUpstreamRemote: other ? "origin" : null })],
    remotes: [{ name: "origin", branches: remoteBranches.map((name) => ({ name, fullName: `origin/${name}`, targetHash: "h" })) }],
  });

  it("asks first; the same-named branch confirms, the tracked one sits beside it, and each sends its own request with the upstream shown", () => {
    const { store, actions } = setup(refs(true));
    actions.push();
    expect(store.startSync).not.toHaveBeenCalled();
    const question = store.askConfirmation.mock.calls[0][0];
    expect(question.title).toBe("Push to a branch of another name?");
    expect(question.lines[0]).toBe("feature/x tracks origin/develop, a branch of another name.");
    expect(question.confirm).toBe("Push to new origin/feature/x");
    expect(question.alternate?.label).toBe("Push to origin/develop");
    question.run();
    expect(store.startSync).toHaveBeenLastCalledWith("tab", { kind: "push", newBranch: true, upstream: "origin/develop" });
    question.alternate!.run();
    expect(store.startSync).toHaveBeenLastCalledWith("tab", { kind: "push", upstream: "origin/develop" });
  });

  it("calls a branch of that name that exists by its name and says that the push updates it", () => {
    const { store, actions } = setup(refs(true, ["feature/x"]));
    actions.push();
    const question = store.askConfirmation.mock.calls[0][0];
    expect(question.confirm).toBe("Push to origin/feature/x");
    expect(question.lines[1]).toContain("origin/feature/x exists");
  });

  it("pushes at once, with the upstream it shows, when the upstream has the branch's own name", () => {
    const { store, actions } = setup(refs(false));
    actions.push();
    expect(store.askConfirmation).not.toHaveBeenCalled();
    expect(store.startSync).toHaveBeenCalledWith("tab", { kind: "push", upstream: "origin/develop" });
  });
});

describe("the force push after a rejected push", () => {
  it("goes to the new branch that was pushed, and its question's request says so", () => {
    const { store, actions } = setup({ local: [branch("feature/x", { isHead: true, upstream: "origin/develop" })], remotes: [{ name: "origin", branches: [] }] });
    actions.prepareForcePush("origin/feature/x", true);
    expect(store.startSync).toHaveBeenLastCalledWith("tab", { kind: "prepareForcePush", newBranch: true });
    actions.askForcePush({ remoteBranch: "origin/feature/x", remoteHash: "r", lostCount: 0, lostSubjects: [], newBranch: true });
    const question = store.askConfirmation.mock.calls[0][0];
    expect(question.title).toBe("Force push to origin/feature/x?");
    question.run();
    expect(store.startSync).toHaveBeenLastCalledWith("tab", { kind: "forcePush", lease: "r", target: "origin/feature/x", newBranch: true });
  });
});

describe("checking out a branch that another worktree holds", () => {
  const holder = { path: "C:/work/app-held", name: "app-held", head: "h", branch: "held", missing: false, isCurrent: false, tabId: null };
  const refs = (tree: object = {}, upstream = "origin/held") => ({
    local: [branch("main", { isHead: true }), branch("held", { upstream }), branch("free")],
    remotes: [{ name: "origin", branches: [{ name: "held", fullName: "origin/held", targetHash: "h" }] }],
    worktrees: [{ path: "C:/work/app", name: "app", head: "h", branch: "main", missing: false, isCurrent: true, tabId: "tab" }, { ...holder, ...tree }],
  });

  it.each([["local", "held"], ["remote-branch", "origin/held"]] as const)("asks instead of checking out a %s named %s, and opens that worktree", (kind, name) => {
    const { store, actions } = setup(refs());
    actions.checkout(kind, name, "h");
    expect(store.checkoutBranch).not.toHaveBeenCalled();
    expect(store.checkoutRemoteBranch).not.toHaveBeenCalled();
    const question = store.askConfirmation.mock.calls[0][0];
    expect(question.title).toBe("held is checked out in another worktree");
    expect(question.lines[0]).toContain("app-held");
    expect(question.confirm).toBe("Open worktree");
    expect(store.showWorktree).not.toHaveBeenCalled();
    question.run();
    expect(store.showWorktree).toHaveBeenCalledWith(holder);
  });

  it("leaves git to answer when the worktree's folder is missing", () => {
    const { store, actions } = setup(refs({ missing: true }));
    actions.checkout("local", "held", "h");
    expect(store.askConfirmation).not.toHaveBeenCalled();
    expect(store.checkoutBranch).toHaveBeenCalledWith("tab", "held", "h");
  });

  it("checks out a branch that no worktree holds, and leaves a local branch that tracks something else to the backend", () => {
    const { store, actions } = setup(refs({}, "origin/other"));
    actions.checkout("local", "free", "h");
    actions.checkout("remote-branch", "origin/held", "h");
    expect(store.askConfirmation).not.toHaveBeenCalled();
    expect(store.checkoutBranch).toHaveBeenCalledWith("tab", "free", "h");
    expect(store.checkoutRemoteBranch).toHaveBeenCalledWith("tab", "origin/held", "h", "held");
  });
});

describe("the drop question's file list", () => {
  const stash = { name: "stash@{0}", hash: "s", baseHash: null, time: "", message: "On main: work" };
  const files = (count: number) => Array.from({ length: count }, (_, index) => `f${index}.txt`);

  it.each([
    [10, 10, ["These 10 files will be lost."]],
    [11, 11, ["These 11 files will be lost."]],
  ])("lists at most ten files and counts the rest (%i files)", async (count, _, after) => {
    const { store, actions } = setup({ local: [], remotes: [] }, files(count));
    await actions.dropStash(stash);
    const question = store.askConfirmation.mock.calls[0][0];
    expect(question.items).toEqual(count === 10 ? files(10) : [...files(10), "and 1 more"]);
    expect(question.after).toEqual(after);
  });
});

describe("splitRemoteBranch", () => {
  it("takes the longest remote name", () => {
    expect(splitRemoteBranch({ local: [], remotes: [{ name: "team", branches: [] }, { name: "team/x", branches: [] }] } as never, "team/x/develop")).toEqual({ remote: "team/x", branch: "develop" });
  });
});

describe("the drop question", () => {
  const stash = { name: "stash@{0}", hash: "s", baseHash: null, time: "", message: "WIP on test: 241545d Put the public repository on hold" };

  it("shows the stash's message without its name and hash and says that one file will be lost", async () => {
    const { store, actions } = setup({}, ["a.txt"]);
    await actions.dropStash(stash);
    const question = store.askConfirmation.mock.calls[0][0];
    expect(question.title).toBe("Drop this stash?");
    expect(question.lines).toEqual(["WIP on test: Put the public repository on hold"]);
    expect(question.items).toEqual(["a.txt"]);
    expect(question.after).toEqual(["This file will be lost."]);
  });

  it("keeps the message of a stash that was made with one", () => {
    expect(stashMessage("On main: before the merge")).toBe("On main: before the merge");
    expect(stashMessage("On main: deadbeef fix")).toBe("On main: deadbeef fix");
  });
});

describe("a checkout of a remote branch", () => {
  it("passes the local name from the sidebar's own listing", () => {
    const { store, actions } = setup({ local: [], remotes: [{ name: "origin", branches: [{ name: "feature/x", fullName: "origin/feature/x", targetHash: "h" }] }] });
    actions.checkout("remote-branch", "origin/feature/x", "h");
    expect(store.checkoutRemoteBranch).toHaveBeenCalledWith("tab", "origin/feature/x", "h", "feature/x");
  });
});

describe("the prompt of a stash with a message", () => {
  it("can draft its message from the changes of the tab", () => {
    const { store, actions } = setup({});

    actions.stashWithMessage();

    const prompt = store.askPrompt.mock.calls[0][0] as { title: string; draft?: { id: string }; name?: { optional?: boolean } };
    expect(prompt.title).toBe("Stash with a message");
    expect(prompt.draft).toEqual({ id: "tab" });
    expect(prompt.name?.optional).toBe(true);
  });
});

describe("network work for a branch that is not checked out", () => {
  const refs = {
    local: [branch("main", { isHead: true, upstream: "origin/main" }), branch("feature", { upstream: "origin/feature" }), branch("fresh")],
    remotes: [{ name: "origin", branches: [] }], worktrees: [],
  };
  const feature = { branch: "feature", hash: "h", upstream: "origin/feature" };

  it("names the branch with what was shown of it in Pull, Push, the check before a force push and the force push", () => {
    const { store, actions } = setup(refs);
    actions.pull("feature");
    expect(store.startSync).toHaveBeenLastCalledWith("tab", { kind: "pull", ...feature });
    actions.pull("main");
    expect(store.startSync).toHaveBeenLastCalledWith("tab", { kind: "pull" });
    actions.push("feature");
    expect(store.startSync).toHaveBeenLastCalledWith("tab", { kind: "push", ...feature });
    actions.push("fresh");
    expect(store.startSync).toHaveBeenLastCalledWith("tab", { kind: "push", branch: "fresh", hash: "h", upstream: "" });
    actions.prepareForcePush("origin/feature", false, "feature");
    expect(store.startSync).toHaveBeenLastCalledWith("tab", { kind: "prepareForcePush", ...feature });
    actions.askForcePush({ remoteBranch: "origin/feature", remoteHash: "r", lostCount: 0, lostSubjects: [], newBranch: false, named: feature });
    const question = store.askConfirmation.mock.calls[0][0];
    expect(question.title).toBe("Force push feature to origin/feature?");
    question.run();
    expect(store.startSync).toHaveBeenLastCalledWith("tab", { kind: "forcePush", ...feature, lease: "r", target: "origin/feature" });
  });

  it("checks out and then pulls, and pulls nothing when the checkout fails", async () => {
    const { store, actions } = setup(refs);
    store.checkoutBranch.mockResolvedValueOnce(false);
    await actions.checkoutAndPull("feature", "h");
    expect(store.startSync).not.toHaveBeenCalled();
    await actions.checkoutAndPull("feature", "h");
    expect(store.startSync).toHaveBeenCalledExactlyOnceWith("tab", { kind: "pull" });
  });
});
