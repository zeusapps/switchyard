import { ApplicationRef, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { AppStore } from "../../state/app.store";
import { tab } from "../../state/fake-repository-service";
import { COMMANDS } from "../overlays/actions";
import { DEFAULT_KEYS, KeyMap, withUserKeys } from "../overlays/keymap";
import { RefActions } from "../overlays/ref-actions";
import { keysIn } from "./keys-in";
import { Keys } from "./keys";
import { SeriesStrip } from "./series-strip";

let stop = () => {};
afterEach(() => {
  stop();
  document.body.querySelectorAll("[data-fake]").forEach((element) => element.remove());
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function setup() {
  const overlay = signal<{ kind: string } | null>(null);
  const off = (reason: string) => ({ enabled: false, reason, working: false });
  const on = { enabled: true, reason: null, working: false };
  const buttons = signal({ fetch: on, pull: on, push: on, updateAll: off("No."), branch: on, stash: on, pop: off("There is no stash to pop.") });
  const comparison = signal<object | null>(null);
  const diff = signal<object | null>(null);
  const none = () => null;
  const references = { local: [], remotes: [], tags: [], stashes: [], worktrees: [], head: { hash: null, branch: null } };
  const panels = { sidebarCollapsed: signal(false), detailsCollapsed: signal(false) };
  const store = {
    keyLayout: () => "default", activeOpenSpec: () => null, openSpecs: () => ({}),
    ...panels,
    setSidebarCollapsed: (collapsed: boolean) => panels.sidebarCollapsed.set(collapsed),
    setDetailsCollapsed: (collapsed: boolean) => panels.detailsCollapsed.set(collapsed),
    overlay, activeId: () => "a", tabs: () => [tab("a"), tab("b")], activeSelection: none, activeChanges: none, activeDiff: diff, activeGraph: () => ({ status: "ready" }),
    activeComparison: comparison, activeStatus: none, activeChosen: none, activeWorkingTreeSelected: () => false, activeDraftRunning: () => false, activeDraftReason: none,
    references: () => ({ a: references }), calmMode: () => false, automaticUpdateChecks: () => true, authorPictures: () => true, activeRunKind: none, branchMenu: none,
    operations: () => ({}), integrating: () => ({}), activeToolbar: () => ({ buttons: buttons() }),
    showCommands: vi.fn(() => overlay.set({ kind: "commands" })), dismissOverlay: vi.fn(() => overlay.set(null)), openWithDialog: vi.fn(), askClose: vi.fn(),
    activateNeighbor: vi.fn(), moveActive: vi.fn(), endComparison: vi.fn(), chooseFile: vi.fn(), closeDiff: vi.fn(), openSearch: vi.fn(), typeSearch: vi.fn(),
  };
  const refs = { fetchRemotes: vi.fn(), pull: vi.fn(), push: vi.fn(), createBranch: vi.fn(), stash: vi.fn(), popNewest: vi.fn() };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }, { provide: RefActions, useValue: refs }] });
  const keys = TestBed.inject(Keys);
  stop = keys.listen();
  return { store, refs, keys, overlay, buttons, comparison, diff, map: TestBed.inject(KeyMap) };
}

/** A part of the window with something in it that has the focus. */
function focused(html: string): HTMLElement {
  const host = document.createElement("div");
  host.dataset["fake"] = "";
  host.innerHTML = html;
  document.body.append(host);
  return host.querySelector<HTMLElement>("[data-focus]")!;
}

const GRAPH = '<app-graph-view><div data-focus tabindex="0"></div></app-graph-view>';
const LIST = '<app-file-list><div data-part="file-list" aria-activedescendant="row" data-focus tabindex="0"></div></app-file-list>';
const DIFF = '<div data-part="diff"><div class="diff-viewport" aria-activedescendant="line" data-focus tabindex="0"></div></div>';
const SUMMARY = '<div data-part="commit-box"><input data-focus></div>';

function press(key: string, options: KeyboardEventInit = {}, target: Element = document.body): KeyboardEvent {
  const code = /^[a-z]$/i.test(key) ? "Key" + key.toUpperCase() : key === " " ? "Space" : key;
  const event = new KeyboardEvent("keydown", { key, code, bubbles: true, cancelable: true, ...options });
  target.dispatchEvent(event);
  TestBed.tick();
  return event;
}

const ctrl = { ctrlKey: true };

describe("the keys that worked before", () => {
  it("opens and closes the command panel with the main modifier and P, also in another layout", () => {
    const { store, overlay } = setup();
    expect(press("p", ctrl).defaultPrevented).toBe(true);
    expect(store.showCommands).toHaveBeenCalledOnce();
    expect(press("p", { ...ctrl, repeat: true }).defaultPrevented).toBe(true);
    expect(store.dismissOverlay).not.toHaveBeenCalled();
    press("з", { ...ctrl, code: "KeyP" });
    expect(overlay()).toBeNull();
  });

  it("opens a repository, closes the tab, walks and moves the tabs", () => {
    const { store } = setup();
    press("o", ctrl);
    press("w", ctrl);
    press("Tab", ctrl);
    press("Tab", { ...ctrl, shiftKey: true, repeat: true });
    press("PageUp", { ...ctrl, shiftKey: true });
    press("PageDown", { ...ctrl, shiftKey: true });
    expect(store.openWithDialog).toHaveBeenCalledOnce();
    expect(store.askClose).toHaveBeenCalledWith("a");
    expect(store.activateNeighbor.mock.calls).toEqual([[1], [-1]]);
    expect(store.moveActive.mock.calls).toEqual([[-1], [1]]);
  });

  it("does not repeat a command that a held key should not repeat", () => {
    const { store } = setup();
    expect(press("o", { ...ctrl, repeat: true }).defaultPrevented).toBe(true);
    expect(store.openWithDialog).not.toHaveBeenCalled();
  });

  it("finds commits, also from the graph, and takes the key before the element can", () => {
    const { store } = setup();
    const target = focused(GRAPH);
    target.addEventListener("keydown", (event) => event.stopPropagation());
    expect(press("f", ctrl, target).defaultPrevented).toBe(true);
    expect(store.openSearch).toHaveBeenCalledWith("a");
  });

  it("ends a comparison with Escape in the graph only, and closes a diff with Escape anywhere", () => {
    const { store, comparison, diff } = setup();
    comparison.set({});
    press("Escape", {}, focused(LIST));
    expect(store.endComparison).not.toHaveBeenCalled();
    press("Escape", {}, focused(GRAPH));
    expect(store.endComparison).toHaveBeenCalledWith("a");
    comparison.set(null);
    expect(press("Escape").defaultPrevented).toBe(false);
    diff.set({ status: "loading", file: {} });
    press("Escape", {}, focused("<button data-focus></button>"));
    expect(store.closeDiff).toHaveBeenCalledWith("a");
  });

  it("leaves Escape in a text field to the field", () => {
    const { store, diff } = setup();
    diff.set({ status: "loading", file: {} });
    const fields = [SUMMARY, '<div data-part="commit-box"><textarea data-focus></textarea></div>', '<app-graph-view><input type="text" data-focus></app-graph-view>'];
    for (const html of fields) expect(press("Escape", {}, focused(html)).defaultPrevented).toBe(false);
    expect(store.closeDiff).not.toHaveBeenCalled();
    // A check box is not a place where the user types.
    press("Escape", {}, focused('<input type="checkbox" data-focus>'));
    expect(store.closeDiff).toHaveBeenCalledOnce();
  });

  it("leaves Escape to a control that used it", () => {
    const { store, diff } = setup();
    diff.set({ status: "loading", file: {} });
    const target = focused('<input data-focus>');
    target.addEventListener("keydown", (event) => event.preventDefault());
    press("Escape", {}, target);
    expect(store.closeDiff).not.toHaveBeenCalled();
  });

  it("chooses a file with others in the list, and a line in the diff", () => {
    setup();
    const list = focused(LIST);
    const line = focused(DIFF);
    const mark = vi.fn();
    const toggle = vi.fn();
    list.addEventListener("togglemark", mark);
    line.addEventListener("toggleline", toggle);
    expect(press(" ", ctrl, list).defaultPrevented).toBe(true);
    // Space and Shift+Space stage in the diff: no default key chooses a line there, Shift with the arrows does.
    expect(press(" ", {}, line).defaultPrevented).toBe(true);
    expect(press(" ", { shiftKey: true }, line).defaultPrevented).toBe(true);
    expect([mark.mock.calls.length, toggle.mock.calls.length]).toEqual([1, 0]);
  });

  it("takes Space in a diff without lines to choose, to say why, and leaves it to a button of the diff", () => {
    setup();
    expect(press(" ", {}, focused('<div data-part="diff"><div class="diff-viewport" data-focus></div></div>')).defaultPrevented).toBe(true);
    expect(press(" ", {}, focused('<div data-part="diff"><button data-focus></button></div>')).defaultPrevented).toBe(false);
  });

  it("opens the menu with the menu key and Shift+F10, not in a field", () => {
    setup();
    const list = focused(LIST);
    const menu = vi.fn();
    document.addEventListener("appmenu", menu);
    press("ContextMenu", {}, list);
    press("F10", { shiftKey: true }, list);
    expect(press("F10", { shiftKey: true }, focused(SUMMARY)).defaultPrevented).toBe(false);
    document.removeEventListener("appmenu", menu);
    expect(menu).toHaveBeenCalledTimes(2);
  });

  it("leaves Enter and the arrows of a list to the list when there is nothing to go into or back to", () => {
    setup();
    for (const key of ["Enter", "ArrowRight", "ArrowLeft"]) expect(press(key, {}, focused(LIST)).defaultPrevented).toBe(false);
    for (const key of ["Enter", "ArrowRight"]) expect(press(key, {}, focused(GRAPH)).defaultPrevented).toBe(false);
  });

  it("takes the keys of the next change in the list, so that no control scrolls with them", () => {
    setup();
    expect(press("ArrowDown", { ...ctrl }, focused(LIST)).defaultPrevented).toBe(true);
  });
});

describe("the other system's modifier", () => {
  it("runs nothing with the Windows key on Windows", () => {
    const { store } = setup();
    for (const key of ["p", "o", "w", "f"]) press(key, { metaKey: true });
    expect([store.showCommands, store.openWithDialog, store.askClose, store.openSearch].map((spy) => spy.mock.calls.length)).toEqual([0, 0, 0, 0]);
  });

  it("uses Cmd on a Mac and not Ctrl, but Ctrl for the tabs", () => {
    vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
    const { store } = setup();
    press("o", ctrl);
    expect(store.openWithDialog).not.toHaveBeenCalled();
    press("o", { metaKey: true });
    press("Tab", ctrl);
    expect(store.openWithDialog).toHaveBeenCalledOnce();
    expect(store.activateNeighbor).toHaveBeenCalledWith(1);
  });
});

describe("a key that the user changed", () => {
  it("runs its command, and the old one no longer does", () => {
    const { store, map } = setup();
    map.entries.update((entries) => entries.map((entry) => (entry.command === "open" ? { ...entry, windows: "Mod+Shift+O" } : entry)));
    press("o", ctrl);
    press("o", { ...ctrl, shiftKey: true });
    expect(store.openWithDialog).toHaveBeenCalledOnce();
    expect(map.text("open")).toBe("Ctrl+Shift+O");
  });
});

describe("while a surface is open", () => {
  it.each(["confirm", "menu", "commands", "prompt"])("runs no command of the window behind a %s", (kind) => {
    const { store, refs, keys, overlay } = setup();
    overlay.set({ kind });
    for (const key of ["o", "w", "f", "g"]) expect(press(key, ctrl).defaultPrevented).toBe(true);
    expect(press("Tab", ctrl).defaultPrevented).toBe(true);
    press("f");
    press("Escape");
    expect(keys.series()).toBeNull();
    expect([store.openWithDialog, store.askClose, store.openSearch, store.activateNeighbor, refs.fetchRemotes].map((spy) => spy.mock.calls.length)).toEqual([0, 0, 0, 0, 0]);
  });

  it("keeps Tab inside a menu, and leaves Enter with the modifier to a dialog", () => {
    const { overlay } = setup();
    overlay.set({ kind: "menu" });
    // Before the menu sees it: the menu closes itself on a Tab that reaches it.
    const item = focused("<button data-focus></button>");
    const reached = vi.fn();
    item.addEventListener("keydown", reached);
    expect(press("Tab", {}, item).defaultPrevented).toBe(true);
    expect(reached).not.toHaveBeenCalled();
    overlay.set({ kind: "confirm" });
    expect(press("Enter", ctrl).defaultPrevented).toBe(false);
  });
});

describe("the panel keys", () => {
  it("move the focus before the next key arrives, so that it is not typed into the field that was left", () => {
    const { store, keys } = setup();
    store.activeWorkingTreeSelected = () => true;
    const field = focused('<app-sidebar><input data-part="sidebar-filter" data-focus></app-sidebar>');
    const diff = focused(`<app-main-view>${DIFF}</app-main-view>`);
    const summary = focused(`<app-details-panel>${SUMMARY.replace("<input", '<input data-part="commit-summary"')}</app-details-panel>`);
    for (const [key, options, to] of [["2", { altKey: true, code: "Digit2" }, diff], ["4", { altKey: true, code: "Digit4" }, summary], ["F6", {}, diff]] as const) {
      field.focus();
      // No timer runs between the key and the look at the focus.
      press(key, options, field);
      expect(document.activeElement).toBe(to);
    }
    expect(keys.series()).toBeNull();
  });
});

describe("a command that opens a text field", () => {
  const strike = (key: string, code: string) => document.body.dispatchEvent(new KeyboardEvent("keydown", { key, code, ctrlKey: true, bubbles: true, cancelable: true }));

  it("has the focus in the search box before the next key", () => {
    const { store } = setup();
    store.openSearch.mockImplementation(() => focused("<app-graph-view><input data-focus></app-graph-view>"));
    strike("f", "KeyF");
    expect(document.activeElement?.tagName).toBe("INPUT");
  });

  it("draws the surface that it opens before the next key", () => {
    setup();
    const tick = vi.spyOn(TestBed.inject(ApplicationRef), "tick");
    strike("p", "KeyP");
    expect(tick).toHaveBeenCalled();
  });

  it("draws the closing of the command panel by its key before the next key", () => {
    const { overlay } = setup();
    overlay.set({ kind: "commands" });
    const tick = vi.spyOn(TestBed.inject(ApplicationRef), "tick");
    strike("p", "KeyP");
    expect(overlay()).toBeNull();
    expect(tick).toHaveBeenCalled();
  });
});

describe("a series of the key file for a command of a panel", () => {
  const user = (map: KeyMap, keys: Record<string, [string, string]>) =>
    map.entries.update((entries) => [...entries, ...Object.entries(keys).map(([command, [place, key]]) => ({ command, place: place as never, windows: key, mac: key }))]);

  it("is looked up in the places where its leader was struck, in their order, and the strip lists only those", () => {
    const { keys, map } = setup();
    user(map, { "go-in": ["fileList", "Mod+K K"], "stage-change": ["diff", "Mod+K K"], "stage-cursor": ["fileList", "Mod+G S"] });
    press("g", ctrl, focused(GRAPH));
    expect(keys.series()!.keys.map((entry) => entry.key)).toEqual(["F", "D", "P", "B", "H", "U"]);
    press("Escape");
    press("k", ctrl, focused(DIFF));
    expect(keys.series()!.keys.map((entry) => entry.title)).toEqual([COMMANDS.find((command) => command.id === "stage-change")!.title]);
    press("Escape");
    press("k", ctrl, focused(LIST));
    expect(keys.series()!.keys.map((entry) => entry.title)).toEqual([COMMANDS.find((command) => command.id === "go-in")!.title]);
    press("Escape");
    press("g", ctrl, focused(LIST));
    expect(keys.series()!.keys.map((entry) => entry.key)).toEqual(["S", "F", "D", "P", "B", "H", "U"]);
  });
});

describe("a chord of a panel behind a dialog", () => {
  it("is left to the dialog's own fields", () => {
    const { overlay } = setup();
    overlay.set({ kind: "prompt" });
    const select = focused("<select data-focus></select>");
    for (const key of ["ArrowDown", "ArrowUp"]) expect(press(key, { altKey: true }, select).defaultPrevented).toBe(false);
  });
});

describe("a single key for a command of the whole window", () => {
  const give = (map: KeyMap, keys: [command: string, place: string, key: string][]) =>
    map.entries.update((entries) => [...entries, ...keys.map(([command, place, key]) => ({ command, place: place as never, windows: key, mac: key }))]);

  it("runs wherever no text is typed, and not in a text field or behind a dialog", () => {
    const { store, map, overlay } = setup();
    give(map, [["open", "window", "J"]]);
    for (const html of [GRAPH, LIST, DIFF, "<button data-focus></button>", '<input type="checkbox" data-focus>']) press("j", {}, focused(html));
    press("j");
    expect(store.openWithDialog).toHaveBeenCalledTimes(6);
    for (const html of [SUMMARY, '<textarea data-focus></textarea>', '<div contenteditable="" data-focus></div>', '<app-file-list><input data-focus></app-file-list>']) {
      expect(press("j", {}, focused(html)).defaultPrevented).toBe(false);
    }
    for (const kind of ["confirm", "menu", "commands", "prompt", "shortcuts"]) {
      overlay.set({ kind });
      expect(press("j").defaultPrevented).toBe(false);
    }
    expect(store.openWithDialog).toHaveBeenCalledTimes(6);
  });

  it("is the panel's own where the panel has the same key, also while the panel's command cannot run", () => {
    const { store, map } = setup();
    give(map, [["open", "window", "F"]]);
    for (const html of [LIST, DIFF]) press("f", {}, focused(html));
    expect(store.openWithDialog).not.toHaveBeenCalled();
    press("f", {}, focused(GRAPH));
    expect(store.openWithDialog).toHaveBeenCalledOnce();
  });

  it("starts a series as its leader, with the second key listed in the strip, but not in a text field or behind a dialog", () => {
    const { refs, keys, map, overlay } = setup();
    give(map, [["push", "window", "G P"]]);
    expect(press("g", {}, focused(SUMMARY)).defaultPrevented).toBe(false);
    expect(keys.series()).toBeNull();
    // Behind a dialog a field of it keeps the letter.
    overlay.set({ kind: "prompt" });
    expect(press("g", {}, focused("<input data-focus>")).defaultPrevented).toBe(false);
    expect(press("g").defaultPrevented).toBe(false);
    overlay.set(null);
    expect(press("g", {}, focused(GRAPH)).defaultPrevented).toBe(true);
    expect(keys.series()).toEqual({ leader: "G", keys: [{ key: "P", title: "Push", unavailable: null }] });
    press("p");
    expect(refs.push).toHaveBeenCalledOnce();
    expect(keys.series()).toBeNull();
  });
});

describe("typing", () => {
  it("runs no command for letters, digits, spaces and brackets in a field", () => {
    const { keys, store } = setup();
    for (const html of [SUMMARY, '<app-file-list><input data-focus></app-file-list>']) {
      const field = focused(html);
      for (const key of ["f", "v", "t", "m", "1", " ", "[", "Enter", "Delete", "Backspace", "ArrowLeft"]) expect(press(key, {}, field).defaultPrevented).toBe(false);
    }
    expect(keys.series()).toBeNull();
    expect(store.showCommands).not.toHaveBeenCalled();
  });

  it("leaves the keys of the field of a tab's name to it", () => {
    const { store } = setup();
    press("o", ctrl, focused('<app-name-field><input data-focus></app-name-field>'));
    expect(store.openWithDialog).not.toHaveBeenCalled();
  });
});

describe("the git series", () => {
  it.each([["f", "fetchRemotes"], ["d", "pull"], ["p", "push"], ["b", "createBranch"], ["h", "stash"]] as const)("runs its command for %s", (second, action) => {
    const { refs, keys } = setup();
    expect(press("g", ctrl).defaultPrevented).toBe(true);
    expect(keys.series()!.leader).toBe("Mod+G");
    expect(press(second).defaultPrevented).toBe(true);
    expect(refs[action]).toHaveBeenCalledOnce();
    expect(keys.series()).toBeNull();
  });

  it("lists the second keys with their commands in a strip, and why one cannot run; that one says so and runs nothing", () => {
    const { refs } = setup();
    const strip = TestBed.createComponent(SeriesStrip);
    press("g", ctrl);
    strip.detectChanges();
    const entries = Array.from((strip.nativeElement as HTMLElement).querySelectorAll('[data-testid="series-key"]'));
    expect(entries.map((entry) => `${keysIn(entry)} ${entry.textContent!.trim()}`)).toEqual(["F Fetch all remotes", "D Pull", "P Push", "B Create branch", "H Stash changes", "U Pop the newest stash"]);
    expect(entries[5].getAttribute("title")).toBe("There is no stash to pop.");
    press("u");
    strip.detectChanges();
    expect(refs.popNewest).not.toHaveBeenCalled();
    expect((strip.nativeElement as HTMLElement).querySelector('[data-testid="series-strip"]')).toBeNull();
  });

  it.each(["x", "Escape", "Tab", "Enter"])("runs nothing for %s, which the strip does not list, and ends", (key) => {
    const { refs, keys, store, diff } = setup();
    diff.set({ status: "loading", file: {} });
    press("g", ctrl);
    expect(press(key).defaultPrevented).toBe(true);
    expect(keys.series()).toBeNull();
    expect(store.closeDiff).not.toHaveBeenCalled();
    expect(Object.values(refs).every((spy) => spy.mock.calls.length === 0)).toBe(true);
  });

  it("ends on a chord of another command and runs nothing", () => {
    const { store, keys } = setup();
    press("g", ctrl);
    press("o", ctrl);
    expect(keys.series()).toBeNull();
    expect(store.openWithDialog).not.toHaveBeenCalled();
  });

  it("waits with no time limit, and a held modifier or leader is not the second stroke", () => {
    vi.useFakeTimers();
    const { refs, keys } = setup();
    press("g", ctrl);
    press("g", { ...ctrl, repeat: true });
    press("Control", ctrl);
    press("Shift", { shiftKey: true });
    vi.advanceTimersByTime(3_600_000);
    expect(keys.series()).not.toBeNull();
    press("p");
    expect(refs.push).toHaveBeenCalledOnce();
  });

  it("opens from a field too, takes the next stroke from it, and ends when a dialog opens", () => {
    const { keys, overlay } = setup();
    const field = focused(SUMMARY);
    press("g", ctrl, field);
    expect(press("x", {}, field).defaultPrevented).toBe(true);
    expect(press("x", {}, field).defaultPrevented).toBe(false);
    press("g", ctrl, field);
    overlay.set({ kind: "confirm" });
    TestBed.tick();
    expect(keys.series()).toBeNull();
  });
});

describe("how a series takes its second stroke and ends", () => {
  it.each([["Windows", "Win32", ctrl], ["macOS", "MacIntel", { metaKey: true }]])("takes it with the main modifier still held on %s", (_, platform, held) => {
    vi.spyOn(navigator, "platform", "get").mockReturnValue(platform);
    const { refs, keys } = setup();
    press("g", held);
    expect(press("p", held).defaultPrevented).toBe(true);
    expect(refs.push).toHaveBeenCalledOnce();
    press("g", held);
    press("o", held);
    expect(keys.series()).toBeNull();
  });

  it("takes the plain second key only after a leader that holds nothing", () => {
    const { refs, keys, map, store } = setup();
    map.entries.update((entries) => [...entries, { command: "push", place: "window", windows: "G P", mac: "G P" }]);
    press("g");
    expect(press("p", ctrl).defaultPrevented).toBe(true);
    expect(keys.series()).toBeNull();
    expect(refs.push).not.toHaveBeenCalled();
    // The stroke is not its own command's either, as for any slip.
    expect(store.showCommands).not.toHaveBeenCalled();
    press("g");
    press("p");
    expect(refs.push).toHaveBeenCalledOnce();
  });

  it.each(["a click anywhere", "the window losing the focus"])("ends with %s, and the strip goes", (what) => {
    const { refs, keys } = setup();
    const strip = TestBed.createComponent(SeriesStrip);
    press("g", ctrl);
    if (what === "a click anywhere") document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    else window.dispatchEvent(new Event("blur"));
    strip.detectChanges();
    expect(keys.series()).toBeNull();
    expect((strip.nativeElement as HTMLElement).querySelector('[data-testid="series-strip"]')).toBeNull();
    press("p");
    expect(refs.push).not.toHaveBeenCalled();
  });

  it("does not end when an element inside the window loses the focus", () => {
    const { keys } = setup();
    const field = focused(SUMMARY);
    press("g", ctrl, field);
    field.dispatchEvent(new FocusEvent("blur"));
    expect(keys.series()).not.toBeNull();
  });
});

describe("the keys of the side panels", () => {
  const collapsed = (store: ReturnType<typeof setup>["store"]) => [store.sidebarCollapsed(), store.detailsCollapsed()];

  it("run their commands, also from a field, and not behind a question", () => {
    const { store, overlay } = setup();
    press("b", ctrl);
    expect(collapsed(store)).toEqual([true, false]);
    press("b", { ...ctrl, altKey: true }, focused(SUMMARY));
    expect(collapsed(store)).toEqual([true, true]);
    press("B", { ...ctrl, shiftKey: true });
    expect(collapsed(store)).toEqual([false, false]);
    press("B", { ...ctrl, shiftKey: true });
    expect(collapsed(store)).toEqual([true, true]);
    overlay.set({ kind: "confirmation" });
    press("b", ctrl);
    expect(collapsed(store)).toEqual([true, true]);
  });

  it("can be changed by the key file", () => {
    const { store, map } = setup();
    const places = new Map(COMMANDS.map((command) => [command.id, command.places]));
    const { entries, faults } = withUserKeys(DEFAULT_KEYS, [{ command: "toggle-sidebar", keys: ["Mod+Shift+L"] }], places, false);
    expect(faults).toEqual([]);
    map.entries.set(entries);
    press("b", ctrl);
    expect(collapsed(store)).toEqual([false, false]);
    press("L", { ...ctrl, shiftKey: true });
    expect(collapsed(store)).toEqual([true, false]);
  });
});
