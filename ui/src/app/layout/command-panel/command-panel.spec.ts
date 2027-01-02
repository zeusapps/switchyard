import { ApplicationRef, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { AppStore } from "../../state/app.store";
import { Action, Actions } from "../overlays/actions";
import { CommandPanel } from "./command-panel";

const action = (id: string, title: string, group = "Branch"): Action => ({ id, group, title, run: () => {} });

describe("CommandPanel", () => {
  beforeAll(() => {
    Element.prototype.scrollIntoView = () => {};
  });

  function setup(page: "light" | "dark" | "keys" | null = null) {
    const commands = signal<Action[]>([action("open", "Open repository", "Repository")]);
    const run = vi.fn();
    const find = (text = ""): Action => ({ id: "find-query", group: "Search", title: `Find commits for “${text}”`, run: () => run(text) });
    const store = {
      keyHints: () => false,
      darkTheme: () => "switchyard", lightTheme: () => "switchyard", shownKind: () => "dark",
      previewColorTheme: vi.fn(), clearColorThemePreview: () => {}, dismissOverlay: () => {},
    };
    const registry = { commands, themes: () => [action("switchyard", "Switchyard", "Theme"), action("nord", "Nord", "Theme"), action("zenburn", "Zenburn", "Theme")], searchable: () => true, find,
      layouts: () => [{ ...action("default", "Default", "Keys"), run: () => run("default") }, action("left-hand", "Left hand (WASD)", "Keys")], currentLayout: () => "left-hand",
    };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }, { provide: Actions, useValue: registry }] });
    const fixture = TestBed.createComponent(CommandPanel);
    fixture.componentRef.setInput("initialPage", page);
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector("input") as HTMLInputElement;
    const type = (text: string) => {
      input.value = text;
      input.dispatchEvent(new Event("input"));
      fixture.detectChanges();
    };
    const press = (key: string) => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
      fixture.detectChanges();
    };
    const titles = () => [...fixture.nativeElement.querySelectorAll("[role=option] .title")].map((node) => (node as HTMLElement).textContent);
    const marked = () => (fixture.nativeElement.querySelector("[aria-selected=true] .title") as HTMLElement | null)?.textContent;
    const load = (...more: Action[]) => {
      commands.update((list) => [...list, ...more]);
      fixture.detectChanges();
    };
    return { fixture, type, press, titles, marked, load, commands, run, store };
  }

  it("draws the window at once when Enter runs an entry, so that the panel is gone before the next key", () => {
    const { fixture, commands } = setup();
    const ran = vi.fn();
    commands.set([{ ...action("mine", "mine"), run: ran }]);
    fixture.detectChanges();
    const draw = vi.spyOn(TestBed.inject(ApplicationRef), "tick");
    const input = fixture.nativeElement.querySelector("input") as HTMLInputElement;
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect(ran.mock.invocationCallOrder[0]).toBeLessThan(draw.mock.invocationCallOrder[0]);
  });

  it("keeps the first entry marked while the mark is not moved, so entries that arrive later are ranked in", () => {
    const { type, titles, marked, load } = setup();
    type("topic");
    expect(titles()).toEqual(["Find commits for “topic”"]);

    load(action("branch-one", "topic-one"), action("branch-two", "topic-two"));

    expect(titles()).toEqual(["topic-one", "topic-two", "Find commits for “topic”"]);
    expect(marked()).toBe("topic-one");
  });

  it("keeps a mark the user moved on its entry when entries arrive or leave", () => {
    const { type, press, marked, load, commands, fixture } = setup();
    load(action("branch-one", "topic-one"), action("branch-two", "topic-two"));
    type("topic");
    press("ArrowDown");
    expect(marked()).toBe("topic-two");

    load(action("branch-zero", "topic-zero"));
    expect(marked()).toBe("topic-two");
    commands.update((list) => list.filter((entry) => entry.id !== "branch-one"));
    fixture.detectChanges();
    expect(marked()).toBe("topic-two");
  });

  it("marks the first entry again when the query changes after the user moved the mark", () => {
    const { type, press, marked, load, commands, fixture } = setup();
    load(action("branch-one", "topic-one"), action("branch-two", "topic-two"));
    type("topic");
    press("ArrowDown");
    expect(marked()).toBe("topic-two");

    type("topic-");
    expect(marked()).toBe("topic-one");
    commands.update((list) => [action("branch-three", "topic-three-"), ...list]);
    fixture.detectChanges();
    expect(marked()).toBe("topic-three-");
  });

  it("ranks in an entry that arrives after the user returns to the query the mark was moved for", () => {
    const { type, press, marked, load, commands, fixture } = setup();
    load(action("branch-one", "topic-one"), action("branch-two", "topic-two"));
    type("topic");
    press("ArrowDown");
    type("topicx");
    type("topic");
    expect(marked()).toBe("topic-one");

    commands.update((list) => [action("branch-alpha", "topic-alpha"), ...list]);
    fixture.detectChanges();
    expect(marked()).toBe("topic-alpha");
  });

  it("does not move the mark for a hover without pointer movement, and moves it for one with movement", () => {
    const { type, titles, marked, load, fixture } = setup();
    type("topic");
    const options = () => fixture.nativeElement.querySelectorAll("[role=option]") as NodeListOf<HTMLElement>;
    load(action("branch-one", "topic-one"), action("branch-two", "topic-two"));
    options()[1].dispatchEvent(new MouseEvent("mousemove", { bubbles: true }));
    fixture.detectChanges();
    expect(marked()).toBe("topic-one");

    Object.defineProperty(MouseEvent.prototype, "movementY", { configurable: true, get: () => 3 });
    options()[1].dispatchEvent(new MouseEvent("mousemove", { bubbles: true }));
    delete (MouseEvent.prototype as { movementY?: number }).movementY;
    fixture.detectChanges();
    expect(marked()).toBe("topic-two");
    expect(titles()).toContain("topic-two");
  });

  it("moves the mark for a hover at a new window position even when the movement is reported as zero", () => {
    const { type, marked, load, fixture } = setup();
    type("topic");
    load(action("branch-one", "topic-one"), action("branch-two", "topic-two"));
    const options = fixture.nativeElement.querySelectorAll("[role=option]") as NodeListOf<HTMLElement>;
    options[1].dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: 10, clientY: 10 }));
    options[1].dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: 10, clientY: 10 }));
    fixture.detectChanges();
    expect(marked()).toBe("topic-one");

    options[1].dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: 10, clientY: 14 }));
    fixture.detectChanges();
    expect(marked()).toBe("topic-two");
  });

  it("marks the current theme on a theme page until the mark is moved", () => {
    const { press, marked } = setup("dark");
    expect(marked()).toBe("Switchyard");

    press("ArrowDown");
    expect(marked()).toBe("Nord");
  });
  it("lists the key layouts with the one in use marked, without a preview, and runs the chosen one", () => {
    const { fixture, titles, marked, press, run, store } = setup("keys");
    expect(fixture.nativeElement.querySelector("h2").textContent).toBe("Key layout");
    expect(titles()).toEqual(["Default", "Left hand (WASD)"]);
    expect(marked()).toBe("Left hand (WASD)");
    expect(fixture.nativeElement.querySelector("[aria-selected=true] strong").textContent).toBe("Current");
    press("ArrowUp");
    press("Enter");
    expect(run).toHaveBeenCalledWith("default");
    expect(store.previewColorTheme).not.toHaveBeenCalled();
  });
});
