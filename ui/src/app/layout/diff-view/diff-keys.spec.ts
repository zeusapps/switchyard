import { CdkVirtualScrollViewport } from "@angular/cdk/scrolling";
import { signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { AppStore } from "../../state/app.store";
import type { OpenDiff } from "../../state/with-diff";
import type { ChosenFile } from "../../state/with-changes";
import { Keys } from "../keyboard/keys";
import { keysIn } from "../keyboard/keys-in";
import { Panels } from "../keyboard/panels";
import { Actions } from "../overlays/actions";
import { DiffView } from "./diff-view";

/** Sixteen lines with a change at line 1 and one at line 12, which are two hunks. */
const KINDS = " -+" + " ".repeat(10) + "-+" + "  ";
const LINES = KINDS.split("").map((_, index) => `line ${index}`);

const textDiff = (path: string, extra: object = {}) => ({ path, oldPath: null, status: "modified", kind: "text", hash: `hash of ${path}`, kinds: KINDS, lines: LINES, untracked: false, conflicted: false, oldSize: 1, newSize: 1, ...extra });
const binaryDiff = (path: string) => ({ ...textDiff(path), kind: "binary", kinds: "", lines: [], oldImage: null, newImage: null });
const openOf = (diff: ReturnType<typeof textDiff>, kind = "unstaged", extra: object = {}) =>
  ({ target: { kind, hash: "0123456789" }, file: { path: diff.path, oldPath: null, status: "modified" }, status: "ready", diff, error: null, wholeFile: false, folds: {}, tokens: null, markdownView: "rendered", markdownPreview: null, markdownChangeIndex: 0, ...extra }) as unknown as OpenDiff;

describe("the diff by keys", () => {
  const files = ["a.txt", "b.bin", "c.txt"];
  const diffOf = (path: string) => (path.endsWith(".bin") ? binaryDiff(path) : textDiff(path));

  // The test page lays nothing out, so there is no size to watch.
  beforeAll(() => {
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
    Element.prototype.scrollTo ??= () => undefined;
  });
  afterAll(() => vi.unstubAllGlobals());
  afterEach(() => vi.restoreAllMocks());

  function setup(first = openOf(textDiff("a.txt"))) {
    const activeDiff = signal<OpenDiff | null>(first);
    const chosen = signal<ChosenFile | null>({ path: first.file.path, group: "unstaged" } as ChosenFile);
    const changes = signal({ parts: [{ target: { kind: "unstaged" }, status: "ready", list: { files: files.map((path) => ({ path, status: "modified", conflicted: false })), added: 0, removed: 0 } }] });
    const layout = signal("unified");
    const store = {
      activeDiff, activeChosen: chosen, activeChanges: changes, activeId: () => "a", tabs: () => [], calmMode: () => false, automaticUpdateChecks: () => true, authorPictures: () => true, activeSelection: () => null, activeGraph: () => null,
      activeComparison: () => null, activeStatus: () => null, activeDraftRunning: () => false, activeDraftReason: () => null, references: () => ({}), operations: () => ({}), integrating: () => ({}), codeThemes: () => ({ light: null, dark: null }), overlay: () => null, writes: () => ({}),
      diffLayout: layout, ignoreWhitespace: () => false, loadFileIcons: vi.fn(), fileIconFor: () => () => null, fileListMode: () => "path", activeCollapsedFolders: () => [], activeSummary: () => null,
      activeWorkingTreeSelected: () => true, keyHints: () => true, askConfirmation: vi.fn(), writeLines: vi.fn(async () => null),
      setDiffLayout: vi.fn((value: string) => layout.set(value)),
      setWholeFile: vi.fn((_: string, wholeFile: boolean) => activeDiff.update((open) => ({ ...open!, wholeFile }))),
      openChosenFile: vi.fn(async (_: string, file: ChosenFile) => {
        chosen.set(file);
        activeDiff.set(openOf(diffOf(file.path)));
      }),
    };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
    const fixture = TestBed.createComponent(DiffView);
    // The panel of the main view, which holds the diff in the window.
    document.body.appendChild(document.createElement("app-main-view")).appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const actions = TestBed.inject(Actions);
    const panels = TestBed.inject(Panels);
    const list = { cursorFile: () => null, toFile: vi.fn(), cursorTarget: () => null, hold: vi.fn(), leaving: vi.fn(), wrote: vi.fn(), stayed: vi.fn(), waits: () => false };
    panels.registerList(list);
    const viewport = () => {
      const element = host.querySelector<HTMLElement>(".diff-viewport")!;
      Object.defineProperty(element, "clientHeight", { configurable: true, value: 2000 });
      return element;
    };
    const view = fixture.componentInstance as unknown as { cursor(): number | null; chosenLines(): ReadonlySet<number> };
    const run = async (command: string) => {
      const target = host.querySelector<HTMLElement>(".diff-viewport") ? viewport() : host.querySelector<HTMLElement>(".viewer")!;
      actions.command(command, target).run();
      await settled(fixture);
    };
    return { store, fixture, host, actions, panels, list, viewport, view, run, activeDiff };
  }

  /** A move to another file is carried out two frames after the file is read. */
  async function settled(fixture: ComponentFixture<unknown>): Promise<void> {
    fixture.detectChanges();
    await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    fixture.detectChanges();
  }

  const views = ["unstaged", "commit"].flatMap((kind) => ([["unified", false], ["sideBySide", false], ["unified", true]] as const).map(([layout, wholeFile]) => [kind, layout, wholeFile] as const));

  it.each(views)("can take the focus in a diff of kind %s, layout %s, whole file %s", (kind, layout, wholeFile) => {
    const { fixture, host, store, panels } = setup(openOf(textDiff("a.txt"), kind, { wholeFile }));
    store.diffLayout.set(layout);
    fixture.detectChanges();
    const viewport = host.querySelector<HTMLElement>(".diff-viewport")!;
    expect([kind, layout, viewport.getAttribute("tabindex")]).toEqual([kind, layout, "0"]);
    expect(panels.entry("main")).toBe(viewport);
    fixture.destroy();
    fixture.nativeElement.remove();
  });

  it("can take the focus where a picture or another block stands in place of the lines", () => {
    const { host, panels } = setup(openOf(binaryDiff("b.bin")));
    expect(panels.entry("main")).toBe(host.querySelector(".special"));
    expect(host.querySelector(".special")!.getAttribute("tabindex")).toBe("0");
  });

  it("steps through the changes of a file, over a binary file as one stop, and says at both ends that there are no more", async () => {
    const { view, run, actions, activeDiff } = setup();
    const at = () => `${activeDiff()!.file.path} ${view.cursor()}`;
    await run("previous-change");
    expect(actions.copyMessage()).toBe("There are no more changes.");
    actions.copyMessage.set("");
    const seen = [];
    for (let step = 0; step < 5; step++) {
      await run("next-change");
      seen.push(at());
    }
    expect(seen).toEqual(["a.txt 1", "a.txt 13", "b.bin null", "c.txt 1", "c.txt 13"]);
    expect(actions.copyMessage()).toBe("");
    await run("next-change");
    expect([actions.copyMessage(), at()]).toEqual(["There are no more changes.", "c.txt 13"]);
    const back = [];
    for (let step = 0; step < 4; step++) {
      await run("previous-change");
      back.push(at());
    }
    expect(back).toEqual(["c.txt 1", "b.bin null", "a.txt 13", "a.txt 1"]);
  });

  it("marks the change of a step from outside the diff, until the diff takes the focus", async () => {
    const { host, view, run, viewport, fixture } = setup();
    const marked = () => host.querySelector(".viewer")!.classList.contains("stepped");
    expect(marked()).toBe(false);
    await run("next-change");
    expect([view.cursor(), marked()]).toEqual([1, true]);
    viewport().focus();
    fixture.detectChanges();
    expect(marked()).toBe(false);
    // With the focus in the diff its own marks show the cursor.
    await run("next-change");
    expect([view.cursor(), marked()]).toEqual([13, false]);
  });

  it("keeps the focus in the diff on the next file, and puts the cursor on its first change", async () => {
    const { view, run, host, viewport, activeDiff } = setup();
    viewport().focus();
    await run("next-file");
    await run("next-file");
    expect(activeDiff()!.file.path).toBe("c.txt");
    expect(document.activeElement).toBe(host.querySelector(".diff-viewport"));
    expect(view.cursor()).toBe(1);
  });

  it("marks the change first and then stages it, and stages chosen lines in its place", async () => {
    const { run, view, store, viewport, fixture } = setup();
    await run("stage-change");
    expect(view.cursor()).toBe(1);
    expect(store.writeLines).not.toHaveBeenCalled();
    await run("stage-change");
    expect(store.writeLines).toHaveBeenLastCalledWith("a", "stage", { path: "a.txt", oldPath: null, hash: "hash of a.txt", lines: [1, 2] });

    TestBed.resetTestingModule();
    fixture.nativeElement.remove();
    const second = setup();
    for (const key of ["ArrowDown", "ArrowDown"]) second.viewport().dispatchEvent(new KeyboardEvent("keydown", { key, shiftKey: key === "ArrowDown" }));
    expect([...second.view.chosenLines()]).toEqual([1, 2]);
    await second.run("stage-change");
    expect(second.store.writeLines).toHaveBeenLastCalledWith("a", "stage", expect.objectContaining({ lines: [1, 2] }));
    expect(viewport).toBeTruthy();
  });

  it("unstages in a staged diff, and asks before it discards", async () => {
    const staged = setup(openOf(textDiff("a.txt"), "staged"));
    await staged.run("stage-change");
    await staged.run("stage-change");
    expect(staged.store.writeLines).toHaveBeenLastCalledWith("a", "unstage", expect.objectContaining({ lines: [1, 2] }));
    await staged.run("discard-cursor");
    expect(staged.actions.copyMessage()).toBe("Unstage the file to discard its changes.");

    TestBed.resetTestingModule();
    staged.fixture.nativeElement.remove();
    const { run, store } = setup();
    await run("discard-cursor");
    await run("discard-cursor");
    expect(store.askConfirmation).toHaveBeenCalledOnce();
    expect(store.writeLines).not.toHaveBeenCalled();
  });

  it("writes nothing where staging cannot run, and says why", async () => {
    for (const [open, reason] of [
      [openOf(textDiff("a.txt"), "commit"), "Open the uncommitted changes to stage."],
      [openOf(binaryDiff("b.bin")), "A binary file or an image cannot be split; use the whole file."],
      [openOf(textDiff("a.txt", { conflicted: true })), "A file in conflict has no staging actions."],
    ] as const) {
      TestBed.resetTestingModule();
      const { run, actions, store, fixture } = setup(open);
      await run("stage-change");
      expect(actions.copyMessage()).toBe(reason);
      expect(store.writeLines).not.toHaveBeenCalled();
      fixture.nativeElement.remove();
    }
  });

  it("hands the list's cursor on only when a key takes the last lines of the file", async () => {
    const one = openOf(textDiff("a.txt", { kinds: " -+ ", lines: ["a", "b", "c", "d"] }));
    const { run, list } = setup(one);
    await run("stage-change");
    await run("stage-change");
    expect(list.leaving).toHaveBeenCalledWith("stage", [expect.objectContaining({ path: "a.txt" })]);

    TestBed.resetTestingModule();
    const two = setup();
    await two.run("stage-change");
    await two.run("stage-change");
    expect(two.list.leaving).not.toHaveBeenCalled();
  });

  it("keeps the line cursor where it is when Escape lets go of the chosen lines", async () => {
    for (const command of ["go-back", "close-diff"]) {
      TestBed.resetTestingModule();
      const { run, view, viewport, fixture } = setup();
      await run("next-change");
      await run("next-change");
      viewport().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", shiftKey: true, bubbles: true }));
      await settled(fixture);
      const cursor = view.cursor();
      expect(view.chosenLines().size).toBeGreaterThan(0);
      await run(command);
      expect([view.chosenLines().size, view.cursor()]).toEqual([0, cursor]);
      fixture.nativeElement.remove();
    }
  });

  it("puts the cursor on the first change and gives the diff the focus from the buttons of the next and previous file", async () => {
    const { host, view, fixture, store } = setup();
    for (const [button, path] of [["next-file", "b.bin"], ["next-file", "c.txt"], ["previous-file", "b.bin"], ["previous-file", "a.txt"]]) {
      // A click that leaves the focus where it was, as WebKit does.
      (document.activeElement as HTMLElement | null)?.blur();
      host.querySelector<HTMLElement>(`[data-testid="${button}"]`)!.click();
      await settled(fixture);
      expect(store.activeDiff()!.file.path).toBe(path);
      expect(host.contains(document.activeElement)).toBe(true);
      if (path.endsWith(".txt")) expect(view.cursor()).toBe(1);
    }
  });

  /** Three changes far apart: five removed and five added lines, a tall one of forty lines, and one line. */
  const FAR = [" ".repeat(100), "-----+++++", " ".repeat(100), "+".repeat(40), " ".repeat(100), "+", " ".repeat(100)].join("");

  /** A view of ten rows over the three changes, which keeps the place that it is scrolled to. */
  function tall(layout: "unified" | "sideBySide", kind = "commit") {
    const made = setup(openOf(textDiff("a.txt", { kinds: FAR, lines: FAR.split("").map((_, index) => `line ${index}`) }), kind, { wholeFile: true }));
    made.store.diffLayout.set(layout);
    made.fixture.detectChanges();
    const element = made.host.querySelector<HTMLElement>(".diff-viewport")!;
    Object.defineProperty(element, "scrollTop", { configurable: true, writable: true, value: 0 });
    vi.spyOn(CdkVirtualScrollViewport.prototype, "scrollToOffset").mockImplementation((offset) => void (element.scrollTop = offset));
    const run = async (command: string) => {
      made.actions.command(command, element).run();
      await settled(made.fixture);
    };
    const step = async (command: string) => {
      Object.defineProperty(element, "clientHeight", { configurable: true, value: 200 });
      await run(command);
      return [made.view.cursor(), element.scrollTop];
    };
    return { ...made, element, step };
  }

  // The rows of the first change are 100 to 109 in one column and 100 to 104 side by side; the tall one starts 100 rows further.
  it.each([["unified", 2000, 4160, 6910], ["sideBySide", 1950, 4060, 6810]] as const)("shows the change of a step in the middle, a taller one from its top, in the %s view", async (layout, small, high, last) => {
    const { step } = tall(layout);
    expect(await step("next-change")).toEqual([100, small]);
    expect(await step("next-change")).toEqual([210, high]);
    expect(await step("next-change")).toEqual([350, last]);
    expect(await step("previous-change")).toEqual([210, high]);
    expect(await step("previous-change")).toEqual([100, small]);
  });

  it("scrolls by half of the view and moves no cursor, and the next step goes on from the change that the last one reached", async () => {
    const { step, element, view, actions, list } = tall("unified", "unstaged");
    await step("next-change");
    // With the rows that head each change, the tall one starts at row 212 and is shown from two rows above it.
    expect(await step("next-change")).toEqual([210, 4200]);
    for (let stroke = 0; stroke < 4; stroke++) await step("scroll-down");
    expect([view.cursor(), element.scrollTop]).toEqual([210, 4600]);
    // The cursor is off the screen, and the step still goes from it: backwards too, to the change before the tall one.
    expect((await step("previous-change"))[0]).toBe(100);
    await step("next-change");
    for (let stroke = 0; stroke < 4; stroke++) await step("scroll-down");
    expect((await step("next-change"))[0]).toBe(350);
    const at = element.scrollTop;
    expect(await step("scroll-up")).toEqual([350, at - 100]);
    expect(list.toFile).not.toHaveBeenCalled();
    expect(actions.copyMessage()).toBe("");
  });

  it("stages the whole file by Space and a part of it by Shift+Space, pressed in the diff", async () => {
    const { store, viewport, fixture } = setup();
    const writeFiles = vi.fn(async () => true);
    Object.assign(store, { writeFiles });
    const stop = TestBed.inject(Keys).listen();
    const press = async (shiftKey: boolean) => {
      viewport().dispatchEvent(new KeyboardEvent("keydown", { key: " ", code: "Space", shiftKey, bubbles: true, cancelable: true }));
      await settled(fixture);
    };
    // The first stroke only puts the cursor on a change.
    await press(true);
    await press(true);
    expect(store.writeLines).toHaveBeenCalledOnce();
    expect(writeFiles).not.toHaveBeenCalled();
    await press(false);
    expect(writeFiles).toHaveBeenCalledWith("a", "stage", [expect.objectContaining({ path: "a.txt" })], "unstaged");
    expect(store.writeLines).toHaveBeenCalledOnce();
    stop();
  });

  it("says why it cannot scroll with no diff", () => {
    const { actions, activeDiff, fixture } = setup();
    activeDiff.set(null);
    fixture.detectChanges();
    for (const command of ["scroll-down", "scroll-up"]) expect(actions.command(command).unavailable).toBe("Open a diff first.");
  });

  it("switches the whole file and the layout by their commands", async () => {
    const { run, store } = setup();
    await run("whole-file");
    expect(store.setWholeFile).toHaveBeenLastCalledWith("a", true);
    await run("whole-file");
    expect(store.setWholeFile).toHaveBeenLastCalledWith("a", false);
    await run("toggle-layout");
    expect(store.setDiffLayout).toHaveBeenLastCalledWith("sideBySide");
  });

  it("names the keys of the key map in its hint, with the signs of the system", () => {
    const windows = setup();
    const hint = () => windows.host.querySelector('[data-testid="choice-hint"]')!;
    expect(keysIn(hint())).toBe("Shift+Up Shift+Down");
    expect(hint().getAttribute("title")).toBe("Shift+click chooses a range and Ctrl+click adds or removes a line. Shift+Space stages the chosen lines, or the change at the cursor. Space stages the whole file. Delete discards, after a question.");
    windows.fixture.nativeElement.remove();

    TestBed.resetTestingModule();
    vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
    const mac = setup(openOf(textDiff("a.txt"), "staged"));
    expect(mac.host.querySelector('[data-testid="choice-hint"]')!.getAttribute("title")).toBe("Shift+click chooses a range and Command+click adds or removes a line. Shift+Space unstages the chosen lines, or the change at the cursor. Space unstages the whole file.");
  });
});
