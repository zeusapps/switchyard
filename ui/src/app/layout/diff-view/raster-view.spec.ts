import { signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { AppStore } from "../../state/app.store";
import type { OpenDiff } from "../../state/with-diff";
import { Keys } from "../keyboard/keys";
import { keysIn } from "../keyboard/keys-in";
import { Actions } from "../overlays/actions";
import { DiffView } from "./diff-view";

/** The frames of the test page have no size of their own: each is this wide and high, in a diff view of the height of ROOM. */
const FRAME = { width: 420, height: 320 };
const ROOM = 600;

const image = (data: string) => ({ mediaType: "image/png", data });
const openOf = (path: string, extra: object = {}) =>
  ({
    target: { kind: "unstaged", hash: "0123456789" },
    file: { path, oldPath: null, status: "modified" },
    status: "ready",
    diff: { path, oldPath: null, status: "modified", kind: "binary", hash: "h", kinds: "", lines: [], untracked: false, conflicted: false, oldSize: 1, newSize: 2, oldImage: image("b2xk"), newImage: image("bmV3"), ...extra },
    error: null, wholeFile: false, folds: {}, tokens: null, markdownView: "rendered", markdownPreview: null, markdownChangeIndex: 0,
  }) as unknown as OpenDiff;

describe("the zoom of an image preview", () => {
  beforeAll(() => {
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
    vi.stubGlobal("devicePixelRatio", 1);
  });
  afterAll(() => vi.unstubAllGlobals());

  function setup(first = openOf("shot.png")) {
    const activeDiff = signal<OpenDiff | null>(first);
    const store = {
      keyLayout: () => "default", sidebarCollapsed: () => false, detailsCollapsed: () => false, activeOpenSpec: () => null, openSpecs: () => ({}),
      activeDiff, activeChosen: () => null, activeChanges: () => null, activeId: () => "a", tabs: () => [], calmMode: () => false, automaticUpdateChecks: () => true, authorPictures: () => true, activeSelection: () => null, activeGraph: () => null,
      activeComparison: () => null, activeStatus: () => null, activeDraftRunning: () => false, activeDraftReason: () => null, references: () => ({}), operations: () => ({}), integrating: () => ({}), codeThemes: () => ({ light: null, dark: null }), overlay: () => null, writes: () => ({}),
      diffLayout: () => "unified", ignoreWhitespace: () => false, loadFileIcons: vi.fn(), fileIconFor: () => () => null, fileListMode: () => "path", activeCollapsedFolders: () => [], activeSummary: () => null,
      activeWorkingTreeSelected: () => true, keyHints: () => true,
    };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
    const fixture: ComponentFixture<DiffView> = TestBed.createComponent(DiffView);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const actions = TestBed.inject(Actions);
    const stop = TestBed.inject(Keys).listen();
    const element = <T extends Element = HTMLElement>(id: string) => host.querySelector<T & HTMLElement>(`[data-testid="${id}"]`)!;
    const room = { height: ROOM };
    /** Lets a side's picture arrive with this natural size. */
    const load = (side: "before" | "after", width: number, height: number) => {
      const picture = element<HTMLImageElement>(`preview-image-${side}`);
      const canvas = picture.parentElement!;
      Object.defineProperty(element("diff-special"), "clientHeight", { configurable: true, get: () => room.height });
      Object.defineProperty(canvas, "clientWidth", { configurable: true, value: FRAME.width });
      Object.defineProperty(canvas, "clientHeight", { configurable: true, value: FRAME.height });
      Object.defineProperty(picture, "naturalWidth", { configurable: true, value: width });
      Object.defineProperty(picture, "naturalHeight", { configurable: true, value: height });
      picture.dispatchEvent(new Event("load"));
      fixture.detectChanges();
    };
    const level = () => host.querySelector('[data-testid="zoom-level"]')?.textContent ?? null;
    const click = (id: string) => {
      element(id).click();
      fixture.detectChanges();
    };
    const press = (key: string, code = key, more: KeyboardEventInit = {}) => {
      const event = new KeyboardEvent("keydown", { key, code, bubbles: true, cancelable: true, ...more });
      element("diff-special").dispatchEvent(event);
      fixture.detectChanges();
      return event;
    };
    const transform = (side: "before" | "after") => element(`preview-image-${side}`).style.transform;
    const done = () => {
      stop();
      fixture.destroy();
      host.remove();
    };
    return { store, fixture, host, actions, element, load, level, click, press, transform, activeDiff, room, done };
  }

  const both = (view: ReturnType<typeof setup>, width = 2000, height = 1000) => {
    view.load("before", width, height);
    view.load("after", width, height);
  };

  it("opens fitted, with the percentage, named controls and their keys", () => {
    const view = setup();
    expect(view.level()).toBeNull();
    both(view);
    // 400 of 2000 pixels fit beside the padding.
    expect(view.level()).toBe("20%");
    expect(view.transform("after")).toBe("");
    expect(view.host.querySelector('[data-testid="zoom-level"]')!.getAttribute("role")).toBe("status");
    const names = ["zoom-out", "zoom-in", "zoom-fit", "zoom-width", "zoom-actual"].map((id) => [view.element(id).getAttribute("aria-label") ?? view.element(id).textContent!.trim(), keysIn(view.element(id))]);
    expect(names).toEqual([["Zoom out", "-"], ["Zoom in", "="], ["Fit", "0"], ["Fit to the width", "2"], ["Actual size, 100%", "1"]]);
    view.done();
  });

  it("zooms both sides alike, up to the limits, and shows the control there as unavailable", () => {
    const view = setup();
    both(view);
    expect(view.element("zoom-out").getAttribute("aria-disabled")).toBe("true");
    view.click("zoom-actual");
    expect(view.level()).toBe("100%");
    expect(view.transform("after")).toBe("translate(-790px, -340px) scale(1, 1)");
    expect(view.transform("before")).toBe(view.transform("after"));
    for (let step = 0; step < 12; step++) view.click("zoom-in");
    expect([view.level(), view.element("zoom-in").getAttribute("aria-disabled")]).toEqual(["800%", "true"]);
    expect(view.element("preview-image-after").closest(".raster-canvas")!.classList).toContain("sharp");
    view.click("zoom-fit");
    expect([view.level(), view.transform("after")]).toEqual(["20%", ""]);
    view.done();
  });

  it("shows a small picture at its actual size, which can be zoomed in", () => {
    const view = setup();
    both(view, 32, 32);
    expect(view.level()).toBe("100%");
    // Fitted at its actual size, it is in the middle of its frame, drawn as at 100% and with sharp pixels.
    const inTheMiddle = "translate(194px, 144px) scale(1, 1)";
    expect(view.transform("after")).toBe(inTheMiddle);
    expect(view.element("preview-image-after").closest(".raster-canvas")!.classList).toContain("sharp");
    view.click("zoom-actual");
    expect(view.transform("after")).toBe(inTheMiddle);
    view.click("zoom-in");
    expect(view.level()).toBe("150%");
    view.done();
  });

  it("runs each command by its key only while a picture is shown, and takes a key of the key file", async () => {
    const view = setup();
    // No picture yet: the keys are left alone.
    expect([view.press("=", "Equal").defaultPrevented, view.press("1", "Digit1").defaultPrevented]).toEqual([false, false]);
    expect(view.actions.command("zoom-in").unavailable).toBeTruthy();
    both(view);
    for (const [key, code, level] of [["=", "Equal", "25%"], ["-", "Minus", "20%"], ["1", "Digit1", "100%"], ["0", "Digit0", "20%"], ["2", "Digit2", "20%"]]) {
      expect(view.press(key, code).defaultPrevented).toBe(true);
      expect(view.level()).toBe(level);
    }
    expect(view.actions.commands().filter((action) => action.id.startsWith("zoom-")).map((action) => action.shortcut)).toEqual(["=", "-", "0", "2", "1"]);
    Object.assign(view.store, { readKeyFile: async () => ({ entries: [{ command: "zoom-actual", keys: ["Z"] }], faults: [] }) });
    await view.actions.loadKeys();
    view.press("z", "KeyZ");
    expect(view.level()).toBe("100%");
    view.press("0", "Digit0");
    view.press("1", "Digit1");
    expect(view.level()).toBe("20%");
    view.done();
  });

  it.each([
    ["Shift and =", "+", "Equal", true, "25%"],
    ["the plus of the number pad", "+", "NumpadAdd", false, "25%"],
    ["the minus of the number pad", "-", "NumpadSubtract", false, "20%"],
  ])("zooms by %s", (_, key, code, shiftKey, level) => {
    const view = setup();
    both(view);
    if (level === "20%") view.click("zoom-in");
    expect(view.press(key, code, { shiftKey }).defaultPrevented).toBe(true);
    expect(view.level()).toBe(level);
    view.done();
  });

  it("leaves the plus and the minus to a field in which the user types", () => {
    const view = setup();
    both(view);
    const field = view.element("diff-special").appendChild(document.createElement("input"));
    for (const [key, code, shiftKey] of [["+", "Equal", true], ["+", "NumpadAdd", false], ["-", "NumpadSubtract", false], ["-", "Minus", false]] as const) {
      const event = new KeyboardEvent("keydown", { key, code, shiftKey, bubbles: true, cancelable: true });
      field.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
    }
    view.fixture.detectChanges();
    expect(view.level()).toBe("20%");
    view.done();
  });

  it("moves a picture that is larger than its frame by the arrows, and leaves them alone for a fitted one", () => {
    const view = setup();
    both(view);
    expect(view.press("ArrowLeft", "ArrowLeft").defaultPrevented).toBe(false);
    view.click("zoom-actual");
    expect(view.press("ArrowRight").defaultPrevented).toBe(true);
    expect(view.transform("after")).toBe("translate(-830px, -340px) scale(1, 1)");
    expect(view.transform("before")).toBe(view.transform("after"));
    for (let step = 0; step < 30; step++) view.press("ArrowLeft");
    expect(view.transform("after")).toBe("translate(0px, -340px) scale(1, 1)");
    // At the left edge Left is still used up, and a chord of the diff is not.
    expect(view.press("ArrowLeft").defaultPrevented).toBe(true);
    const chord = new KeyboardEvent("keydown", { key: "ArrowDown", ctrlKey: true, bubbles: true, cancelable: true });
    const before = view.transform("after");
    view.element("diff-view").dispatchEvent(chord);
    view.fixture.detectChanges();
    expect(view.transform("after")).toBe(before);
    view.done();
  });

  it("fits to the height of the view, and to the width with the picture at its top", () => {
    const view = setup();
    // Taller than the view: the height limits the fit, and the width fit is larger.
    both(view, 800, 3000);
    const fit = Math.round(((parseFloat(view.element("preview-image-after").style.maxHeight)) / 3000) * 100);
    expect(parseFloat(view.element("preview-image-after").style.maxHeight)).toBeGreaterThan(420);
    expect(view.level()).toBe(`${fit}%`);
    view.click("zoom-width");
    expect([view.level(), view.transform("after")]).toEqual(["50%", "translate(10px, 0px) scale(0.5, 0.5)"]);
    // Down to the end, by the arrows.
    for (let step = 0; step < 40; step++) view.press("ArrowDown");
    expect(view.transform("after")).toBe("translate(10px, -1180px) scale(0.5, 0.5)");
    view.click("zoom-fit");
    expect(view.level()).toBe(`${fit}%`);
    view.done();
  });

  it("keeps the way for another file, from its top, and the place for a new content of the same file", () => {
    const view = setup();
    both(view);
    view.click("zoom-actual");
    view.press("ArrowDown");
    view.press("ArrowRight");
    const moved = "translate(-830px, -380px) scale(1, 1)";
    expect(view.transform("after")).toBe(moved);
    view.activeDiff.set(openOf("shot.png", { newImage: image("b3RoZXI=") }));
    view.fixture.detectChanges();
    view.load("after", 2000, 1000);
    expect([view.level(), view.transform("after")]).toEqual(["100%", moved]);
    view.activeDiff.set(openOf("other.png"));
    view.fixture.detectChanges();
    both(view);
    expect([view.level(), view.transform("after")]).toEqual(["100%", "translate(-830px, 0px) scale(1, 1)"]);
    view.done();
  });

  it("starts at the top again after a file without a picture, and keeps the way", () => {
    const view = setup();
    both(view);
    view.click("zoom-actual");
    view.press("ArrowDown");
    view.activeDiff.set(openOf("note.txt", { kind: "modeOnly", oldImage: null, newImage: null, oldSize: 1, newSize: 1 }));
    view.fixture.detectChanges();
    expect(view.level()).toBeNull();
    view.activeDiff.set(openOf("shot.png"));
    view.fixture.detectChanges();
    both(view);
    expect([view.level(), view.transform("after")]).toEqual(["100%", "translate(-790px, 0px) scale(1, 1)"]);
    view.done();
  });
});
