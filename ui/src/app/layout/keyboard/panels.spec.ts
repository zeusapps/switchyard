import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { AppStore } from "../../state/app.store";
import { Panels } from "./panels";

let stop = () => {};
afterEach(() => {
  stop();
  document.body.innerHTML = "";
});

const WINDOW = `
<app-tab-bar><header><button role="tab" aria-selected="false">one</button><button role="tab" aria-selected="true" id="tab">two</button></header></app-tab-bar>
<app-sidebar><div data-testid="sidebar-tree" tabindex="0" id="sidebar"></div></app-sidebar>
<app-main-view>
  <app-repo-toolbar><button id="fetch">Fetch</button><button>Pull</button></app-repo-toolbar>
  <app-graph-view><div class="list"><div data-testid="graph" tabindex="0" id="graph"></div></div></app-graph-view>
</app-main-view>
<app-details-panel><button id="mode">List</button><app-file-list><div data-testid="file-list" tabindex="0" id="files"></div></app-file-list>
  <div data-testid="commit-box"><input data-testid="commit-summary" id="summary"><textarea data-testid="commit-description" id="description"></textarea></div>
</app-details-panel>`;

function setup() {
  const active = signal("a");
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: { activeId: () => active() } }] });
  document.body.innerHTML = WINDOW;
  const panels = TestBed.inject(Panels);
  stop = panels.listen();
  const at = () => document.activeElement?.id;
  const focus = (id: string) => document.getElementById(id)!.focus();
  const walk = (times: number, step: 1 | -1 = 1) => Array.from({ length: times }, () => (panels.walk(step), at()));
  return { panels, active, at, focus, walk };
}

describe("the walk of the panels", () => {
  it("goes around the window in its order, both ways", () => {
    const { focus, walk } = setup();
    focus("graph");
    expect(walk(6)).toEqual(["files", "summary", "tab", "sidebar", "fetch", "graph"]);
    expect(walk(3, -1)).toEqual(["fetch", "sidebar", "tab"]);
  });

  it("skips a panel that is not shown", () => {
    const { panels, focus, walk } = setup();
    document.querySelector('[data-testid="commit-box"]')!.remove();
    document.querySelector("app-repo-toolbar")!.setAttribute("hidden", "");
    focus("files");
    expect(walk(3)).toEqual(["tab", "sidebar", "graph"]);
    expect(panels.entry("message")).toBeNull();
    expect(panels.focus("toolbar")).toBe(false);
  });

  it("puts the OpenSpec list at the place of the changed files", () => {
    const { focus, walk } = setup();
    document.querySelector("app-file-list")!.outerHTML = '<app-openspec-list><div data-testid="openspec-list" tabindex="0" id="openspec"></div></app-openspec-list>';
    focus("graph");
    expect(walk(2)).toEqual(["openspec", "summary"]);
  });

  it("takes a shown notice as the first panel, at its first offered action, and never goes there by itself", () => {
    const { focus, walk, at } = setup();
    focus("graph");
    document.querySelector("app-main-view")!.insertAdjacentHTML("afterbegin", '<div data-testid="repo-notice"><button id="pull">Pull</button><button id="force">Force push</button></div>');
    expect(at()).toBe("graph");
    focus("description");
    expect(walk(2)).toEqual(["pull", "tab"]);
    focus("force");
    focus("tab");
    expect(walk(1, -1)).toEqual(["pull"]);
  });

  it("moves the focus on when the notice that held it changes or goes: to the new notice's first button, else to the main view", async () => {
    const { focus, at } = setup();
    // Without the commit box: a wait for it that another spec left behind then takes nothing.
    document.querySelector('[data-testid="commit-box"]')!.remove();
    const main = document.querySelector("app-main-view")!;
    const notice = (id: string) => {
      main.insertAdjacentHTML("afterbegin", `<div data-testid="repo-notice" id="n-${id}"><button id="${id}">${id}</button></div>`);
      return () => document.getElementById(`n-${id}`)!.remove();
    };
    const first = notice("pull");
    focus("pull");
    notice("merge");
    first();
    await vi.waitFor(() => expect(at()).toBe("merge"));
    document.getElementById("n-merge")!.remove();
    await vi.waitFor(() => expect(at()).toBe("graph"));

    // A notice that goes while the focus is elsewhere takes nothing with it.
    const other = notice("other");
    focus("other");
    focus("sidebar");
    other();
    await new Promise((done) => setTimeout(done));
    expect(at()).toBe("sidebar");
  });

  it("comes back to the entry that each panel had, for each repository tab", () => {
    const { panels, active, focus, at } = setup();
    focus("description");
    focus("graph");
    panels.focus("message");
    expect(at()).toBe("description");
    active.set("b");
    panels.focus("message");
    expect(at()).toBe("summary");
    active.set("a");
    panels.focus("message");
    expect(at()).toBe("description");
    // The changed files list keeps its own cursor: its panel is the list, whatever else of the details had the focus.
    focus("mode");
    focus("graph");
    panels.focus("files");
    expect(at()).toBe("files");
  });

  it("gives the main view back to its content only, never to a view switch or a button that was clicked there", () => {
    const { panels, focus, at } = setup();
    document.querySelector("app-graph-view")!.classList.add("hidden");
    document.querySelector("app-main-view")!.insertAdjacentHTML(
      "beforeend",
      '<div data-testid="diff-view" tabindex="-1"><button id="unified">Unified</button><input type="checkbox" id="whole"><article data-testid="markdown-document" tabindex="0" id="document"></article><div class="diff-viewport" tabindex="0" id="diff"><button id="hunk">Stage hunk</button></div></div>',
    );
    for (const other of ["unified", "whole", "hunk"]) {
      focus(other);
      focus("files");
      panels.focus("main");
      expect(at()).toBe("diff");
    }
    // A click on the header of a diff puts the focus on its frame, where the arrows do nothing.
    const frame = document.querySelector<HTMLElement>('[data-testid="diff-view"]')!;
    frame.focus();
    expect(document.activeElement).toBe(frame);
    focus("files");
    panels.focus("main");
    expect(at()).toBe("diff");
    // The rendered view stands in place of the lines.
    document.getElementById("diff")!.remove();
    focus("files");
    panels.focus("main");
    expect(at()).toBe("document");
  });

  it("gives the commit message back to the summary or the description only, never to Amend or a button of the box", () => {
    const { panels, focus, at } = setup();
    document.querySelector('[data-testid="commit-box"]')!.insertAdjacentHTML("beforeend", '<input type="checkbox" id="amend"><button id="commit">Commit</button>');
    for (const other of ["amend", "commit"]) {
      focus(other);
      focus("graph");
      panels.focus("message");
      expect(at()).toBe("summary");
    }
    focus("description");
    focus("graph");
    panels.focus("message");
    expect(at()).toBe("description");
  });

  it("goes to the sidebar's tree also after the raccoon or the filter had the focus in the sidebar", () => {
    const { panels, focus, at, walk } = setup();
    document.querySelector("app-sidebar")!.insertAdjacentHTML("afterbegin", '<input data-testid="sidebar-filter" id="filter">');
    document.querySelector("app-sidebar")!.insertAdjacentHTML("beforeend", '<button data-testid="mascot" id="mascot">Raccoon</button>');
    for (const other of ["mascot", "filter"]) {
      focus(other);
      focus("graph");
      panels.focus("sidebar");
      expect(at()).toBe("sidebar");
      focus(other);
      focus("tab");
      expect(walk(1)).toEqual(["sidebar"]);
    }
    // Without a tree the filter is the entry, and never the raccoon.
    document.querySelector('[data-testid="sidebar-tree"]')!.remove();
    focus("mascot");
    panels.focus("sidebar");
    expect(at()).toBe("filter");
  });

  it("gives the diff the main view while one is open", () => {
    const { panels, focus, at } = setup();
    focus("graph");
    document.querySelector("app-graph-view")!.classList.add("hidden");
    document.querySelector("app-main-view")!.insertAdjacentHTML("beforeend", '<div data-testid="diff-view" tabindex="-1"><div class="diff-viewport" tabindex="-1" id="diff"></div></div>');
    panels.focus("main");
    expect(at()).toBe("diff");
  });
});
