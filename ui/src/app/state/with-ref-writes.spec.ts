import { TestBed } from "@angular/core/testing";
import { signalStore, withMethods } from "@ngrx/signals";
import { RepositoryService } from "../core/repository-service";
import { withRefWrites } from "./with-ref-writes";

describe("withRefWrites", () => {
  function setup(failing = false) {
    const showNote = vi.fn();
    const answer = async () => {
      if (failing) throw new Error("refused");
    };
    const service = { createBranch: vi.fn(answer), checkoutBranch: vi.fn(answer), checkoutRemoteBranch: vi.fn(answer) };
    const Store = signalStore(
      { providedIn: "root" },
      withMethods(() => ({ setNotice: vi.fn(), showNote })),
      withRefWrites(),
    );
    TestBed.configureTestingModule({ providers: [{ provide: RepositoryService, useValue: service }] });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    return { store: TestBed.inject(Store), showNote };
  }

  it("says every checkout that went through, once, with the local name", async () => {
    const { store, showNote } = setup();
    await store.checkoutBranch("t", "alpha", "h");
    await store.checkoutRemoteBranch("t", "origin/feature/x", "h", "feature/x");
    await store.createBranch("t", "made", "h", true);
    await store.createBranch("t", "quiet", "h", false);
    expect(showNote.mock.calls.map(([, note]) => note.text)).toEqual(["Checked out alpha", "Checked out feature/x", "Checked out made"]);
    expect(store.flashedBranch()["t"]).toBe("made");
  });

  it("says nothing when the checkout is refused", async () => {
    const { store, showNote } = setup(true);
    expect(await store.checkoutBranch("t", "alpha", "h")).toBe(false);
    expect(showNote).not.toHaveBeenCalled();
  });
});
