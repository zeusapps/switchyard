import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { AppStore } from "../../state/app.store";
import { KeyMap } from "../overlays/keymap";
import { keysIn } from "./keys-in";
import { RefActions } from "../overlays/ref-actions";
import { RepoToolbar } from "../repo-toolbar/repo-toolbar";

afterEach(() => vi.restoreAllMocks());

function toolbar() {
  const on = { enabled: true, reason: null, working: false };
  const hints = signal(true);
  const store = {
    keyLayout: () => "default",
    keyHints: hints, activeWaiting: () => null,
    activeToolbar: () => ({ ahead: 0, behind: 0, buttons: { fetch: on, pull: on, push: on, updateAll: on, branch: on, stash: on, pop: on } }),
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }, { provide: RefActions, useValue: {} }] });
  const fixture = TestBed.createComponent(RepoToolbar);
  const badges = () => {
    fixture.detectChanges();
    return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll("app-key-hint:not([hidden])")).map((badge) => keysIn(badge));
  };
  return { fixture, badges, hints, map: TestBed.inject(KeyMap) };
}

describe("the badges of buttons", () => {
  it("show the two strokes of the series of each button of the toolbar", () => {
    expect(toolbar().badges()).toEqual(["Ctrl+G F", "Ctrl+G D", "Ctrl+G P", "Ctrl+G B", "Ctrl+G H", "Ctrl+G U"]);
  });

  it("show a Mac's signs on a Mac, and name the keys by their words", () => {
    vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
    const { badges, fixture } = toolbar();
    expect(badges()[0]).toBe("Command+G F");
    expect(Array.from((fixture.nativeElement as HTMLElement).querySelector("app-key-hint")!.querySelectorAll("[data-cap]")).map((cap) => cap.getAttribute("data-cap"))).toEqual(["⌘", "G", "F"]);
  });

  it("follow the user's key, go with a removed one, and go altogether when turned off", () => {
    const { badges, hints, map, fixture } = toolbar();
    map.entries.update((entries) => entries.filter((entry) => entry.command !== "pop").map((entry) => (entry.command === "fetch" ? { ...entry, windows: "F5" } : entry)));
    expect(badges()).toEqual(["F5", "Ctrl+G D", "Ctrl+G P", "Ctrl+G B", "Ctrl+G H"]);
    hints.set(false);
    expect(badges()).toEqual([]);
    // The button keeps its name: the badge has no text, and a screen reader does not see it.
    expect((fixture.nativeElement as HTMLElement).querySelector('[data-testid="toolbar-fetch"]')!.textContent!.trim()).toBe("Fetch");
  });
});
