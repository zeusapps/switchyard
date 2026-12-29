import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { AppStore } from "../../state/app.store";
import { Panels } from "./panels";
import { SidePanels } from "./side-panels";

let stop = () => {};
afterEach(() => {
  stop();
  document.body.innerHTML = "";
});

const WINDOW = `
<app-tab-bar><header><button role="tab" aria-selected="true" id="tab">one</button></header></app-tab-bar>
<app-sidebar><div data-testid="sidebar-tree" tabindex="0" id="sidebar"></div></app-sidebar>
<app-main-view>
  <app-repo-toolbar><button id="fetch">Fetch</button></app-repo-toolbar>
  <app-graph-view><div class="list"><div data-testid="graph" tabindex="0" id="graph"></div></div></app-graph-view>
</app-main-view>
<app-details-panel><app-file-list><div data-testid="file-list" tabindex="0" id="files"></div></app-file-list>
  <div data-testid="commit-box"><input data-testid="commit-summary" id="summary"></div>
</app-details-panel>`;

/** The store's two flags, and the `inert` that the workspace gives a collapsed panel. */
function setup() {
  const sidebar = signal(false);
  const details = signal(false);
  const flag = (value: typeof sidebar, root: string) => (collapsed: boolean) => {
    value.set(collapsed);
    document.querySelector(root)!.toggleAttribute("inert", collapsed);
  };
  const store = {
    activeId: () => "a",
    sidebarCollapsed: sidebar,
    detailsCollapsed: details,
    setSidebarCollapsed: flag(sidebar, "app-sidebar"),
    setDetailsCollapsed: flag(details, "app-details-panel"),
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
  document.body.innerHTML = WINDOW;
  const panels = TestBed.inject(Panels);
  stop = panels.listen();
  const sides = TestBed.inject(SidePanels);
  const at = () => document.activeElement?.id;
  const focus = (id: string) => document.getElementById(id)!.focus();
  const state = () => [sidebar(), details()];
  return { panels, sides, at, focus, state };
}

it("collapses and opens each panel on its own", () => {
  const { sides, state } = setup();
  sides.toggle("sidebar");
  expect(state()).toEqual([true, false]);
  sides.toggle("details");
  expect(state()).toEqual([true, true]);
  sides.toggle("sidebar");
  expect(state()).toEqual([false, true]);
});

describe("the command for both", () => {
  it("collapses both, and brings back what was open before", () => {
    const { sides, state } = setup();
    sides.set("details", true);
    sides.toggleBoth();
    expect(state()).toEqual([true, true]);
    sides.toggleBoth();
    expect(state()).toEqual([false, true]);
  });

  it("starts fresh after a panel was opened by hand", () => {
    const { sides, state } = setup();
    sides.set("details", true);
    sides.toggleBoth();
    sides.toggle("details");
    sides.toggleBoth();
    expect(state()).toEqual([true, true]);
    sides.toggleBoth();
    expect(state()).toEqual([true, false]);
  });

  it("opens both when they were collapsed one by one", () => {
    const { sides, state } = setup();
    sides.set("sidebar", true);
    sides.set("details", true);
    sides.toggleBoth();
    expect(state()).toEqual([false, false]);
  });
});

it("moves the focus from a panel that collapses to the main view, and leaves it elsewhere", () => {
  const { sides, at, focus } = setup();
  focus("sidebar");
  sides.toggle("sidebar");
  expect(at()).toBe("graph");
  focus("summary");
  sides.toggleBoth();
  expect(at()).toBe("graph");
  sides.toggleBoth();
  focus("tab");
  sides.toggle("details");
  expect(at()).toBe("tab");
});

it("lets the next and previous panel keys skip a collapsed panel, which stays collapsed", () => {
  const { panels, sides, at, focus, state } = setup();
  sides.toggleBoth();
  focus("tab");
  panels.walk(1);
  expect(at()).toBe("fetch");
  panels.walk(1);
  panels.walk(1);
  expect(at()).toBe("tab");
  panels.walk(-1);
  expect(at()).toBe("graph");
  expect(state()).toEqual([true, true]);
});

it("counts a collapsed panel as not shown, unless the caller will open it", () => {
  const { panels, sides } = setup();
  sides.toggleBoth();
  expect([panels.entry("sidebar"), panels.entry("files"), panels.entry("message")]).toEqual([null, null, null]);
  expect(panels.entry("files", true)?.id).toBe("files");
});
