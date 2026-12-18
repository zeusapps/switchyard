import { TestBed } from "@angular/core/testing";
import { signalStore } from "@ngrx/signals";
import { RepositoryService } from "../core/repository-service";
import { ChangeList, ChangeTarget, FolderEntry } from "../core/repository-types";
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

  describe("All files", () => {
    const entries = (...paths: string[]): FolderEntry[] => paths.map((path) => ({ name: path.slice(path.lastIndexOf("/") + 1), path, type: path.endsWith("/") ? "folder" : "file" }));
    const folderService = (answers: Record<string, FolderEntry[]> = {}) =>
      vi.fn(async (_id: string, _target: ChangeTarget, folder: string, _signal?: AbortSignal) => answers[folder] ?? []);

    it("reads the root and every folder on the way to a change at once, each only once", async () => {
      const folder = folderService();
      const resolvers: (() => void)[] = [];
      const slow = vi.fn((id: string, target: ChangeTarget, path: string, signal?: AbortSignal) => new Promise<FolderEntry[]>((done) => { resolvers.push(() => done([])); void folder(id, target, path, signal); }));
      const { store } = setup({ changes: async () => changeList([changedFile("src/app/a.ts"), changedFile("src/app/b.ts"), changedFile("docs/c.md"), changedFile("top.ts")]), folder: slow });
      await store.loadChanges("a", [commit]);

      const started = store.syncFolders("a");
      expect(slow.mock.calls.map((call) => call[2]).sort()).toEqual(["", "docs", "src", "src/app"]);
      expect(Object.values(store.folders()["a"].reads).every((read) => read.status === "loading")).toBe(true);
      resolvers.forEach((resolve) => resolve());
      await started;
      await store.syncFolders("a");

      expect(slow).toHaveBeenCalledTimes(4);
      expect(Object.values(store.folders()["a"].reads).every((read) => read.status === "ready")).toBe(true);
      expect(store.folders()["a"]).toMatchObject({ group: "files", target: commit });
    });

    it("lists the working folder for the unstaged group of the uncommitted changes", async () => {
      const folder = folderService();
      const { store } = setup({ changes: async () => changeList([changedFile("a/b.ts")]), folder });

      await store.loadChanges("a", workingTree);
      await store.syncFolders("a");

      expect(folder.mock.calls.map((call) => [call[1].kind, call[2]])).toEqual([["unstaged", ""], ["unstaged", "a"]]);
      expect(store.folders()["a"].group).toBe("unstaged");
    });

    it("reads nothing before the changes are read, and a folder is read when it is opened", async () => {
      const folder = folderService({ docs: entries("docs/a.md") });
      let finish: (list: ChangeList) => void = () => undefined;
      const { store } = setup({ changes: () => new Promise<ChangeList>((done) => (finish = done)), folder });
      const loading = store.loadChanges("a", [commit]);

      await store.syncFolders("a");
      expect(folder).not.toHaveBeenCalled();
      finish(changeList([]));
      await loading;
      await store.syncFolders("a");
      await store.loadFolder("a", "docs");
      await store.loadFolder("a", "docs");

      expect(store.folders()["a"].reads["docs"]).toMatchObject({ status: "ready", entries: entries("docs/a.md") });
      expect(folder.mock.calls.filter((call) => call[2] === "docs")).toHaveLength(1);
    });

    it("keeps git's message for a folder that failed, leaves the others alone and reads it again when it is asked for again", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      let fail = true;
      const folder = vi.fn(async (_id: string, _target: ChangeTarget, path: string) => {
        if (path === "bad" && fail) throw new Error("fatal: not a tree object");
        return entries(`${path}/x.ts`);
      });
      const { store } = setup({ changes: async () => changeList([]), folder });
      await store.loadChanges("a", [commit]);
      await store.syncFolders("a");

      await Promise.all([store.loadFolder("a", "bad"), store.loadFolder("a", "good")]);
      expect(store.folders()["a"].reads["bad"]).toMatchObject({ status: "failed", error: "fatal: not a tree object" });
      expect(store.folders()["a"].reads["good"].status).toBe("ready");
      expect(store.folders()["a"].reads[""].status).toBe("ready");

      fail = false;
      await store.loadFolder("a", "bad");
      expect(store.folders()["a"].reads["bad"]).toMatchObject({ status: "ready", error: null });
    });

    it("stops the reads of an older target and throws their answers away when the target changes during a read", async () => {
      const signals: AbortSignal[] = [];
      const resolvers: (() => void)[] = [];
      const folder = vi.fn(
        (_id: string, _target: ChangeTarget, _path: string, signal?: AbortSignal) =>
          new Promise<FolderEntry[]>((done) => {
            signals.push(signal!);
            resolvers.push(() => done(entries("old.ts")));
          }),
      );
      const { store } = setup({ changes: async () => changeList([]), folder });
      await store.loadChanges("a", [commit]);
      const first = store.syncFolders("a");

      await store.loadChanges("a", [other]);
      expect(store.folders()["a"]).toBeUndefined();
      const second = store.syncFolders("a");
      resolvers.forEach((resolve) => resolve());
      await Promise.all([first, second]);

      expect(signals[0].aborted).toBe(true);
      expect(store.folders()["a"].key).toBe(targetKey([other]));
      expect(store.folders()["a"].target).toEqual(other);
      expect(store.folders()["a"].reads[""].entries).toEqual(entries("old.ts"));
      expect(folder.mock.calls.map((call) => call[1])).toEqual([commit, other]);
    });

    it("reads the shown folders again on a refresh, keeping their rows and the opened folders until the answers come", async () => {
      let version = 1;
      const folder = vi.fn(async (_id: string, _target: ChangeTarget, path: string) => entries(`${path ? `${path}/` : ""}file-${version}.ts`));
      const { store } = setup({ changes: async () => changeList([changedFile("src/a.ts")]), folder });
      await store.loadChanges("a", workingTree);
      await store.syncFolders("a");
      store.setFolderCollapsed("a", "unstaged:docs", false);
      await store.loadFolder("a", "docs");
      expect(Object.keys(store.folders()["a"].reads).sort()).toEqual(["", "docs", "src"]);

      version = 2;
      const refreshed = store.loadChanges("a", workingTree, true);
      expect(store.folders()["a"].reads["src"].entries[0].name).toBe("file-1.ts");
      await refreshed;

      expect(store.folders()["a"].reads["src"].entries[0].name).toBe("file-2.ts");
      expect(store.folders()["a"].reads["docs"].entries[0].name).toBe("file-2.ts");
      expect(store.expandedFolders()["a"]).toEqual(["unstaged:docs"]);
    });

    it("reads again only the open folders on a refresh and forgets the closed ones", async () => {
      const folder = folderService();
      const { store } = setup({ changes: async () => changeList([changedFile("src/app/a.ts"), changedFile("docs/b.md")]), folder });
      await store.loadChanges("a", workingTree);
      await store.syncFolders("a");
      store.setFolderCollapsed("a", "unstaged:docs", true);
      store.setFolderCollapsed("a", "unstaged:vendor/x", false);
      await store.loadFolder("a", "vendor");
      await store.loadFolder("a", "vendor/x");
      store.setFolderCollapsed("a", "unstaged:vendor/x", true);
      folder.mockClear();

      await store.loadChanges("a", workingTree, true);

      expect(folder.mock.calls.map((call) => call[2]).sort()).toEqual(["", "src", "src/app"]);
      expect(Object.keys(store.folders()["a"].reads).sort()).toEqual(["", "src", "src/app"]);
    });

    it("never lets an older refresh answer replace a newer one", async () => {
      const pending: { resolve: (entries: FolderEntry[]) => void; signal: AbortSignal }[] = [];
      let first = true;
      const folder = vi.fn((_id: string, _target: ChangeTarget, _path: string, signal?: AbortSignal) => {
        if (first) return Promise.resolve(entries("first.ts"));
        return new Promise<FolderEntry[]>((resolve) => pending.push({ resolve, signal: signal! }));
      });
      const { store } = setup({ changes: async () => changeList([changedFile("a.ts")]), folder });
      await store.loadChanges("a", workingTree);
      await store.syncFolders("a");
      first = false;

      const older = store.loadChanges("a", workingTree, true);
      await vi.waitFor(() => expect(pending).toHaveLength(1));
      const newer = store.loadChanges("a", workingTree, true);
      await vi.waitFor(() => expect(pending).toHaveLength(2));
      pending[1].resolve(entries("newer.ts"));
      await newer;
      pending[0].resolve(entries("older.ts"));
      await older;

      expect(pending[0].signal.aborted).toBe(true);
      expect(store.folders()["a"].reads[""].entries.map((entry) => entry.name)).toEqual(["newer.ts"]);
    });

    it("forgets the folders when All files is left, and keeps the opened ones", async () => {
      const { store } = setup({ changes: async () => changeList([changedFile("a/b.ts")]), folder: folderService() });
      await store.loadChanges("a", [commit]);
      await store.syncFolders("a");
      store.setFolderCollapsed("a", "files:a", false);

      store.forgetFolders("a");

      expect(store.folders()["a"]).toBeUndefined();
      expect(store.expandedFolders()["a"]).toEqual(["files:a"]);
    });

    it("keeps the opened and the closed folders apart and sets both for Expand all and Collapse all", async () => {
      const { store } = setup();

      store.setFolderCollapsed("a", "files:src", false);
      store.setFolderCollapsed("a", "files:docs", true);
      expect([store.collapsedFolders()["a"], store.expandedFolders()["a"]]).toEqual([["files:docs"], ["files:src"]]);
      store.setFolderCollapsed("a", "files:src", true);
      store.setFolderCollapsed("a", "files:docs", false);
      expect([store.collapsedFolders()["a"], store.expandedFolders()["a"]]).toEqual([["files:src"], ["files:docs"]]);

      store.setFoldersCollapsed("a", [], ["files:x"]);
      expect([store.collapsedFolders()["a"], store.expandedFolders()["a"]]).toEqual([[], ["files:x"]]);
    });

    it("forgets the folders and the opened folders with the changes of a tab", async () => {
      const { store } = setup({ changes: async () => changeList([]), folder: folderService() });
      await store.loadChanges("a", [commit]);
      await store.syncFolders("a");
      store.setFolderCollapsed("a", "files:x", false);

      store.clearChanges("a");

      expect([store.folders()["a"], store.expandedFolders()["a"]]).toEqual([undefined, undefined]);
    });

    it("gives the group of the listed files even when it has no changes, for the working folder and for one target", async () => {
      const empty = setup({ changes: async () => changeList([]) });
      await empty.store.loadChanges("a", workingTree);
      await empty.store.loadChanges("b", [commit]);

      expect(groupsOf(empty.store.changes()["a"], true).map((group) => [group.id, group.files.length])).toEqual([["unstaged", 0]]);
      expect(groupsOf(empty.store.changes()["b"], true).map((group) => [group.id, group.files.length])).toEqual([["files", 0]]);
      expect(groupsOf(empty.store.changes()["a"])).toEqual([]);
    });
  });
});
