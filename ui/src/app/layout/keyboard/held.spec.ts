import { TestBed } from "@angular/core/testing";
import { AppStore } from "../../state/app.store";
import { RefActions } from "../overlays/ref-actions";
import { Keycaps } from "./keycaps";
import { Keys } from "./keys";

let stop = () => {};
afterEach(() => {
  stop();
  vi.restoreAllMocks();
});

function setup(key: string, hint = true) {
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: { overlay: () => null, keyLayout: () => "default" } }, { provide: RefActions, useValue: {} }] });
  stop = TestBed.inject(Keys).listen();
  const fixture = TestBed.createComponent(Keycaps);
  fixture.componentRef.setInput("key", key);
  fixture.componentRef.setInput("hint", hint);
  const lit = () => {
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).classList.contains("lit");
  };
  return { lit };
}

const down = (key: string, options: KeyboardEventInit = {}) => document.body.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, ...options }));
const up = (key: string, options: KeyboardEventInit = {}) => document.body.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true, ...options }));

it("lights the hint whose first stroke uses exactly the held modifiers, until they are released", () => {
  const { lit } = setup("Mod+G F");
  expect(lit()).toBe(false);
  down("Control", { ctrlKey: true });
  expect(lit()).toBe(true);
  // With one more, the held keys are not the ones of the hint.
  down("Shift", { ctrlKey: true, shiftKey: true });
  expect(lit()).toBe(false);
  up("Shift", { ctrlKey: true });
  expect(lit()).toBe(true);
  up("Control");
  expect(lit()).toBe(false);
});

it.each([["Alt+3", { altKey: true }, true], ["Alt+3", { ctrlKey: true }, false], ["Mod+Shift+S", { ctrlKey: true, shiftKey: true }, true], ["Mod+Shift+S", { ctrlKey: true }, false]])("lights %s with %o: %s", (key, held, expected) => {
  const { lit } = setup(key);
  down("x", held);
  expect(lit()).toBe(expected);
});

it("does not count Shift by itself or AltGr, which are both held while typing", () => {
  const shifted = setup("Shift+F6");
  down("Shift", { shiftKey: true });
  expect(shifted.lit()).toBe(false);
  stop();
  TestBed.resetTestingModule();
  const both = setup("Mod+Alt+B");
  down("Control", { ctrlKey: true });
  down("AltGraph", { ctrlKey: true, altKey: true, modifierAltGraph: true });
  expect(both.lit()).toBe(false);
  down("@", { ctrlKey: true, altKey: true, modifierAltGraph: true });
  expect(both.lit()).toBe(false);
  // Ctrl and Alt held by themselves are not AltGr.
  down("Alt", { ctrlKey: true, altKey: true });
  expect(both.lit()).toBe(true);
});

it("ends when the window loses the focus, and lights no key of a menu or a list", () => {
  const { lit } = setup("Mod+P");
  down("Control", { ctrlKey: true });
  expect(lit()).toBe(true);
  window.dispatchEvent(new Event("blur"));
  expect(lit()).toBe(false);
  stop();
  TestBed.resetTestingModule();
  const listed = setup("Mod+P", false);
  down("Control", { ctrlKey: true });
  expect(listed.lit()).toBe(false);
});

it("takes Cmd for the main modifier on a Mac", () => {
  vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
  const { lit } = setup("Mod+P");
  down("Control", { ctrlKey: true });
  expect(lit()).toBe(false);
  down("Meta", { metaKey: true });
  expect(lit()).toBe(true);
});
