import { NO_ERRORS_SCHEMA, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { AppStore } from "../../state/app.store";
import { Mascot } from "../mascot/mascot";
import { dialogKeysOf } from "../keyboard/keys-in";
import { Actions } from "./actions";
import { Overlays } from "./overlays";
import { RefActions } from "./ref-actions";

afterEach(() => {
  document.body.innerHTML = "";
});

// The test page has no modal dialogs.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
});

describe("the key hints of a question", () => {
  function setup() {
    const overlay = signal<object | null>(null);
    const hints = signal(true);
    const store = {
      overlay, activeId: () => null, activeTab: () => null, tabs: () => [{ id: "a", name: "app", path: "/work/app" }], preparedForcePush: () => ({}), references: () => ({}), branchMenu: () => null,
      clearUnopened: vi.fn(), startRename: vi.fn(), agentsAt: () => [], dismissOverlay: () => overlay.set(null), keyHints: hints,
    };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }, { provide: Actions, useValue: { copyMessage: () => "" } }, { provide: RefActions, useValue: {} }] });
    TestBed.overrideComponent(Overlays, { remove: { imports: [Mascot] }, add: { schemas: [NO_ERRORS_SCHEMA] } });
    const fixture = TestBed.createComponent(Overlays);
    document.body.append(fixture.nativeElement);
    const show = async (next: object) => {
      overlay.set(next);
      await fixture.whenStable();
    };
    const shown = () => dialogKeysOf(document.querySelector("dialog")!);
    return { fixture, show, shown, hints };
  }

  it("show Escape on Cancel and Enter on the focused button of the question to close a tab", async () => {
    const { show, shown, hints, fixture } = setup();
    await show({ kind: "question", id: "a" });
    expect(shown()).toEqual(["Cancel: Esc", "Close tab: Enter"]);
    hints.set(false);
    await fixture.whenStable();
    expect(shown()).toEqual([]);
  });

  it("follow the focus in a question that loses work, and leave the button's name alone", async () => {
    const { show, shown, fixture } = setup();
    await show({ kind: "confirm", confirmation: { title: "Discard?", lines: [], items: [], confirm: "Discard", run: vi.fn() } });
    expect(shown()).toEqual(["Cancel: Esc Enter"]);
    document.querySelector<HTMLElement>('[data-testid="confirmation-confirm"]')!.focus();
    await fixture.whenStable();
    expect(shown()).toEqual(["Cancel: Esc", "Discard: Enter"]);
  });
});

describe("a question that Escape closes", () => {
  function setup() {
    const overlay = signal<object | null>(null);
    const store = {
      keyHints: () => false,
      overlay, activeId: () => null, activeTab: () => null, tabs: () => [], preparedForcePush: () => ({}), references: () => ({}), branchMenu: () => null,
      clearUnopened: vi.fn(), startRename: vi.fn(), agentsAt: () => [], dismissOverlay: () => overlay.set(null),
    };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }, { provide: Actions, useValue: { copyMessage: () => "" } }, { provide: RefActions, useValue: {} }] });
    // The mascot of a question has nothing to do with the focus.
    TestBed.overrideComponent(Overlays, { remove: { imports: [Mascot] }, add: { schemas: [NO_ERRORS_SCHEMA] } });
    const fixture = TestBed.createComponent(Overlays);
    document.body.append(fixture.nativeElement);
    fixture.detectChanges();
    const field = document.body.appendChild(document.createElement("input"));
    field.value = "main";
    field.focus();
    field.setSelectionRange(2, 2);
    overlay.set({ kind: "confirm", confirmation: { title: "Sure?", lines: [], items: [], confirm: "Yes", run: vi.fn() } });
    fixture.detectChanges();
    const dialog = document.querySelector("dialog")!;
    // What showModal does in a browser: the focus goes into the dialog.
    dialog.querySelector<HTMLElement>('[data-testid="confirmation-cancel"]')!.focus();
    const escape = () => dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    return { field, escape, dialog };
  }

  it("has given the focus back before the next key", () => {
    const { field, escape } = setup();
    expect(document.activeElement).not.toBe(field);
    escape();
    // No render is waited for between the key and the look at the focus.
    expect(document.activeElement).toBe(field);
  });

  it("sets the caret of the text field that gets the focus back, without which a browser takes no typing there", () => {
    const { field, escape } = setup();
    const caret = vi.spyOn(field, "setSelectionRange");
    escape();
    expect(caret).toHaveBeenCalledWith(2, 2, expect.anything());
  });

  it("puts the caret back where the user left it, when the browser dropped it behind the dialog", () => {
    const { field, escape, dialog } = setup();
    // What a browser does with a modal dialog: the field that gets the focus back has its caret at the start.
    dialog.close = () => {
      dialog.open = false;
      field.setSelectionRange(0, 0);
    };
    escape();
    expect([field.selectionStart, field.selectionEnd]).toEqual([2, 2]);
  });

  it("has given the focus back before the key after the button of the question", () => {
    const { field, dialog } = setup();
    dialog.querySelector<HTMLElement>('[data-testid="confirmation-cancel"]')!.click();
    expect(document.activeElement).toBe(field);
  });
});
