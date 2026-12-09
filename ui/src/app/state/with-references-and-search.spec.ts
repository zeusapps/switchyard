import { TestBed } from "@angular/core/testing";
import { signalStore } from "@ngrx/signals";
import { RepositoryService } from "../core/repository-service";
import { References } from "../core/repository-types";
import { FakeService, fakeService } from "./fake-repository-service";
import { withReferences } from "./with-references";
import { withSearch } from "./with-search";

const Store = signalStore({ providedIn: "root" }, withReferences(), withSearch());

function setup(overrides: Partial<FakeService> = {}) {
  TestBed.configureTestingModule({ providers: [{ provide: RepositoryService, useValue: fakeService(overrides) }] });
  return TestBed.inject(Store);
}

const empty: References = { version: 1, head: { hash: null, branch: null }, local: [], remotes: [], tags: [], stashes: [], worktrees: [] };

describe("withReferences", () => {
  it("keeps the references of each tab and forgets them", async () => {
    const store = setup({ references: async () => empty });

    await store.loadReferences("a");
    expect(store.references()["a"]).toBe(empty);
    store.dropReferences("a");

    expect(store.references()).toEqual({});
  });

  it("keeps the previous references when a read fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    let fail = false;
    const store = setup({ references: async () => (fail ? Promise.reject(new Error("500")) : empty) });
    await store.loadReferences("a");
    fail = true;

    await store.loadReferences("a");

    expect(store.references()["a"]).toBe(empty);
  });
});

describe("withSearch", () => {
  it("keeps the matches of a search and clears them for empty text", async () => {
    const store = setup({ search: async () => ({ version: 1, count: 2, rows: [4, 9] }) });

    await store.runSearch("a", "fix");
    expect(store.searches()["a"]).toEqual({ text: "fix", rows: [4, 9], count: 2, current: -1 });
    await store.runSearch("a", "  ");

    expect(store.searches()["a"]).toBeUndefined();
  });

  it("cancels the search that is still running when a newer one starts", async () => {
    const signals: AbortSignal[] = [];
    const store = setup({
      search: (_id, text, signal) => {
        signals.push(signal!);
        return new Promise((done) => signal!.addEventListener("abort", () => done({ version: 1, count: 1, rows: [0] })));
      },
    });

    const first = store.runSearch("a", "one");
    void store.runSearch("a", "two");
    await first;

    expect(signals[0].aborted).toBe(true);
    expect(store.searches()["a"]).toBeUndefined();
  });
});
