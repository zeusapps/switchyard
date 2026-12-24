import { TestBed } from "@angular/core/testing";
import { signalStore } from "@ngrx/signals";
import { LiveConnection } from "../core/live-connection";
import { DialogUnavailableError, RepositoryService } from "../core/repository-service";
import { FakeService, fakeService, tabs } from "./fake-repository-service";
import { DIALOG_UNAVAILABLE_TEXT, withRepositories } from "./with-repositories";

const Store = signalStore({ providedIn: "root" }, withRepositories());

function setup(overrides: Partial<FakeService> = {}) {
  const confirmOpenFailed = vi.fn(async () => undefined);
  TestBed.configureTestingModule({
    providers: [
      { provide: RepositoryService, useValue: fakeService(overrides) },
      { provide: LiveConnection, useValue: { confirmOpenFailed } },
    ],
  });
  return { store: TestBed.inject(Store), confirmOpenFailed };
}

describe("withRepositories", () => {
  it("mirrors the tab list that the backend sends and finds the active tab", () => {
    const { store } = setup();
    expect(store.tabsKnown()).toBe(false);

    store.applyTabs({ ...tabs("a", "b"), activeId: "b" });

    expect(store.tabsKnown()).toBe(true);
    expect(store.activeTab()?.id).toBe("b");
  });

  it("opens by dialog and says why a folder was refused, but says nothing about a cancel", async () => {
    let outcome = { outcome: "refused", id: null, refusal: "notARepository", message: "The folder is not a git repository." } as const;
    const { store } = setup({ openDialog: async () => outcome });

    await store.openWithDialog();
    expect(store.openMessage()?.text).toBe("The folder is not a git repository.");

    outcome = { outcome: "cancelled", id: null, refusal: null, message: null } as never;
    await store.openWithDialog();
    expect(store.openMessage()?.text).toBe("The folder is not a git repository.");

    outcome = { outcome: "opened", id: "a", refusal: null, message: null } as never;
    await store.openWithDialog();
    expect(store.openMessage()).toBeNull();
  });

  it("explains a run without a folder dialog", async () => {
    const { store } = setup({ openDialog: () => Promise.reject(new DialogUnavailableError()) });

    await store.openWithDialog();

    expect(store.openMessage()?.text).toBe(DIALOG_UNAVAILABLE_TEXT);
  });

  it("shows a refusal that came from outside and confirms it to the backend", () => {
    const { store, confirmOpenFailed } = setup();

    store.showOpenFailure({ path: "C:/not-a-repo", message: "The folder is not a git repository." });

    expect(store.openMessage()?.text).toBe("C:/not-a-repo: The folder is not a git repository.");
    expect(confirmOpenFailed).toHaveBeenCalledWith("C:/not-a-repo");
  });

  it("changes the list only through the live connection, never from the answer of a request", async () => {
    const activate = vi.fn(async () => ({ ...tabs("a", "b"), activeId: "b" }));
    const close = vi.fn(async () => tabs("a"));
    const { store } = setup({ activate, close });
    store.applyTabs(tabs("a", "b"));

    await store.activate("b");
    await store.close("b");

    expect(activate).toHaveBeenCalledWith("b");
    expect(close).toHaveBeenCalledWith("b");
    expect(store.activeId()).toBe("a");
    expect(store.tabs().map((tab) => tab.id)).toEqual(["a", "b"]);
    store.applyTabs({ ...tabs("a"), activeId: "a" });
    expect(store.tabs().map((tab) => tab.id)).toEqual(["a"]);
  });

  it("does not ask the backend to activate the tab that is already active", async () => {
    const activate = vi.fn(async () => tabs("a"));
    const { store } = setup({ activate });
    store.applyTabs(tabs("a", "b"));

    await store.activate("a");

    expect(activate).not.toHaveBeenCalled();
  });

  it("shows a new order at once and sends the ids in that order", async () => {
    const reorder = vi.fn(async (ids: string[]) => ({ ...tabs(...ids), activeId: "a" }));
    const { store } = setup({ reorder });
    store.applyTabs(tabs("a", "b", "c"));

    const done = store.reorder(["c", "a", "b"]);
    expect(store.tabs().map((tab) => tab.id)).toEqual(["c", "a", "b"]);
    await done;

    expect(reorder).toHaveBeenCalledWith(["c", "a", "b"]);
  });

  it("moves to the next and previous tab, wrapping around", async () => {
    const activate = vi.fn(async (id: string) => ({ ...tabs("a", "b", "c"), activeId: id }));
    const { store } = setup({ activate });
    store.applyTabs({ ...tabs("a", "b", "c"), activeId: "c" });

    await store.activateNeighbor(1);
    expect(activate).toHaveBeenLastCalledWith("a");
    store.applyTabs({ ...tabs("a", "b", "c"), activeId: "a" });
    await store.activateNeighbor(-1);

    expect(activate).toHaveBeenLastCalledWith("c");
  });

  it("moves the active tab one place and stays at the ends", async () => {
    const reorder = vi.fn(async (ids: string[]) => tabs(...ids));
    const { store } = setup({ reorder });
    store.applyTabs({ ...tabs("a", "b", "c"), activeId: "a" });

    await store.moveActive(-1);
    expect(reorder).not.toHaveBeenCalled();
    await store.moveActive(1);

    expect(reorder).toHaveBeenCalledWith(["b", "a", "c"]);
  });

  it("keeps the typed name while its tab is open, saves only a changed text and says when that fails", async () => {
    const setName = vi.fn(async () => tabs("a"));
    const { store } = setup({ setName });
    store.applyTabs(tabs("a", "b"));

    store.askRename({ id: "b", scope: "tab" });
    store.startRename();
    store.typeName("Login");
    store.applyTabs(tabs("a", "b"));
    expect(store.renaming()?.text).toBe("Login");

    store.applyTabs(tabs("a"));
    await store.commitRename();
    expect(store.renaming()).toBeNull();
    expect(setName).not.toHaveBeenCalled();

    store.askRename({ id: "a", scope: "tab" });
    store.startRename();
    await store.commitRename();
    expect(setName).not.toHaveBeenCalled();

    setName.mockRejectedValueOnce(new Error("disk"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    store.askRename({ id: "a", scope: "tab" });
    store.startRename();
    store.typeName("Main work");
    await store.commitRename();
    expect(setName).toHaveBeenCalledWith("a", "tab", "Main work");
    expect(store.openMessage()?.text).toBe("The name was not saved.");
  });

  it("saves pasted tabs and line breaks as spaces", async () => {
    const setName = vi.fn(async () => tabs("a"));
    const { store } = setup({ setName });
    store.applyTabs(tabs("a"));
    store.askRename({ id: "a", scope: "tab" });
    store.startRename();
    store.typeName("a\tb\r\nc\u0007d");

    await store.commitRename();

    expect(setName).toHaveBeenCalledWith("a", "tab", "a b c d");
  });

  it("opens the main worktree of a removed one and shows why when that is refused", async () => {
    const openMain = vi.fn(async () => ({ outcome: "refused", id: null, refusal: "folderMissing", message: "The folder does not exist." }) as const);
    const { store } = setup({ openMain });

    await store.openMain("a");

    expect(openMain).toHaveBeenCalledWith("a");
    expect(store.openMessage()?.text).toBe("The folder does not exist.");
  });
});
