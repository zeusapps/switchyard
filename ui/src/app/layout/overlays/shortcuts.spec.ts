import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { AppStore } from "../../state/app.store";
import { DEFAULT_KEYS, KeyMap } from "./keymap";
import { Shortcuts } from "./shortcuts";

afterEach(() => vi.restoreAllMocks());

function screen() {
  const layout = signal("default");
  const hints = signal(true);
  const store = { keyLayout: layout, setKeyLayout: (id: string) => layout.set(id), keyHints: hints, setKeyHints: (on: boolean) => hints.set(on) };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
  const fixture = TestBed.createComponent(Shortcuts);
  const element = fixture.nativeElement as HTMLElement;
  fixture.detectChanges();
  const all = (selector: string) => Array.from(element.querySelectorAll(selector));
  const listed = () => all('[data-testid="shortcut"]').map((row) => row.getAttribute("data-command")!);
  const keys = (command: string) => all(`[data-testid="shortcut"][data-command="${command}"] app-keys`).map((key) => key.getAttribute("aria-label"));
  const steps = () => all('[data-testid="shortcut-step"]').map((step) => Array.from(step.querySelectorAll(".step, .title, .missing, app-keys")).map((part) => part.getAttribute("aria-label") ?? part.textContent!.trim()).join(" "));
  const filter = (text: string) => {
    const field = element.querySelector<HTMLInputElement>('input[type="text"]')!;
    field.value = text;
    field.dispatchEvent(new Event("input"));
    fixture.detectChanges();
  };
  return { fixture, element, listed, keys, steps, filter, hints, map: TestBed.inject(KeyMap) };
}

describe("the shortcuts screen", () => {
  it("lists every command of the key map once", () => {
    const { listed } = screen();
    expect(listed().sort()).toEqual([...new Set(DEFAULT_KEYS.map((entry) => entry.command))].sort());
  });

  it("shows the user's key, and a new entry of the map without a second change", () => {
    const { keys, map, fixture } = screen();
    map.entries.update((entries) => [...entries.map((entry) => (entry.command === "push" ? { ...entry, windows: "F5" } : entry)), { command: "abort-operation", place: "window" as const, windows: "F8", mac: "F8" }]);
    fixture.detectChanges();
    expect(keys("push")).toEqual(["F5"]);
    expect(keys("abort-operation")).toEqual(["F8"]);
  });

  it("shows the steps with their keys, and says when a command has no key", () => {
    const { steps, map, fixture } = screen();
    expect(steps()).toHaveLength(6);
    expect(steps()[0]).toBe("Go to the uncommitted changes Go to the uncommitted changes Ctrl+`");
    expect(steps()[3]).toBe("Stage what is right Stage or unstage Space Stage or unstage the change or the chosen lines Shift+Space");
    expect(steps()[1]).toBe("Read the changes, file by file Go in Right Enter Next change Ctrl+Down Scroll changes down Ctrl+Shift+Down Scroll changes up Ctrl+Shift+Up Next file Alt+Down Go back Left Esc");
    expect(steps().join(" ")).not.toContain("not available");
    expect(steps()[5]).toBe("Push Push Ctrl+G P");
    map.entries.update((entries) => entries.filter((entry) => entry.command !== "push"));
    fixture.detectChanges();
    expect(steps()[5]).toBe("Push Push No key");
  });

  it("filters by the words of a command or a key", () => {
    const { listed, filter, element } = screen();
    filter("stash");
    expect(listed()).toEqual(["stash", "pop"]);
    filter("ctrl+f");
    expect(listed()).toEqual(["find"]);
    filter("zzz");
    expect(element.textContent).toContain("No matches");
  });

  it("changes the layout and the key hints by its controls, and lists the keys of the new layout at once", () => {
    const { element, keys, hints, fixture } = screen();
    const layouts = () => Array.from(element.querySelectorAll<HTMLButtonElement>('[aria-label="Key layout"] button'));
    expect(layouts().map((button) => [button.textContent!.trim(), button.getAttribute("aria-pressed")])).toEqual([["Default", "true"], ["Left hand (WASD)", "false"]]);
    layouts()[1].click();
    fixture.detectChanges();
    expect(layouts()[1].getAttribute("aria-pressed")).toBe("true");
    expect(keys("next-change")).toEqual(["S", "Ctrl+Down"]);
    const box = element.querySelector<HTMLInputElement>('[role="switch"]')!;
    expect(box.checked).toBe(true);
    box.click();
    expect(hints()).toBe(false);
  });

  it("writes a Mac's signs on a Mac", () => {
    vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
    expect(screen().keys("command-panel")).toEqual(["Command+P"]);
  });
});
