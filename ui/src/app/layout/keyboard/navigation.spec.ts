import { Component, WritableSignal, inject, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { AppStore } from "../../state/app.store";
import type { ChangesData, ChosenFile, FileGroup } from "../../state/with-changes";
import { FileList } from "../file-list/file-list";
import { Navigation } from "./navigation";
import { Panels } from "./panels";

afterEach(() => {
  document.body.innerHTML = "";
});

const file = (path: string) => ({ status: "modified", path, oldPath: null, oldMode: "", newMode: "", oldBlob: "", newBlob: "", added: 1, removed: 0, isBinary: false, untracked: false, conflicted: false });
const part = (kind: "unstaged" | "staged", paths: string[]) => ({ target: { kind }, status: "ready", list: { files: paths.map(file), added: 0, removed: 0 }, error: null });
const changes = (unstaged: string[], staged: string[] = []) => ({ key: "k", parts: [part("unstaged", unstaged), part("staged", staged)] }) as unknown as ChangesData;

const WINDOW = `
<app-main-view><app-graph-view><div class="list"><div data-testid="graph" tabindex="0" id="graph"></div></div></app-graph-view></app-main-view>
<app-details-panel><app-file-list><div data-testid="file-list" tabindex="0" id="files"></div></app-file-list></app-details-panel>`;

function setup(data = changes(["src/a.ts", "b.ts"], ["c.ts"]), hasChanges = true) {
  const diff = signal<{ status: string } | null>(null);
  const chosen = signal<ChosenFile | null>(null);
  const wip = signal(false);
  const selection = signal<object | null>(null);
  const detailsCollapsed = signal(false);
  const mode = signal("tree");
  const openDiff = () => {
    diff.set({ status: "ready" });
    document.querySelector("app-graph-view")!.classList.add("hidden");
    if (!document.querySelector('[data-testid="diff-view"]')) {
      document.querySelector("app-main-view")!.insertAdjacentHTML("beforeend", '<div data-testid="diff-view" tabindex="-1" id="diff"></div>');
    }
  };
  const store = {
    detailsCollapsed,
    setDetailsCollapsed: (collapsed: boolean) => {
      detailsCollapsed.set(collapsed);
      document.querySelector("app-details-panel")!.toggleAttribute("inert", collapsed);
    },
    activeId: () => "a",
    activeDiff: diff,
    activeChosen: chosen,
    activeSelection: selection,
    activeWorkingTreeSelected: wip,
    activeStatus: () => ({ hasChanges }),
    activeChanges: () => data,
    fileListMode: () => mode(),
    shownFileListMode: () => mode(),
    setFileListMode: vi.fn((next: string) => {
      mode.set(next);
      // The list of the mode goes, and the changed files list comes in its place.
      document.querySelector("app-openspec-list")?.replaceWith(Object.assign(document.createElement("app-file-list"), { innerHTML: '<div data-testid="file-list" tabindex="0" id="files"></div>' }));
    }),
    activeCollapsedFolders: () => ["unstaged:src"],
    setFolderCollapsed: vi.fn(),
    selectWorkingTree: vi.fn(() => wip.set(true)),
    openChosenFile: vi.fn(async (_id: string, value: ChosenFile) => {
      chosen.set(value);
      openDiff();
    }),
    chooseFile: vi.fn((_id: string, value: ChosenFile | null) => chosen.set(value)),
    closeDiff: vi.fn(() => {
      diff.set(null);
      document.querySelector('[data-testid="diff-view"]')?.remove();
      document.querySelector("app-graph-view")!.classList.remove("hidden");
    }),
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
  document.body.innerHTML = WINDOW;
  const navigation = TestBed.inject(Navigation);
  const panels = TestBed.inject(Panels);
  const cursor = { file: { ...file("b.ts"), group: "unstaged", target: { kind: "unstaged" } } as unknown as ChosenFile | null };
  const toFile = vi.fn();
  panels.registerList({ cursorFile: () => cursor.file, toFile, cursorTarget: () => null, hold: vi.fn(), leaving: vi.fn(), wrote: () => undefined, waits: () => false, stayed: vi.fn() });
  const at = (id: string) => vi.waitFor(() => expect(document.activeElement?.id).toBe(id));
  const focus = (id: string) => document.getElementById(id)!.focus();
  /** The list shows OpenSpec, which stands where the changed files stand. */
  const openSpec = () => {
    mode.set("openspec");
    document.querySelector("app-file-list")!.outerHTML = '<app-openspec-list><div data-testid="openspec-list" tabindex="0" id="openspec"></div></app-openspec-list>';
  };
  return { store, navigation, panels, cursor, toFile, at, focus, selection, diff, wip, detailsCollapsed, mode, openSpec };
}

describe("go in and go back", () => {
  it("goes from a commit to its files and into the diff, and back the same way", async () => {
    const { store, navigation, toFile, at, focus, selection } = setup();
    expect(navigation.canGoIn("main")).toBe(false);
    selection.set({});
    focus("graph");
    expect(navigation.canGoIn("main")).toBe(true);
    navigation.goIn("main");
    await at("files");
    expect(toFile).toHaveBeenCalledOnce();
    // The file it lands on is shown at once.
    expect(store.openChosenFile).toHaveBeenCalledOnce();
    expect(store.openChosenFile.mock.calls[0][1]).toMatchObject({ path: "b.ts" });

    navigation.goIn("files");
    await at("diff");
    expect(store.openChosenFile).toHaveBeenCalledOnce();

    navigation.goBack("main");
    expect(document.activeElement?.id).toBe("files");
    expect(store.closeDiff).not.toHaveBeenCalled();
    expect(toFile).toHaveBeenCalledTimes(2);

    // The file that is open is not read again.
    navigation.goIn("files");
    await at("diff");
    expect(store.openChosenFile).toHaveBeenCalledOnce();

    navigation.goBack("files");
    await at("graph");
    expect(store.closeDiff).toHaveBeenCalledOnce();
  });

  it("has no way in from a folder of the tree, and none back from the graph", () => {
    const { navigation, cursor } = setup();
    cursor.file = null;
    expect(navigation.canGoIn("files")).toBe(false);
    expect(navigation.canGoBack("main")).toBe(false);
    expect(navigation.canGoBack("sidebar")).toBe(false);
  });
});

describe("go to the uncommitted changes", () => {
  it("selects them and shows the first unstaged file, opening the folders on the way", async () => {
    const { store, navigation, at } = setup();
    navigation.goUncommitted(() => undefined);
    await at("files");
    expect(store.selectWorkingTree).toHaveBeenCalledWith("a");
    // A tree lists folders first.
    expect(store.openChosenFile.mock.calls[0][1]).toMatchObject({ path: "src/a.ts", group: "unstaged" });
    expect(store.setFolderCollapsed).toHaveBeenCalledWith("a", "unstaged:src", false);
  });

  it("takes the first staged file when nothing is unstaged", async () => {
    const { store, navigation, at } = setup(changes([], ["c.ts"]));
    navigation.goUncommitted(() => undefined);
    await at("files");
    expect(store.openChosenFile.mock.calls[0][1]).toMatchObject({ path: "c.ts", group: "staged" });
  });

  it("says that a clean working tree has no changes, and goes to the graph", async () => {
    const { store, navigation, at } = setup(changes([]), false);
    const said = vi.fn();
    navigation.goUncommitted(said);
    expect(said).toHaveBeenCalledWith("There are no changes.");
    await at("graph");
    expect(store.selectWorkingTree).not.toHaveBeenCalled();
  });

  it("gives the way up when the user goes on to something else", async () => {
    const { store, navigation } = setup();
    navigation.goUncommitted(() => undefined);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "x", bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(store.openChosenFile).not.toHaveBeenCalled();
  });
});

describe("after a commit", () => {
  it("goes to the first file when changes are left", async () => {
    const { store, navigation, at } = setup();
    navigation.afterCommit("a");
    await at("files");
    expect(store.openChosenFile.mock.calls[0][1]).toMatchObject({ path: "src/a.ts", group: "unstaged" });
  });

  it("goes to the history when none are left, and does nothing in another tab", async () => {
    const { store, navigation, at } = setup(changes([]), false);
    navigation.afterCommit("other");
    expect(store.closeDiff).not.toHaveBeenCalled();
    navigation.afterCommit("a");
    await at("graph");
    expect(store.openChosenFile).not.toHaveBeenCalled();
  });
});

describe("to the uncommitted changes from the OpenSpec list", () => {
  it("switches to the tree and lands on the first changed file, before the next key", () => {
    const { store, navigation, openSpec, focus, mode } = setup();
    openSpec();
    focus("openspec");
    navigation.goUncommitted(() => undefined, true);
    expect(mode()).toBe("tree");
    expect(document.activeElement?.id).toBe("files");
    expect(store.openChosenFile.mock.calls[0][1]).toMatchObject({ path: "src/a.ts", group: "unstaged" });
  });

  it("does the same by the app's own move after a commit that leaves changes", async () => {
    const { store, navigation, openSpec, at, mode } = setup();
    openSpec();
    navigation.afterCommit("a");
    await at("files");
    expect(mode()).toBe("tree");
    expect(store.openChosenFile.mock.calls[0][1]).toMatchObject({ path: "src/a.ts", group: "unstaged" });
  });

  it("keeps the mode with a clean working tree", async () => {
    const { store, navigation, openSpec, at, mode } = setup(changes([]), false);
    openSpec();
    const said = vi.fn();
    navigation.goUncommitted(said);
    expect(said).toHaveBeenCalledWith("There are no changes.");
    await at("graph");
    expect(mode()).toBe("openspec");
    expect(store.setFileListMode).not.toHaveBeenCalled();
  });
});

describe("by a key", () => {
  it("is at a place that needs no read before the next key", () => {
    const { store, navigation, focus, diff, selection } = setup();
    selection.set({});
    navigation.goUncommitted(() => undefined, true);
    expect(document.activeElement?.id).toBe("files");

    navigation.goIn("files", true);
    expect(document.activeElement?.id).toBe("diff");

    diff.set(null);
    focus("files");
    navigation.goBack("files", true);
    expect(document.activeElement?.id).toBe("graph");
    expect(store.closeDiff).toHaveBeenCalledWith("a");
  });
});

describe("go to the commit message", () => {
  const BOX = '<div data-testid="commit-box"><input data-testid="commit-summary" id="summary"></div>';

  it("selects the uncommitted changes when needed", async () => {
    const { store, navigation, at } = setup();
    document.querySelector("app-details-panel")!.insertAdjacentHTML("beforeend", BOX);
    navigation.goMessage(() => undefined);
    await at("summary");
    expect(store.selectWorkingTree).toHaveBeenCalledWith("a");
    navigation.goMessage(() => undefined);
    expect(store.selectWorkingTree).toHaveBeenCalledOnce();
  });

  it("by a key is there before the next key when the box can be drawn", () => {
    const { store, navigation, wip } = setup();
    store.selectWorkingTree.mockImplementation(() => {
      wip.set(true);
      document.querySelector("app-details-panel")!.insertAdjacentHTML("beforeend", BOX);
    });
    navigation.goMessage(() => undefined, true);
    expect(document.activeElement?.id).toBe("summary");
  });

  it("says that there is nothing with a clean working tree", () => {
    const { store, navigation } = setup(changes([]), false);
    const said = vi.fn();
    navigation.goMessage(said);
    expect(said).toHaveBeenCalledWith("There are no changes.");
    expect(store.selectWorkingTree).not.toHaveBeenCalled();
  });
});

describe("the cursor of the list after a move into it", () => {
  const PATHS = ["a.ts", "b.ts", "c.ts"];
  const groups = [{ id: "unstaged", title: "Unstaged", target: { kind: "unstaged" }, files: PATHS.map(file), added: 3, removed: 0 }] as unknown as FileGroup[];

  @Component({ imports: [FileList], template: '<app-file-list [groups]="groups" [chosen]="store.activeChosen()" />' })
  class Host {
    readonly store = inject(AppStore);
    readonly groups = groups;
  }

  /** The real list, whose cursor stands on the third file, and the focus elsewhere. */
  async function listed() {
    TestBed.overrideTemplate(FileList, '<div data-testid="file-list" tabindex="0" id="files"></div>');
    const made = setup(changes(PATHS));
    document.querySelector("app-details-panel")!.innerHTML = "";
    made.wip.set(true);
    made.store.activeChosen.set({ ...file("c.ts"), group: "unstaged", target: { kind: "unstaged" } } as unknown as ChosenFile);
    const fixture = TestBed.createComponent(Host);
    document.querySelector("app-details-panel")!.append(fixture.nativeElement);
    fixture.detectChanges();
    const target = () => made.panels.list()!.cursorTarget();
    expect(target()).toMatchObject({ files: [{ path: "c.ts" }] });
    made.focus("graph");
    return { ...made, target, fixture };
  }

  it("is on the chosen file before the next key, by the key for the changes", async () => {
    const { navigation, target } = await listed();
    navigation.goUncommitted(() => undefined, true);
    expect(document.activeElement?.id).toBe("files");
    expect(target()).toMatchObject({ files: [{ path: "a.ts" }] });
  });

  it("is on the first file by the key for the changes, also when that file is open already", async () => {
    const { store, navigation, target, fixture } = await listed();
    store.activeChosen.set({ ...file("a.ts"), group: "unstaged", target: { kind: "unstaged" } } as unknown as ChosenFile);
    TestBed.tick();
    // The cursor goes on alone, as by an arrow before the diff follows.
    (fixture.debugElement.children[0].componentInstance as unknown as { cursorKey: WritableSignal<string> }).cursorKey.set("unstaged:file:b.ts");
    expect(target()).toMatchObject({ files: [{ path: "b.ts" }] });
    navigation.goUncommitted(() => undefined, true);
    expect(target()).toMatchObject({ files: [{ path: "a.ts" }] });
  });

  it("is on the chosen file as soon as the focus is there, after a commit", async () => {
    const { navigation, target, at } = await listed();
    let first: unknown;
    // Right behind the task that moves the focus, before any render that waits for a task of its own.
    document.addEventListener("focusin", () => queueMicrotask(() => (first = target())), { once: true });
    navigation.afterCommit("a");
    await at("files");
    expect(first).toMatchObject({ files: [{ path: "a.ts" }] });
  });
});

describe("the key for the changes, pressed again while git reads", () => {
  it("goes there all the same", async () => {
    const data = changes(["a.ts"]);
    (data.parts[0] as { status: string }).status = "loading";
    const { navigation, at } = setup(data);
    // The key handler listens at the document, and since before the first move.
    const again = () => navigation.goUncommitted(() => undefined, true);
    document.addEventListener("keydown", again, true);
    navigation.goUncommitted(() => undefined, true);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "`", ctrlKey: true, bubbles: true }));
    document.removeEventListener("keydown", again, true);
    (data.parts[0] as { status: string }).status = "ready";
    await at("files");
  });
});

describe("with the details panel collapsed", () => {
  const collapsed = () => {
    const made = setup();
    made.store.setDetailsCollapsed(true);
    return made;
  };

  it("opens it to go from a commit to its files", async () => {
    const { navigation, at, focus, selection, detailsCollapsed } = collapsed();
    selection.set({});
    focus("graph");
    navigation.goIn("main");
    expect(detailsCollapsed()).toBe(false);
    await at("files");
  });

  it("opens it to go to the uncommitted changes, onto the first file of the list", async () => {
    const { store, navigation, at, focus, detailsCollapsed } = collapsed();
    focus("graph");
    navigation.goUncommitted(() => undefined);
    expect(detailsCollapsed()).toBe(false);
    await at("files");
    expect(store.openChosenFile).toHaveBeenCalledOnce();
  });

  it("opens it to go back from a diff to its file", () => {
    const { store, navigation, diff, detailsCollapsed } = collapsed();
    diff.set({ status: "ready" });
    navigation.goBack("main");
    expect(detailsCollapsed()).toBe(false);
    expect(document.activeElement?.id).toBe("files");
    expect(store.closeDiff).not.toHaveBeenCalled();
  });

  it("leaves it collapsed after a commit, also with changes left: the focus goes to the history", async () => {
    const { store, navigation, at, detailsCollapsed } = collapsed();
    navigation.afterCommit("a");
    await at("graph");
    expect(store.selectWorkingTree).not.toHaveBeenCalled();
    expect(detailsCollapsed()).toBe(true);
  });

  it("leaves it collapsed when there is nothing to go to", async () => {
    const { navigation, at, detailsCollapsed } = (() => {
      const made = setup(changes([]), false);
      made.store.setDetailsCollapsed(true);
      return made;
    })();
    const say = vi.fn();
    navigation.goUncommitted(say);
    await at("graph");
    expect(say).toHaveBeenCalledWith("There are no changes.");
    expect(detailsCollapsed()).toBe(true);
  });
});
