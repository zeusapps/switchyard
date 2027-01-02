import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import type { RepositoryTab } from "../../core/repository-types";
import { AppStore } from "../../state/app.store";
import { tab } from "../../state/fake-repository-service";
import { keysIn } from "../keyboard/keys-in";
import { TabBar } from "./tab-bar";

const member = (id: string, shortName: string, overrides: Partial<RepositoryTab> = {}) =>
  tab(id, { group: "g", groupName: "Project", shortName, isMain: false, ...overrides });

function setup(tabs: RepositoryTab[], panels: object = {}) {
  // jsdom has no ResizeObserver.
  vi.stubGlobal("ResizeObserver", class { observe = () => undefined; disconnect = () => undefined; });
  const store = {
    keyLayout: () => "default",
    tabs: signal(tabs), activeId: signal(tabs[0]?.id ?? null), name: () => "Switchyard", theme: () => "system", shownKind: () => "dark", overlay: () => null, renaming: () => null, agentsAt: () => [], keyHints: () => true, sidebarCollapsed: () => false, detailsCollapsed: () => false, ...panels,
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
  const fixture = TestBed.createComponent(TabBar);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

const all = (root: Element, selector: string) => Array.from(root.querySelectorAll(selector));
const texts = (root: Element, selector: string) => all(root, selector).map((element) => element.textContent!.trim());

it("shows a group as the project name and the short names, apart from the plain tabs", () => {
  const root = setup([member("main", "Main", { isMain: true }), member("one", "ABC-101"), tab("Other")]);

  const group = root.querySelector('[data-testid="tab-group"]')!;
  expect(group.getAttribute("aria-label")).toBe("Project");
  expect(texts(group, '[data-testid="tab-group-name"]')).toEqual(["Project"]);
  expect(texts(group, '[role="tab"] .label')).toEqual(["Main", "ABC-101"]);
  expect(texts(root, '[data-testid="tab"] .label')).toEqual(["Main", "ABC-101", "Other"]);
  expect(all(root, '[role="tab"]')).toHaveLength(3);
});

it("marks a tab with changes with the number of files, and no tab without them or with a number that is not known", () => {
  const root = setup([tab("one", { changedFiles: 1 }), tab("many", { changedFiles: 12 }), tab("none", { changedFiles: 0 }), tab("unknown")]);

  const marks = all(root, '[data-testid="tab"]').map((element) => element.querySelector('[data-testid="tab-changes"]')?.getAttribute("aria-label") ?? null);
  expect(marks).toEqual(["1 changed file", "12 changed files", null, null]);
  expect(root.querySelector('[data-testid="tab-changes"]')!.getAttribute("title")).toBe("1 changed file");
});

it("shows the parent folder for plain tabs of the same folder name only", () => {
  const root = setup([
    member("main", "Main", { isMain: true, name: "same" }),
    tab("first", { name: "same", shortName: "same", parentName: "one" }),
    tab("second", { name: "same", shortName: "same", parentName: "two" }),
  ]);

  expect(texts(root, ".parent")).toEqual(["one", "two"]);
});

it("colors a single tab that has a color, and leaves the tabs of a group to their frame", () => {
  const root = setup([member("main", "Main", { isMain: true, groupColor: 2 }), tab("Single", { groupColor: 5 }), tab("Plain")]);

  const tabs = all(root, '[data-testid="tab"]') as HTMLElement[];
  expect(tabs.map((element) => element.getAttribute("data-color"))).toEqual([null, "5", null]);
  expect(tabs.map((element) => element.classList.contains("colored"))).toEqual([false, true, false]);
});

it("shows the key of the command panel on Commands, and no badge with the key hints turned off", () => {
  const commands = (root: HTMLElement) => keysIn(root.querySelector('[data-testid="commands"]')!);

  expect(commands(setup([tab("one")]))).toBe("Ctrl+P");
  TestBed.resetTestingModule();
  expect(commands(setup([tab("one")], { keyHints: () => false }))).toBe("");
});

it("has a button for each side panel that says whether it is open and collapses it", () => {
  const sidebarCollapsed = signal(false);
  const setSidebarCollapsed = vi.fn((collapsed: boolean) => sidebarCollapsed.set(collapsed));
  const root = setup([tab("one")], { sidebarCollapsed, detailsCollapsed: () => true, setSidebarCollapsed });
  const sidebar = root.querySelector<HTMLButtonElement>('[data-testid="toggle-sidebar"]')!;
  const details = root.querySelector('[data-testid="toggle-details"]')!;

  expect([sidebar.getAttribute("aria-label"), sidebar.getAttribute("aria-pressed"), sidebar.title]).toEqual(["Sidebar", "true", "Collapse sidebar (Ctrl+B)"]);
  expect([details.getAttribute("aria-label"), details.getAttribute("aria-pressed"), details.getAttribute("title")]).toEqual(["Details panel", "false", "Show details panel (Ctrl+Alt+B)"]);
  sidebar.click();
  expect(setSidebarCollapsed).toHaveBeenCalledWith(true);
});
