import { TestBed } from "@angular/core/testing";
import { signalStore } from "@ngrx/signals";
import { RepositoryService } from "../core/repository-service";
import { ChangeList, ChangeTarget } from "../core/repository-types";
import { FakeService, changeList, changedFile, fakeService } from "./fake-repository-service";
import { groupsOf, targetKey, withChanges } from "./with-changes";

const Store = signalStore({ providedIn: "root" }, withChanges());

function setup(overrides: Partial<FakeService> = {}) {
  const service = fakeService(overrides);
  TestBed.configureTestingModule({ providers: [{ provide: RepositoryService, useValue: service }] });
  return { store: TestBed.inject(Store), service };
}

const commit: ChangeTarget = { kind: "commit", hash: "a".repeat(40) };
const other: ChangeTarget = { kind: "commit", hash: "b".repeat(40) };
const workingTree: ChangeTarget[] = [{ kind: "unstaged" }, { kind: "staged" }];

describe("withChanges", () => {
  it("reads the files of a target and keeps them for the tab", async () => {
    const list = changeList([changedFile("a.ts", { added: 3, removed: 1 })]);
    const changes = vi.fn(async () => list);
    const { store } = setup({ changes });

    await store.loadChanges("a", [commit]);

    expect(changes).toHaveBeenCalledWith("a", commit, expect.any(AbortSignal));
    expect(store.changes()["a"].parts[0]).toMatchObject({ status: "ready", list });
    expect(groupsOf(store.changes()["a"])).toMatchObject([{ id: "files", title: null, added: 3, removed: 1 }]);
  });

  it("does not read the same commit again, but reads again when asked or after a failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    let fail = true;
    const changes = vi.fn(async () => (fail ? Promise.reject(new Error("fatal: bad object")) : changeList([])));
    const { store } = setup({ changes });

    await store.loadChanges("a", [commit]);
    expect(store.changes()["a"].parts[0]).toMatchObject({ status: "failed", error: "fatal: bad object" });
    fail = false;
    await store.loadChanges("a", [commit]);
    await store.loadChanges("a", [commit]);
    expect(changes).toHaveBeenCalledTimes(2);

    await store.loadChanges("a", [commit], true);
    expect(changes).toHaveBeenCalledTimes(3);
  });

  it("throws away the answer for an older target and stops its request", async () => {
    const signals: AbortSignal[] = [];
    const resolvers: ((list: ChangeList) => void)[] = [];
    const changes = vi.fn(
      (_id: string, _target: ChangeTarget, signal?: AbortSignal) =>
        new Promise<ChangeList>((done) => {
          signals.push(signal!);
          resolvers.push(done);
        }),
    );
    const { store } = setup({ changes });

    const first = store.loadChanges("a", [commit]);
    const second = store.loadChanges("a", [other]);
    resolvers[0](changeList([changedFile("old.ts")]));
    resolvers[1](changeList([changedFile("new.ts")]));
    await Promise.all([first, second]);

    expect(signals[0].aborted).toBe(true);
    expect(signals[1].aborted).toBe(false);
    expect(store.changes()["a"].key).toBe(targetKey([other]));
    expect(groupsOf(store.changes()["a"])[0].files.map((file) => file.path)).toEqual(["new.ts"]);
  });

  it("forgets the chosen file and the collapsed folders when the target changes", async () => {
    const { store } = setup();
    await store.loadChanges("a", [commit]);
    store.chooseFile("a", { group: "files", target: commit, path: "a.ts", oldPath: null, status: "modified", untracked: false, conflicted: false });
    store.setFolderCollapsed("a", "files:src", true);
    store.setFolderCollapsed("a", "files:src", true);
    expect(store.collapsedFolders()["a"]).toEqual(["files:src"]);
    expect(store.chosen()["a"].path).toBe("a.ts");

    await store.loadChanges("a", [commit]);
    expect(store.chosen()["a"]).toBeDefined();
    await store.loadChanges("a", [other]);

    expect(store.chosen()["a"]).toBeUndefined();
    expect(store.collapsedFolders()["a"]).toBeUndefined();
    store.setFolderCollapsed("a", "files:src", false);
    expect(store.collapsedFolders()["a"]).toBeUndefined();
  });

  it("groups the working tree as conflicted, unstaged and staged, leaves out an empty group and keeps a file that is in two", async () => {
    const changes = vi.fn(async (_id: string, target: ChangeTarget) =>
      target.kind === "unstaged"
        ? changeList([changedFile("both.ts"), changedFile("new.ts", { status: "added", untracked: true }), changedFile("clash.ts", { conflicted: true, added: null, removed: null })])
        : changeList([changedFile("both.ts", { added: 4, removed: 0 })]),
    );
    const { store } = setup({ changes });

    await store.loadChanges("a", workingTree);

    const groups = groupsOf(store.changes()["a"]);
    expect(groups.map((group) => [group.id, group.title, group.files.map((file) => file.path)])).toEqual([
      ["conflicted", "Conflicted", ["clash.ts"]],
      ["unstaged", "Unstaged", ["both.ts", "new.ts"]],
      ["staged", "Staged", ["both.ts"]],
    ]);
    expect(groups[2]).toMatchObject({ target: { kind: "staged" }, added: 4 });
  });

  it("gives no group for a commit that changed no files", async () => {
    const { store } = setup({ changes: async () => changeList([]) });

    await store.loadChanges("a", [commit]);

    expect(groupsOf(store.changes()["a"])).toEqual([]);
  });

  it("gives no group for a working tree without changes", async () => {
    const { store } = setup({ changes: async () => changeList([]) });

    await store.loadChanges("a", workingTree);

    expect(groupsOf(store.changes()["a"])).toEqual([]);
  });

  it("clears a tab's lists", async () => {
    const { store } = setup();
    await store.loadChanges("a", [commit]);

    store.clearChanges("a");

    expect(store.changes()["a"]).toBeUndefined();
  });
});
