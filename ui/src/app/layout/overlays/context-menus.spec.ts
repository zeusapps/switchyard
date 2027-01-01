import { Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { MenuItem } from "../../shared/menu-target";
import { AppStore } from "../../state/app.store";
import { ContextMenus } from "./context-menus";

@Component({ selector: "app-rows", imports: [ContextMenus, MenuItem], template: `<div appContextMenus><div class="wip" [menuTarget]="target"></div><input /></div>` })
class Rows {
  readonly target = { kind: "uncommitted" as const };
}

describe("the menu of the uncommitted changes that waits for its read", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["a held key that repeats and the release of the keys", 1, [new KeyboardEvent("keydown", { key: "F10", repeat: true, bubbles: true }), new KeyboardEvent("keyup", { key: "F10", bubbles: true }), new MouseEvent("mouseup", { bubbles: true })]],
    ["a later press of the mouse", 0, [new MouseEvent("mousedown", { bubbles: true })]],
    ["a later press of a key", 0, [new KeyboardEvent("keydown", { key: "Escape", bubbles: true })]],
  ])("after %s opens %i time(s)", async (_, times, events) => {
    vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
    let answer!: (value: unknown) => void;
    const store = {
      activeId: () => "a", overlay: signal(null), tabs: () => [], shownWorkingChanges: () => null, showMenu: vi.fn(), setNotice: vi.fn(), dismissOverlay: vi.fn(),
      readWorkingChanges: () => new Promise((resolve) => (answer = resolve)),
    };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
    const fixture = TestBed.createComponent(Rows);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    const row = fixture.nativeElement.querySelector(".wip") as HTMLElement;
    const field = fixture.nativeElement.querySelector("input") as HTMLElement;

    // The press that opens the menu.
    row.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 2 }));
    row.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, button: 2 }));
    for (const event of events) field.dispatchEvent(event);
    answer({ key: "unstaged|staged", parts: [] });
    await new Promise((resolve) => setTimeout(resolve));

    expect(store.showMenu).toHaveBeenCalledTimes(times);
    fixture.destroy();
    fixture.nativeElement.remove();
  });
});
