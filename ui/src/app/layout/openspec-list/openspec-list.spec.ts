import { TestBed } from "@angular/core/testing";
import { OpenSpecList } from "./openspec-list";
import { openSpecChange, openSpecEntry, openSpecFolderOf } from "./openspec-fixtures";

const folder = openSpecFolderOf({
  changes: [
    openSpecChange("dep-123", { done: 7, total: 12, nextHeading: "3. Reviews" }),
    openSpecChange("planned"),
    openSpecChange("finished", { done: 12, total: 12 }),
  ],
  worktreeChange: null,
});

async function setup(inputs: Record<string, unknown> = {}) {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  // jsdom has no scrolling.
  HTMLElement.prototype.scrollTo ??= () => undefined;
  const fixture = TestBed.createComponent(OpenSpecList);
  fixture.componentRef.setInput("folder", folder);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  const element = fixture.nativeElement as HTMLElement;
  fixture.detectChanges();
  await vi.waitFor(() => {
    fixture.detectChanges();
    expect(element.querySelectorAll(".row").length).toBeGreaterThan(0);
  });
  const all = (testId: string) => Array.from(element.querySelectorAll<HTMLElement>(`[data-testid="${testId}"]`));
  return { fixture, element, all };
}

describe("OpenSpecList", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shows the task progress of a change in its three states, with the heading of the next task", async () => {
    const { all } = await setup();

    expect(all("openspec-progress").map((progress) => [progress.textContent!.trim(), progress.classList.contains("done")])).toEqual([
      ["7 of 12", false],
      ["planning", false],
      ["✓ 12 of 12", true],
    ]);
    expect(all("openspec-heading")[0].textContent!.trim()).toBe("3. Reviews");
  });

  it("gives a file with an uncommitted change its badge, and no badge behind a link", async () => {
    const inputs = {
      reads: { "changes/dep-123": { status: "ready", entries: [openSpecEntry("changes/dep-123/tasks.md"), openSpecEntry("changes/dep-123/design.md")], error: null } },
      folds: { "changes/dep-123": true },
      marks: new Map([["openspec/changes/dep-123/tasks.md", "modified"]]),
    };
    const { fixture, all } = await setup(inputs);

    expect(all("openspec-file").map((row) => row.querySelector("app-file-status-badge") !== null)).toEqual([true, false]);
    fixture.componentRef.setInput("folder", { ...folder, linked: true });
    fixture.detectChanges();
    expect(all("openspec-file").map((row) => row.querySelector("app-file-status-badge") !== null)).toEqual([false, false]);
  });

  it("marks the change of the worktree as the current one, and no other row", async () => {
    const { fixture, all } = await setup({ folder: { ...folder, worktreeChange: "planned" }, folds: { others: true } });

    const marked = () => all("openspec-change").filter((row) => row.querySelector('[data-testid="openspec-current"]')).map((row) => row.dataset["path"]);
    expect(marked()).toEqual(["changes/planned"]);
    expect(all("openspec-current")[0].textContent!.trim()).toBe("current");
    fixture.componentRef.setInput("folder", folder);
    fixture.detectChanges();
    expect(all("openspec-current")).toEqual([]);
  });

  it("moves by the arrows, asks for the file that the cursor reaches, and folds and unfolds by the right and left arrows", async () => {
    const reads = { "changes/dep-123": { status: "ready", entries: [openSpecEntry("changes/dep-123/proposal.md"), openSpecEntry("changes/dep-123/design.md")], error: null } };
    const { fixture, element } = await setup({ reads, folds: { "changes/dep-123": true } });
    const list = element.querySelector<HTMLElement>('[data-testid="openspec-list"]')!;
    const folded: unknown[] = [];
    const chosen: string[] = [];
    fixture.componentInstance.fold.subscribe((change) => folded.push(change));
    fixture.componentInstance.choose.subscribe((path) => chosen.push(path));
    const press = (key: string) => {
      const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
      list.dispatchEvent(event);
      fixture.detectChanges();
      return event.defaultPrevented;
    };
    const cursor = () => element.querySelector(".row.cursor")!.getAttribute("data-path");
    expect(cursor()).toBe("changes/dep-123");

    press("ArrowDown");
    press("ArrowDown");
    await vi.waitFor(() => expect(chosen).toEqual(["changes/dep-123/design.md"]));
    // On a file, Right and Enter are left to the key map, which goes into the diff.
    expect([press("ArrowRight"), press("Enter")]).toEqual([false, false]);
    press("ArrowLeft");
    expect(cursor()).toBe("changes/dep-123");
    press("ArrowLeft");
    fixture.componentRef.setInput("folds", { "changes/dep-123": false });
    fixture.detectChanges();
    press("ArrowRight");
    expect(folded).toEqual([
      { key: "changes/dep-123", open: false },
      { key: "changes/dep-123", open: true },
    ]);
    // Where nothing folds or holds the row, Left is left to the key map, which goes back.
    fixture.componentRef.setInput("folds", {});
    fixture.detectChanges();
    press("Home");
    fixture.componentRef.setInput("folds", { "changes/dep-123": false });
    fixture.detectChanges();
    expect(press("ArrowLeft")).toBe(false);
    press("End");
    expect(cursor()).toBe("changes/archive");
  });

  it("asks to open a row that folds and to show a file that is chosen, and offers no write", async () => {
    const { fixture, element, all } = await setup({
      reads: { "changes/dep-123": { status: "ready", entries: [openSpecEntry("changes/dep-123/proposal.md")], error: null } },
      folds: { "changes/dep-123": true },
    });
    const folded: unknown[] = [];
    const chosen: string[] = [];
    fixture.componentInstance.fold.subscribe((change) => folded.push(change));
    fixture.componentInstance.choose.subscribe((path) => chosen.push(path));

    all("openspec-change")[1].click();
    all("openspec-change")[0].click();
    all("openspec-file")[0].click();

    expect(folded).toEqual([
      { key: "changes/planned", open: true },
      { key: "changes/dep-123", open: false },
    ]);
    expect(chosen).toEqual(["changes/dep-123/proposal.md"]);
    expect(element.querySelector("button")).toBeNull();
  });

  it("keeps the cursor on its row over a new read, and moves it to the nearest row when the row is gone", async () => {
    const read = (...names: string[]) => ({ "changes/dep-123": { status: "ready", entries: names.map((name) => openSpecEntry(`changes/dep-123/${name}`)), error: null } });
    const { fixture, element } = await setup({ reads: read("a.md", "b.md", "c.md"), folds: { "changes/dep-123": true } });
    element.querySelector<HTMLElement>('[data-path="changes/dep-123/b.md"]')!.click();
    const cursorAfter = (reads: unknown) => {
      fixture.componentRef.setInput("reads", reads);
      fixture.detectChanges();
      TestBed.tick();
      fixture.detectChanges();
      return element.querySelector(".row.cursor")!.getAttribute("data-path");
    };

    expect(cursorAfter(read("0.md", "a.md", "b.md", "c.md"))).toBe("changes/dep-123/b.md");
    expect(cursorAfter(read("0.md", "a.md", "c.md"))).toBe("changes/dep-123/c.md");
    expect(cursorAfter(read("0.md", "a.md"))).toBe("changes/dep-123/a.md");
  });
});
