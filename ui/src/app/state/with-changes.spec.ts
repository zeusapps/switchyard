import { TestBed } from "@angular/core/testing";
import { signalStore, signalStoreFeature } from "@ngrx/signals";
import { RepositoryService } from "../core/repository-service";
import { ChangeList, ChangeTarget, FolderEntry } from "../core/repository-types";
import { FakeService, changeList, changedFile, fakeService } from "./fake-repository-service";
import { WriteError } from "../core/repository-service";
import { groupsOf, targetKey, withChanges } from "./with-changes";
import { messageOf, pathsOf, splitMessage, withWrites } from "./with-writes";

const Store = signalStore({ providedIn: "root" }, signalStoreFeature(withChanges(), withWrites()));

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

    it("reads the folders the user opened again on return, with the root and the changed folders, and leaves the closed ones unread", async () => {
      const folder = folderService();
      const { store } = setup({ changes: async () => changeList([changedFile("src/a.ts"), changedFile("kept/b.ts")]), folder });
      await store.loadChanges("a", [commit]);
      await store.syncFolders("a");
      store.setFolderCollapsed("a", "files:docs/guides", false);
      store.setFolderCollapsed("a", "files:kept", true);
      store.forgetFolders("a");
      folder.mockClear();

      await store.syncFolders("a");

      expect(folder.mock.calls.map((call) => call[2]).sort()).toEqual(["", "docs", "docs/guides", "src"]);
      expect(Object.keys(store.folders()["a"].reads).sort()).toEqual(["", "docs", "docs/guides", "src"]);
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

  describe("links", () => {
    const link = { path: "docs", target: "C:/shared", missing: false, folder: true };
    const entry = (path: string, type: FolderEntry["type"]): FolderEntry => ({ path, name: path.slice(path.lastIndexOf("/") + 1), type });

    async function listed(overrides: Partial<FakeService>) {
      const made = setup({ changes: async () => changeList([]), folder: async () => [], ...overrides });
      await made.store.loadChanges("a", workingTree);
      await made.store.syncFolders("a");
      await made.store.setLinks("a", [link]);
      return made;
    }

    it("reads nothing behind a link until it is opened, reads it again on each opening, and the open folders with the links", async () => {
      const linkFolder = vi.fn(async (_id: string, _link: string, folder: string) => (folder ? [] : [entry("docs/deep", "folder")]));
      const { store } = await listed({ linkFolder });
      expect(linkFolder).not.toHaveBeenCalled();

      store.setFolderCollapsed("a", "unstaged:docs", false);
      await store.loadFolder("a", "docs");
      store.setFolderCollapsed("a", "unstaged:docs/deep", false);
      await store.loadFolder("a", "docs/deep");
      await store.loadFolder("a", "docs");
      expect(linkFolder.mock.calls.map((call) => call[2])).toEqual(["", "deep", "", "deep"]);

      await store.setLinks("a", [link]);
      expect(linkFolder.mock.calls.slice(4).map((call) => call[2])).toEqual(["", "deep"]);
    });

    it("reads behind a link that has changes without being opened", async () => {
      const linkFolder = vi.fn(async () => []);
      await listed({ linkFolder, changes: async () => changeList([changedFile("docs/plan.md")]) });

      expect(linkFolder).toHaveBeenCalledWith("a", "docs", "", expect.any(AbortSignal));
    });

    const changedBehind = (folders: number) => async () => changeList(Array.from({ length: folders }, (_, at) => changedFile(`docs/d${at}/f.txt`)));

    it("starts a link with a few changed folders open", async () => {
      const linkFolder = vi.fn(async () => []);
      // The link itself is one of the folders with changes.
      await listed({ linkFolder, changes: changedBehind(9) });
      expect(linkFolder).toHaveBeenCalledTimes(10);
    });

    it("starts a link with very many changed folders closed, and reads it when the user opens it", async () => {
      const linkFolder = vi.fn(async () => []);
      const { store } = await listed({ linkFolder, changes: changedBehind(10) });
      expect(linkFolder).not.toHaveBeenCalled();
      store.setFolderCollapsed("a", "unstaged:docs", false);
      await store.loadFolder("a", "docs");
      expect(linkFolder).toHaveBeenCalledTimes(11);
    });

    it("reads only the root until the links are known when very many folders have changes", async () => {
      const folder = vi.fn(async () => []);
      const files = Array.from({ length: 11 }, (_, at) => changedFile(`d${at}/f.txt`));
      const { store } = setup({ changes: async () => changeList(files), folder, linkFolder: async () => [] });
      await store.loadChanges("a", workingTree);
      await store.syncFolders("a");
      expect(folder.mock.calls.map((call) => (call as unknown[])[2])).toEqual([""]);

      await store.setLinks("a", []);
      expect(folder.mock.calls).toHaveLength(12);
    });

    it("shows the links of the checked-out commit only while the listing is told to", async () => {
      const linkFolder = vi.fn(async () => [entry("docs/plan.md", "file")]);
      const folder = vi.fn(async () => []);
      const { store } = setup({ changes: async () => changeList([]), folder, linkFolder });
      await store.loadChanges("a", [commit]);
      await store.syncFolders("a", true);
      await store.setLinks("a", [link]);
      store.setFolderCollapsed("a", "files:docs", false);
      await store.loadFolder("a", "docs");
      expect(store.folders()["a"].reads["docs"].entries).toHaveLength(1);

      await store.syncFolders("a", false);
      expect(store.folders()["a"].reads["docs"]?.entries ?? []).toEqual([]);

      await store.syncFolders("a", true);
      expect(store.folders()["a"].reads["docs"].entries).toHaveLength(1);
    });

    it("forgets what was read behind a link whose target is gone", async () => {
      const { store } = await listed({ linkFolder: async () => [entry("docs/plan.md", "file")] });
      store.setFolderCollapsed("a", "unstaged:docs", false);
      await store.loadFolder("a", "docs");
      expect(store.folders()["a"].reads["docs"].entries).toHaveLength(1);

      await store.setLinks("a", [{ ...link, missing: true, folder: false }]);

      expect(store.folders()["a"].reads["docs"]?.entries ?? []).toEqual([]);
    });

    it("does not read the open folders of a link again when its target is gone", async () => {
      const linkFolder = vi.fn(async (_id: string, _link: string, folder: string) => (folder ? [] : [entry("docs/sub", "folder")]));
      const folder = vi.fn(async () => []);
      const { store } = await listed({ linkFolder, folder });
      store.setFolderCollapsed("a", "unstaged:docs", false);
      await store.loadFolder("a", "docs");
      store.setFolderCollapsed("a", "unstaged:docs/sub", false);
      await store.loadFolder("a", "docs/sub");
      folder.mockClear();

      await store.setLinks("a", [{ ...link, missing: true, folder: false }]);
      await store.loadChanges("a", workingTree, true);
      await store.syncFolders("a");

      expect(Object.keys(store.folders()["a"].reads).filter((path) => path.startsWith("docs"))).toEqual([]);
      expect(folder.mock.calls.map((call) => (call as unknown[])[2])).not.toContain("docs");
      expect(folder.mock.calls.map((call) => (call as unknown[])[2])).not.toContain("docs/sub");
    });

    it("ends the reads behind links when a newer refresh or a newer read of the links starts", async () => {
      const signals: AbortSignal[] = [];
      let hold = false;
      const linkFolder = vi.fn((_id: string, _link: string, _folder: string, signal?: AbortSignal) => {
        signals.push(signal!);
        return hold ? new Promise<FolderEntry[]>(() => undefined) : Promise.resolve([]);
      });
      const { store } = await listed({ linkFolder, changes: async () => changeList([changedFile("docs/plan.md")]) });
      hold = true;
      signals.length = 0;

      void store.setLinks("a", [link]);
      void store.setLinks("a", [link]);
      expect(signals.map((signal) => signal.aborted)).toEqual([true, false]);
      await store.loadChanges("a", workingTree, true);
      expect(signals[1].aborted).toBe(true);

      const given = new AbortController();
      void store.setLinks("a", [link], given.signal);
      given.abort();
      expect(signals[2].aborted).toBe(true);
    });

    it("counts the complete reads of the changes of a target", async () => {
      const { store } = setup({ changes: async () => changeList([]) });
      await store.loadChanges("a", workingTree);
      expect(store.changesRead()["a"]).toBe(1);
      await store.loadChanges("a", workingTree, true);
      expect(store.changesRead()["a"]).toBe(2);
      const loading = store.loadChanges("a", [commit]);
      expect(store.changesRead()["a"]).toBeUndefined();
      await loading;
      expect(store.changesRead()["a"]).toBe(1);
    });

    it("numbers each complete read by its place among the reads that began", async () => {
      const { store } = setup({ changes: async () => changeList([]) });
      await store.loadChanges("a", workingTree);
      const older = store.loadChanges("a", workingTree, true);
      expect([store.changesBegun()["a"], store.changesRead()["a"]]).toEqual([2, 1]);
      const newer = store.loadChanges("a", workingTree, true);
      await Promise.all([older, newer]);
      expect([store.changesBegun()["a"], store.changesRead()["a"]]).toEqual([3, 3]);
    });
  });

  it("reads the uncommitted changes beside a selected commit, and gives the shown lists only while they are current", async () => {
    const changes = vi.fn(async () => changeList([changedFile("a.ts")]));
    const { store } = setup({ changes });
    await store.loadChanges("a", [commit]);
    const shown = store.changes()["a"];

    expect(store.shownWorkingChanges("a")).toBeNull();
    expect(groupsOf(await store.readWorkingChanges("a")).map((group) => group.id)).toEqual(["unstaged", "staged"]);
    expect(store.changes()["a"]).toBe(shown);

    await store.loadChanges("a", workingTree);
    expect(store.shownWorkingChanges("a")).toBe(store.changes()["a"]);
    const reread = store.loadChanges("a", workingTree, true);
    expect(store.shownWorkingChanges("a")).toBeNull();
    await reread;
  });

  describe("writes", () => {
    const unstaged = (path: string, oldPath: string | null = null) => ({ path, oldPath, group: "unstaged" as const });

    it("sends the paths of the entries, both paths of a renamed one once, and leaves the lists to the notice of the write", async () => {
      const writeFiles = vi.fn(async () => undefined);
      const changes = vi.fn(async () => changeList([]));
      const { store } = setup({ writeFiles, changes });
      await store.loadChanges("a", workingTree);
      changes.mockClear();

      const done = await store.writeFiles("a", "stage", [unstaged("new.txt", "old.txt"), unstaged("other.txt", "old.txt")], "unstaged");

      expect(done).toBe(true);
      expect(writeFiles).toHaveBeenCalledWith("a", "stage", ["new.txt", "old.txt", "other.txt"]);
      expect(changes).not.toHaveBeenCalled();
      expect(store.writes()["a"]).toEqual({ pending: [], message: null });
    });

    it("marks the entries as working while the write runs", async () => {
      let finish!: () => void;
      const writeFiles = vi.fn(() => new Promise<void>((done) => (finish = done)));
      const { store } = setup({ writeFiles });

      const running = store.writeFiles("a", "discard", [unstaged("a.txt"), unstaged("b.txt")], "unstaged");
      expect(store.writes()["a"].pending).toEqual(["unstaged:a.txt", "unstaged:b.txt"]);
      finish();
      await running;

      expect(store.writes()["a"].pending).toEqual([]);
    });

    it("keeps git's message under the group when a write fails, and a later success clears it", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      let fail = true;
      const writeFiles = vi.fn(async () => {
        if (fail) throw new WriteError("fatal: Unable to create '.git/index.lock': File exists.");
      });
      const { store } = setup({ writeFiles });

      expect(await store.writeFiles("a", "stage", [unstaged("a.txt")], "unstaged")).toBe(false);
      expect(store.writes()["a"].message).toEqual({ group: "unstaged", action: "stage", text: "fatal: Unable to create '.git/index.lock': File exists." });
      store.dismissWriteMessage("a");
      expect(store.writes()["a"].message).toBeNull();

      await store.writeFiles("a", "stage", [unstaged("a.txt")], "unstaged");
      fail = false;
      expect(await store.writeFiles("a", "stage", [unstaged("a.txt")], "unstaged")).toBe(true);
      expect(store.writes()["a"].message).toBeNull();
    });

    it("sends what to ignore, and keeps the reason of a refusal under the unstaged changes", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      const ignore = vi.fn(async () => {
        throw new WriteError("'.gitignore' is read-only. Nothing was changed.");
      });
      const { store } = setup({ ignore });

      expect(await store.ignoreFiles("a", [{ path: "a.log", kind: "ending" }], [unstaged("a.log")])).toBe(false);

      expect(ignore).toHaveBeenCalledWith("a", [{ path: "a.log", kind: "ending" }]);
      expect(store.writes()["a"]).toEqual({ pending: [], message: { group: "unstaged", action: "ignore", text: "'.gitignore' is read-only. Nothing was changed." } });
    });

    it("answers the message of a refused line choice and keeps it out of the group messages", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      const writeLines = vi.fn(async () => {
        throw new WriteError("The file changed; look again.");
      });
      const { store } = setup({ writeLines });

      const message = await store.writeLines("a", "stage", { path: "f.txt", oldPath: null, hash: "h", lines: [3] });

      expect(message).toBe("The file changed; look again.");
      expect(writeLines).toHaveBeenCalledWith("a", "stage", { path: "f.txt", oldPath: null, hash: "h", lines: [3] });
      expect(store.writes()["a"].pending).toEqual([]);
      expect(store.writes()["a"].message).toBeNull();
    });

    it("commits, empties the draft and answers the hash; a failing hook keeps the draft and shows git's message", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      let hook = true;
      const commit = vi.fn(async () => {
        if (hook) throw new WriteError("the hook says no");
        return "f".repeat(40);
      });
      const { store } = setup({ commit });
      store.setDraft("a", { summary: "Fix", description: "Why" });

      expect(await store.commitNow("a", messageOf(store.drafts()["a"]), false)).toBeNull();
      expect(store.writes()["a"].message).toEqual({ group: "commit", text: "the hook says no" });
      expect(store.drafts()["a"]).toMatchObject({ summary: "Fix", description: "Why" });

      hook = false;
      expect(await store.commitNow("a", "Fix\n\nWhy", true)).toBe("f".repeat(40));
      expect(commit).toHaveBeenLastCalledWith("a", "Fix\n\nWhy", true);
      expect(store.drafts()["a"]).toBeUndefined();
      expect(store.writes()["a"].message).toBeNull();
    });

    it("starts an empty box with git's prepared message once, and never replaces a message that was typed", async () => {
      const commitState = vi.fn(async () => ({ inProgress: "merge", hasCommit: true, detached: false, preparedMessage: "Merge branch 'topic'\n\nConflicts:\n\tf.txt", lastMessage: null }));
      const { store } = setup({ commitState });

      await store.loadCommitState("a");
      expect(store.drafts()["a"]).toMatchObject({ summary: "Merge branch 'topic'", description: "Conflicts:\n\tf.txt" });
      store.setDraft("a", { summary: "", description: "" });
      await store.loadCommitState("a");
      expect(store.drafts()["a"].summary).toBe("");

      store.forgetWrites("a");
      store.setDraft("a", { summary: "typed" });
      await store.loadCommitState("a");
      expect(store.drafts()["a"].summary).toBe("typed");
      expect(store.commitStates()["a"].inProgress).toBe("merge");
    });

    it("throws away an older answer about the commit state", async () => {
      const answers: ((state: unknown) => void)[] = [];
      const commitState = vi.fn(() => new Promise((done) => answers.push(done)));
      const { store } = setup({ commitState: commitState as never });
      const state = (inProgress: string | null) => ({ inProgress, hasCommit: true, detached: false, preparedMessage: null, lastMessage: null });

      const first = store.loadCommitState("a");
      const second = store.loadCommitState("a");
      answers[1](state("merge"));
      answers[0](state(null));
      await Promise.all([first, second]);

      expect(store.commitStates()["a"].inProgress).toBe("merge");
    });

    it("keeps git's message when the pushed check fails", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      const { store } = setup({ pushedBranches: async () => Promise.reject(new Error("fatal: not a repository")) });

      expect(await store.readPushed("a")).toBeNull();
      expect(store.writes()["a"].message).toEqual({ group: "commit", text: "fatal: not a repository" });
    });

    it("builds the message from the summary and the description, and splits one into them", () => {
      expect(messageOf({ summary: " Fix ", description: "\n Why \n" })).toBe("Fix\n\nWhy");
      expect(messageOf({ summary: "Fix", description: "  " })).toBe("Fix");
      expect(splitMessage("Fix\n\nWhy\nmore\n")).toEqual({ summary: "Fix", description: "Why\nmore" });
      expect(splitMessage("Only")).toEqual({ summary: "Only", description: "" });
      expect(pathsOf([{ path: "b", oldPath: "a" }, { path: "c", oldPath: "a" }])).toEqual(["b", "a", "c"]);
    });
  });
});
