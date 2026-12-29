import { CUSTOM_ELEMENTS_SCHEMA, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { ResizeHandle } from "../../shared/resize-handle/resize-handle";
import { AppStore } from "../../state/app.store";
import { Workspace } from "./workspace";

afterEach(() => vi.restoreAllMocks());

function setup(width: number, sidebarCollapsed: boolean, detailsCollapsed: boolean, sidebar = 280, details = 360) {
  vi.stubGlobal("innerWidth", width);
  const store = {
    sidebarWidth: signal(sidebar), detailsWidth: signal(details), sidebarCollapsed: signal(sidebarCollapsed), detailsCollapsed: signal(detailsCollapsed),
    activeId: () => null,
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
  // The three panels need a whole store; the grid and its handles do not.
  TestBed.overrideComponent(Workspace, { set: { imports: [ResizeHandle], schemas: [CUSTOM_ELEMENTS_SCHEMA] } });
  const fixture = TestBed.createComponent(Workspace);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const columns = () => root.querySelector<HTMLElement>(".grid")!.style.gridTemplateColumns;
  const upTo = () => Array.from(root.querySelectorAll("app-resize-handle"), (handle) => Number(handle.getAttribute("aria-valuemax")));
  const hidden = () => ["app-sidebar", "app-details-panel"].map((name) => {
    const panel = root.querySelector(name)!;
    expect(panel.hasAttribute("inert")).toBe(panel.classList.contains("collapsed"));
    return panel.classList.contains("collapsed");
  });
  return { store, fixture, columns, upTo, hidden, root };
}

describe("the four states of the side panels", () => {
  it.each([
    [false, false, "280px 0px minmax(0, 1fr) 0px 360px", [480, 640]],
    [true, false, "0px 6px minmax(0, 1fr) 0px 360px", [480, 640]],
    [false, true, "280px 0px minmax(0, 1fr) 6px 0px", [480, 640]],
    [true, true, "0px 6px minmax(0, 1fr) 6px 0px", [480, 640]],
  ] as const)("in a wide window, with the sidebar collapsed %s and the details panel %s", (sidebar, details, columns, upTo) => {
    const made = setup(1600, sidebar, details);
    expect(made.columns()).toBe(columns);
    expect(made.upTo()).toEqual(upTo);
    expect(made.hidden()).toEqual([sidebar, details]);
    // The saved widths are not touched.
    expect([made.store.sidebarWidth(), made.store.detailsWidth()]).toEqual([280, 360]);
  });

  // 800 pixels: 440 for the panels, less the edge of a collapsed one.
  it.each([
    [false, false, "180px 0px minmax(0, 1fr) 0px 260px"],
    [true, false, "0px 6px minmax(0, 1fr) 0px 434px"],
    [false, true, "434px 0px minmax(0, 1fr) 6px 0px"],
    [true, true, "0px 6px minmax(0, 1fr) 6px 0px"],
  ] as const)("in a small window, with the sidebar collapsed %s and the details panel %s", (sidebar, details, columns) => {
    expect(setup(800, sidebar, details, 480, 640).columns()).toBe(columns);
  });
});

it("keeps the content of a collapsed panel at its width, so that it opens as it was left", () => {
  const { root, store, fixture } = setup(1600, true, false, 300);
  const sidebar = root.querySelector<HTMLElement>("app-sidebar")!;
  expect(sidebar.style.minWidth).toBe("300px");
  store.sidebarCollapsed.set(false);
  fixture.detectChanges();
  expect(sidebar.style.minWidth).toBe("");
  expect(sidebar.hasAttribute("inert")).toBe(false);
});
