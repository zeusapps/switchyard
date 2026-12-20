import { TestBed } from "@angular/core/testing";
import { ApiClient } from "../core/api-client";
import { DraftService } from "../core/draft-service";
import { Highlighter } from "../core/highlighter";
import { LiveConnection, LiveHandlers } from "../core/live-connection";
import { RepositoryService } from "../core/repository-service";
import { AppStore } from "./app.store";
import { changedFile, changeList, fakeService, tabs } from "./fake-repository-service";

function setup() {
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  let handlers: Omit<LiveHandlers, "connected" | "lost"> = {};
  const drafts = {
    clients: vi.fn(async () => ({
      chosen: null, selected: "claude",
      clients: [{ id: "claude", name: "Claude Code", installed: true, signedIn: true, version: "2.1.0", message: null }],
    })),
    start: vi.fn(async () => "d1"),
    cancel: vi.fn(async () => true),
  };
  TestBed.configureTestingModule({
    providers: [
      { provide: RepositoryService, useValue: fakeService({ changes: async () => changeList([changedFile("a.txt")]) }) },
      { provide: DraftService, useValue: drafts },
      { provide: ApiClient, useValue: { info: async () => ({}), git: async () => ({ found: true, version: "2.51.0", problem: null }), savePreferences: async () => ({}) } },
      { provide: LiveConnection, useValue: { open: (live: LiveHandlers) => { handlers = live; } } },
      { provide: Highlighter, useValue: { highlight: async () => null, cancel: () => undefined } },
    ],
  });
  const store = TestBed.inject(AppStore);
  store.applyTabList(tabs("a"));
  void store.start();
  return { store, drafts, handlers: () => handlers };
}

afterEach(() => vi.restoreAllMocks());

describe("AppStore and commit message drafts", () => {
  it("starts a draft at once when the box is empty, with amend as it is ticked", async () => {
    const { store, drafts } = setup();
    await store.loadDraftClients();
    store.setDraft("a", { amend: true });

    store.requestDraft("a");

    expect(drafts.start).toHaveBeenCalledWith("a", true, "commit");
    expect(store.overlay()).toBeNull();
  });

  it("asks before replacing text, keeps it on Cancel and drafts on Replace", async () => {
    const { store, drafts } = setup();
    await store.loadDraftClients();
    store.setDraft("a", { summary: "Typed summary", amend: true });

    store.requestDraft("a");
    expect(drafts.start).not.toHaveBeenCalled();
    const overlay = store.overlay();
    expect(overlay?.kind).toBe("confirm");
    store.dismissOverlay();
    expect(drafts.start).not.toHaveBeenCalled();
    expect(store.drafts()["a"].summary).toBe("Typed summary");

    store.requestDraft("a");
    (store.overlay() as { kind: "confirm"; confirmation: { run: () => void } }).confirmation.run();
    expect(drafts.start).toHaveBeenCalledWith("a", true, "commit");
  });

  it("makes Replace the default answer of the replace question", async () => {
    const { store } = setup();
    await store.loadDraftClients();
    store.setDraft("a", { summary: "Typed summary", amend: true });

    store.requestDraft("a");

    expect((store.overlay() as { confirmation: { defaultConfirm?: boolean } }).confirmation.defaultConfirm).toBe(true);
  });

  it("starts a draft without asking when the box was cleared right after an earlier draft filled it", async () => {
    const { store, drafts, handlers } = setup();
    await store.loadDraftClients();
    store.setDraft("a", { amend: true });
    store.requestDraft("a");
    await vi.waitFor(() => expect(store.draftRuns()["a"]?.draftId).toBe("d1"));
    handlers().draftReady!({ id: "a", draftId: "d1", summary: "Add greeting", description: "Say hello." });
    expect(store.drafts()["a"].summary).toBe("Add greeting");

    // The fields write to the store in their input event, so a draft asked for in the same turn sees the clear.
    store.setDraft("a", { summary: "" });
    store.setDraft("a", { description: "" });
    store.requestDraft("a");

    expect(store.overlay()).toBeNull();
    expect(drafts.start).toHaveBeenCalledTimes(2);
  });
  it("does nothing while Draft is unavailable or a draft already runs", async () => {
    const { store, drafts } = setup();
    // Nothing is staged and Amend is off, so the reason is that nothing is staged.
    await store.loadDraftClients();
    expect(store.activeDraftReason()).toBe("Stage changes to draft a message.");
    store.requestDraft("a");
    expect(drafts.start).not.toHaveBeenCalled();

    store.setDraft("a", { amend: true });
    expect(store.activeDraftReason()).toBeNull();
    store.requestDraft("a");
    store.requestDraft("a");
    expect(drafts.start).toHaveBeenCalledOnce();
  });

  it("tells the other kind's Draft why it is unavailable while a draft runs in the tab", async () => {
    const { store } = setup();
    await store.loadDraftClients();
    store.setDraft("a", { amend: true });
    store.requestDraft("a");
    await vi.waitFor(() => expect(store.draftRuns()["a"]?.draftId).toBe("d1"));
    expect(store.activeStashDraftReason()).toBe("A commit message draft is running in this tab.");
    expect(store.activeDraftRunning()).toBe(true);

    await store.cancelDraft("a");
    store.applyDraftCancelled({ id: "a", draftId: "d1" });
    await store.startStashDraft("a");
    expect(store.activeDraftReason()).toBe("A stash message draft is running in this tab.");
    expect(store.activeDraftRunning()).toBe(false);
  });

  it("thinks while the draft runs, fills the box from the live event, and a failure leaves the box as it was", async () => {
    const { store, handlers } = setup();
    await store.loadDraftClients();
    store.setDraft("a", { amend: true });
    store.requestDraft("a");
    await vi.waitFor(() => expect(store.draftRuns()["a"]?.draftId).toBe("d1"));
    expect(store.mascotPose()).toBe("think");

    handlers().draftFailed!({ id: "a", draftId: "d1", message: "Claude Code could not draft a message." });
    expect(store.drafts()["a"].summary).toBe("");
    expect(store.draftMessages()["a"]).toContain("could not draft");

    store.requestDraft("a");
    await vi.waitFor(() => expect(store.draftRuns()["a"]?.draftId).toBe("d1"));
    handlers().draftReady!({ id: "a", draftId: "d1", summary: "Add greeting", description: "Say hello." });
    expect(store.drafts()["a"]).toMatchObject({ summary: "Add greeting", description: "Say hello.", amend: true });
    expect(store.draftRuns()["a"]).toBeUndefined();
  });

  it("holds the ticket out only for the draft of the active tab", async () => {
    const { store, handlers } = setup();
    store.applyTabList(tabs("a", "b"));
    await store.loadDraftClients();
    store.setDraft("b", { amend: true });
    store.requestDraft("b");
    await vi.waitFor(() => expect(store.draftRuns()["b"]?.draftId).toBe("d1"));

    handlers().draftReady!({ id: "b", draftId: "d1", summary: "Add greeting", description: "" });

    expect(store.drafts()["b"].summary).toBe("Add greeting");
    expect(store.mascotPose()).not.toBe("ticket");
  });
});
