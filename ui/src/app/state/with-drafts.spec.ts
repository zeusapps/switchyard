import { TestBed } from "@angular/core/testing";
import { patchState, signalStore, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import { DraftError, DraftService } from "../core/draft-service";
import type { DraftClients } from "../core/repository-types";
import { put } from "./keyed";
import { draftReason, withDrafts } from "./with-drafts";
import { CommitDraft, emptyDraft } from "./with-writes";

const ready = (overrides: Partial<DraftClients["clients"][number]> = {}) => ({
  id: "claude", name: "Claude Code", installed: true, signedIn: true, version: "2.1.0", message: null, ...overrides,
});
const clients = (...list: ReturnType<typeof ready>[]): DraftClients => ({ chosen: null, selected: list[0]?.id ?? null, clients: list });

describe("draftReason", () => {
  const usable = clients(ready(), ready({ id: "codex", name: "Codex" }));

  it("is available when something is staged, or Amend is ticked, and the selected client is signed in", () => {
    expect(draftReason({ staged: 1, amend: false, clients: usable })).toBeNull();
    expect(draftReason({ staged: 0, amend: true, clients: usable })).toBeNull();
  });

  it("says that nothing is staged before anything else", () => {
    expect(draftReason({ staged: 0, amend: false, clients: null })).toBe("Stage changes to draft a message.");
    expect(draftReason({ staged: 0, amend: false, clients: clients() })).toBe("Stage changes to draft a message.");
  });

  it("waits for the first answer about the clients", () => {
    expect(draftReason({ staged: 1, amend: false, clients: null })).toBe("Looking for the AI clients.");
  });

  it("names both clients and how to install them when none is installed", () => {
    const none: DraftClients = {
      chosen: null, selected: null,
      clients: [ready({ installed: false, signedIn: false, message: "Install Claude Code." }), ready({ id: "codex", name: "Codex", installed: false, signedIn: false, message: "Install Codex." })],
    };
    expect(draftReason({ staged: 1, amend: false, clients: none })).toBe("No AI client was found. Install Claude Code. Install Codex.");
  });

  it("gives the client's own words when the selected one is missing or signed out, and never account details", () => {
    const signedOut = clients(ready({ signedIn: false, message: "Sign in to Claude Code by running claude in a terminal." }));
    expect(draftReason({ staged: 1, amend: false, clients: signedOut })).toBe("Sign in to Claude Code by running claude in a terminal.");
    const chosenMissing: DraftClients = { chosen: "codex", selected: "codex", clients: [ready(), ready({ id: "codex", name: "Codex", installed: false, signedIn: false, message: "Install Codex CLI." })] };
    expect(draftReason({ staged: 1, amend: false, clients: chosenMissing })).toBe("Install Codex CLI.");
  });
});

describe("withDrafts", () => {
  class FakeDraftService {
    starts: { id: string; amend: boolean }[] = [];
    cancels: string[] = [];
    nextStart: () => Promise<string> = async () => "d1";
    cancelAnswer = true;
    chosen: (string | null)[] = [];
    list = clients(ready());
    looks: boolean[] = [];
    nextLook: () => Promise<DraftClients> = async () => this.list;
    async clients(refresh = false) { this.looks.push(refresh); return this.nextLook(); }
    async chooseClient(client: string | null) { this.chosen.push(client); }
    async start(id: string, amend: boolean) { this.starts.push({ id, amend }); return this.nextStart(); }
    async cancel(_id: string, draftId: string) { this.cancels.push(draftId); return this.cancelAnswer; }
  }

  const Fixture = signalStoreFeature(
    withState({ drafts: {} as Record<string, CommitDraft> }),
    withMethods((store) => ({
      setDraft(id: string, change: Partial<CommitDraft>): void {
        patchState(store, { drafts: put(store.drafts(), id, { ...(store.drafts()[id] ?? emptyDraft), ...change }) });
      },
    })),
  );
  const Store = signalStore({ providedIn: "root", protectedState: false }, Fixture, withDrafts());

  function setup() {
    const service = new FakeDraftService();
    TestBed.configureTestingModule({ providers: [{ provide: DraftService, useValue: service }] });
    return { service, store: TestBed.inject(Store) };
  }

  describe("looking at the clients again when the window returns", () => {
    const signedOut = () => clients(ready({ signedIn: false, message: "Sign in to Claude Code." }));
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it("looks while a client is signed out, and Draft turns on after the user signed in", async () => {
      const { store, service } = setup();
      service.list = signedOut();
      await store.loadDraftClients();
      service.list = clients(ready());

      await vi.advanceTimersByTimeAsync(11_000);
      await store.recheckDraftClients();

      expect(service.looks).toEqual([false, true]);
      expect(draftReason({ staged: 1, amend: false, clients: store.draftClients() })).toBeNull();
    });

    it("looks while no client is installed, and for a chosen client that is missing", async () => {
      const { store, service } = setup();
      service.list = clients();
      await store.loadDraftClients();
      await vi.advanceTimersByTimeAsync(11_000);
      await store.recheckDraftClients();
      service.list = { chosen: "codex", selected: "codex", clients: [ready(), ready({ id: "codex", name: "Codex", installed: false, signedIn: false })] };
      await vi.advanceTimersByTimeAsync(11_000);
      await store.recheckDraftClients();

      expect(service.looks).toEqual([false, true, true]);
    });

    it("does not look while Draft is available or before the first answer, and drops a waiting look once Draft is available", async () => {
      const { store, service } = setup();
      await store.recheckDraftClients();
      await store.loadDraftClients();
      await vi.advanceTimersByTimeAsync(11_000);
      await store.recheckDraftClients();
      expect(service.looks).toEqual([false]);

      service.list = signedOut();
      await store.loadDraftClients(true);
      await store.recheckDraftClients();
      service.list = clients(ready());
      await store.loadDraftClients(true);
      await vi.advanceTimersByTimeAsync(20_000);
      expect(service.looks).toEqual([false, true, true]);
    });

    it("looks at most once in 10 seconds, and a return inside the interval looks once when it is over", async () => {
      const { store, service } = setup();
      service.list = signedOut();
      await store.loadDraftClients();

      await vi.advanceTimersByTimeAsync(9_000);
      await store.recheckDraftClients();
      await store.recheckDraftClients();
      expect(service.looks).toEqual([false]);
      service.list = clients(ready());
      await vi.advanceTimersByTimeAsync(1_100);

      expect(service.looks).toEqual([false, true]);
      expect(draftReason({ staged: 1, amend: false, clients: store.draftClients() })).toBeNull();
    });

    it("looks again once when a return came during a look and Draft is still unavailable", async () => {
      const { store, service } = setup();
      service.list = signedOut();
      await store.loadDraftClients();
      await vi.advanceTimersByTimeAsync(11_000);
      let answer!: (value: DraftClients) => void;
      service.nextLook = () => new Promise((done) => (answer = done));
      const first = store.recheckDraftClients();
      await store.recheckDraftClients();
      expect(service.looks).toEqual([false, true]);

      service.nextLook = async () => clients(ready());
      answer(signedOut());
      await first;
      await vi.advanceTimersByTimeAsync(10_000);

      expect(service.looks).toEqual([false, true, true]);
      expect(draftReason({ staged: 1, amend: false, clients: store.draftClients() })).toBeNull();
    });
  });

  const event = (overrides = {}) => ({ id: "a", draftId: "d1", summary: "Add greeting", description: "Say hello.", message: "Failed.", ...overrides });

  it("starts a draft, keeps one run per tab and fills the box when the draft is ready", async () => {
    const { store, service } = setup();
    await store.startDraft("a", true);
    await store.startDraft("a", false);

    expect(service.starts).toEqual([{ id: "a", amend: true }]);
    expect(store.draftRuns()["a"]).toEqual({ draftId: "d1", baseline: "\u0000", cancelling: false });
    expect(store.applyDraftReady(event())).toBe(true);
    expect(store.drafts()["a"]).toMatchObject({ summary: "Add greeting", description: "Say hello." });
    expect(store.draftRuns()["a"]).toBeUndefined();
  });

  it("accepts a result that arrives before the answer to the start, and ignores the answer then", async () => {
    const { store, service } = setup();
    let answer!: (id: string) => void;
    service.nextStart = () => new Promise((done) => (answer = done));
    const starting = store.startDraft("a", false);

    expect(store.applyDraftReady(event({ draftId: "d1" }))).toBe(true);
    answer("d1");
    await starting;

    expect(store.draftRuns()["a"]).toBeUndefined();
    expect(store.drafts()["a"].summary).toBe("Add greeting");
  });

  it("ignores the result of an older draft of the tab", async () => {
    const { store } = setup();
    await store.startDraft("a", false);

    expect(store.applyDraftReady(event({ draftId: "older" }))).toBe(false);
    expect(store.draftRuns()["a"]).toBeDefined();
  });

  it("does not replace what was typed while the draft was made", async () => {
    const { store } = setup();
    await store.startDraft("a", false);
    store.setDraft("a", { summary: "Typed meanwhile" });

    expect(store.applyDraftReady(event())).toBe(false);
    expect(store.drafts()["a"].summary).toBe("Typed meanwhile");
    expect(store.draftMessages()["a"]).toContain("changed while the draft was made");
  });

  it("cancels: the box stays as it was, a late result is not used, and no message is shown", async () => {
    const { store, service } = setup();
    store.setDraft("a", { summary: "Mine" });
    await store.startDraft("a", false);

    await store.cancelDraft("a");
    expect(service.cancels).toEqual(["d1"]);
    expect(store.draftRuns()["a"]?.cancelling).toBe(true);
    expect(store.applyDraftReady(event())).toBe(false);

    expect(store.drafts()["a"].summary).toBe("Mine");
    expect(store.draftRuns()["a"]).toBeUndefined();
    expect(store.draftMessages()["a"]).toBeUndefined();
  });

  it("ends a draft at once when Cancel finds it already over", async () => {
    const { store, service } = setup();
    await store.startDraft("a", false);
    service.cancelAnswer = false;

    await store.cancelDraft("a");

    expect(store.draftRuns()["a"]).toBeUndefined();
  });

  it("cancels when the answer to the start comes after Cancel", async () => {
    const { store, service } = setup();
    let answer!: (id: string) => void;
    service.nextStart = () => new Promise((done) => (answer = done));
    const starting = store.startDraft("a", false);

    await store.cancelDraft("a");
    expect(service.cancels).toEqual([]);
    answer("d1");
    await starting;

    expect(service.cancels).toEqual(["d1"]);
  });

  it("shows the short message of a failure or a refusal, keeps the box, and reads the clients again", async () => {
    const { store, service } = setup();
    store.setDraft("a", { summary: "Mine" });
    service.nextStart = async () => {
      throw new DraftError("Sign in to Claude Code by running claude in a terminal.");
    };

    await store.startDraft("a", false);
    expect(store.draftRuns()["a"]).toBeUndefined();
    expect(store.draftMessages()["a"]).toBe("Sign in to Claude Code by running claude in a terminal.");

    service.nextStart = async () => "d2";
    await store.startDraft("a", false);
    expect(store.draftMessages()["a"]).toBeUndefined();
    store.applyDraftFailed(event({ draftId: "d2", message: "Claude Code could not draft a message. Check that it is signed in, or try again." }));
    expect(store.draftMessages()["a"]).toContain("could not draft");
    expect(store.drafts()["a"].summary).toBe("Mine");
    store.dismissDraftMessage("a");
    expect(store.draftMessages()["a"]).toBeUndefined();
  });

  it("ends the run on a cancelled event and when the connection was lost", async () => {
    const { store, service } = setup();
    await store.startDraft("a", false);
    store.applyDraftCancelled(event());
    expect(store.draftRuns()["a"]).toBeUndefined();

    await store.startDraft("a", false);
    service.cancels.length = 0;
    store.endDraftsAfterLostConnection();
    expect(service.cancels).toEqual(["d1"]);
    expect(store.draftRuns()["a"]).toBeUndefined();
    expect(store.draftMessages()["a"]).toContain("connection");
  });

  it("chooses the client and reads what that means", async () => {
    const { store, service } = setup();
    await store.chooseDraftClient("codex");

    expect(service.chosen).toEqual(["codex"]);
    expect(store.draftClients()).toEqual(service.list);
  });
});
