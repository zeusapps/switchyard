import { TestBed } from "@angular/core/testing";
import type { CreateWorktree, CreatedWorktree, NewWorktree, OfferedLink, WorktreeName } from "../../core/repository-types";
import { AppStore } from "../../state/app.store";
import { tab } from "../../state/fake-repository-service";
import { Actions } from "./actions";
import { CreateWindow } from "./create-window";

const SHOWN = "1".repeat(40);
const LATER = "2".repeat(40);

const link: OfferedLink = { id: "docs-id", path: "docs", target: "/work/shared", kind: "junction", missing: false, ignored: true, selected: true };

async function setup(options: { fetchRemote?: string; links?: Promise<OfferedLink[]>; branches?: string[] } = {}) {
  const read: NewWorktree = { start: { label: "feature", commit: SHOWN, subject: "Shown", fetchRemote: options.fetchRemote ?? null }, name: "" };
  // The start moved after the window read it: the check of the name sees the later commit.
  const check: WorktreeName = { action: "new", commit: LATER, source: null, holder: null, problem: null, folder: "/work/app-worktrees/x", folderProblem: null };
  const created: CreatedWorktree = { outcome: "changed", path: "/work/app-worktrees/x", message: "The branches changed; look again.", tabId: null, linksNotMade: [], left: [] };
  let endFetch!: (failure: string | null) => void;
  const store = {
    keyHints: () => false,
    tabs: () => [tab("main", { path: "/work/app", isMain: true, mainPath: "/work/app" })],
    activeId: () => "main",
    references: () => (options.branches ? { main: { local: options.branches.map((name) => ({ name })), remotes: [] } } : {}),
    loadReferences: vi.fn(async () => undefined),
    readNewWorktree: vi.fn(async () => read),
    readNewWorktreeLinks: vi.fn(() => options.links ?? Promise.resolve([])),
    readWorktreeName: vi.fn(async () => check),
    fetchAndWait: vi.fn(() => new Promise<string | null>((done) => (endFetch = done))),
    cancelStartFetch: vi.fn(async () => undefined),
    createWorktree: vi.fn(async (_id: string, _request: CreateWorktree) => created),
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }, { provide: Actions, useValue: { say: vi.fn() } }] });
  const fixture = TestBed.createComponent(CreateWindow);
  fixture.componentRef.setInput("tabId", "main");
  fixture.componentRef.setInput("start", { kind: "branch", value: "feature" });
  const element: HTMLElement = fixture.nativeElement;
  document.body.append(element);
  await fixture.whenStable();
  const at = <T extends HTMLElement = HTMLElement>(id: string) => element.querySelector<T>(`[data-testid="${id}"]`);
  const press = async (id: string) => {
    at(id)!.click();
    await fixture.whenStable();
  };
  /** Types the name and waits for the answer of its check. */
  const type = async (name: string) => {
    const input = at<HTMLInputElement>("create-name")!;
    input.value = name;
    input.dispatchEvent(new Event("input"));
    await vi.waitFor(() => expect(at("create-action")!.textContent).toContain(`New branch ${name}`));
  };
  return { fixture, at, press, type, store, endFetch: (failure: string | null) => endFetch(failure) };
}

afterEach(() => document.body.replaceChildren());

it("starts a new branch at the commit that it shows, and keeps the reason of a refusal until the user types", async () => {
  const { at, press, type, store, fixture } = await setup();
  await type("x");

  await press("create-confirm");

  expect(store.createWorktree.mock.calls[0][1]).toMatchObject({ action: "new", commit: SHOWN });
  // The check that follows succeeds and leaves the reason on the screen.
  await vi.waitFor(() => expect(store.readWorktreeName).toHaveBeenCalledTimes(2));
  await fixture.whenStable();
  expect(at("create-error")!.textContent).toContain("look again");
  await type("xy");
  expect(at("create-error")).toBeNull();
});

it("tells a screen reader which key completes the name", async () => {
  const { fixture, at } = await setup({ branches: ["feature/one"] });
  const input = at<HTMLInputElement>("create-name")!;
  input.value = "fea";
  input.dispatchEvent(new Event("input"));
  await fixture.whenStable();

  expect(fixture.nativeElement.querySelector("#create-completion").textContent).toBe("Press Tab to complete feature/");
});

it("takes a name while the links are read, and creates with the chosen ones when they are there", async () => {
  let give!: (links: OfferedLink[]) => void;
  const { at, press, type, store, fixture } = await setup({ links: new Promise((done) => (give = done)) });
  await type("x");

  await press("create-confirm");

  expect(store.createWorktree).not.toHaveBeenCalled();
  expect(at("create-reading-links")!.textContent).toContain("created when they are read");
  give([link]);
  await vi.waitFor(() => expect(store.createWorktree).toHaveBeenCalled());
  await fixture.whenStable();
  expect(store.createWorktree.mock.calls[0][1]).toMatchObject({ links: ["docs-id"] });
});

it("can go on with the last known state while the fetch runs, and the end of the fetch changes nothing then", async () => {
  const { at, press, type, store, endFetch, fixture } = await setup({ fetchRemote: "origin" });
  await type("x");
  await press("create-confirm");
  expect(store.createWorktree).not.toHaveBeenCalled();

  await press("create-fetch-old");
  endFetch("Cancelled.");
  await fixture.whenStable();

  expect(store.cancelStartFetch).toHaveBeenCalledWith("main");
  expect(at("create-fetch-failed")).toBeNull();
  expect(at("create-old")).not.toBeNull();
  // The Enter from before the choice does not count.
  expect(store.createWorktree).not.toHaveBeenCalled();
  await press("create-confirm");
  expect(store.createWorktree).toHaveBeenCalledTimes(1);
});
