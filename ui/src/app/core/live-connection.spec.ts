import { TestBed } from "@angular/core/testing";
import { HubConnection } from "@microsoft/signalr";
import { HUB_FACTORY, LiveConnection, LiveHandlers, reconnectDelay } from "./live-connection";

class FakeHub {
  startResults: Array<"ok" | "fail"> = [];
  invoked: string[] = [];
  failInvokes = new Set<string>();
  private reconnecting?: () => void;
  private reconnected?: () => void;

  async start(): Promise<void> {
    if (this.startResults.shift() === "fail") throw new Error("refused");
  }
  handlers = new Map<string, (payload: unknown) => void>();
  invokedWith: unknown[][] = [];
  on(name: string, callback: (payload: unknown) => void): void {
    this.handlers.set(name, callback);
  }
  async invoke(method: string, ...args: unknown[]): Promise<void> {
    this.invoked.push(method);
    this.invokedWith.push(args);
    if (this.failInvokes.has(method)) throw new Error("not connected");
  }
  async stop(): Promise<void> {}
  onreconnecting(callback: () => void): void {
    this.reconnecting = callback;
  }
  onreconnected(callback: () => void): void {
    this.reconnected = callback;
  }
  onclose(): void {}
  drop(): void {
    this.reconnecting?.();
  }
  recover(): void {
    this.reconnected?.();
  }
}

function setup(hub: FakeHub) {
  TestBed.configureTestingModule({ providers: [{ provide: HUB_FACTORY, useValue: () => hub as unknown as HubConnection }] });
  const events: string[] = [];
  const handlers: LiveHandlers = { connected: () => events.push("connected"), lost: () => events.push("lost") };
  return { live: TestBed.inject(LiveConnection), handlers, events };
}

describe("reconnectDelay", () => {
  it("grows with each attempt up to a limit and has no end", () => {
    expect(reconnectDelay(0)).toBe(500);
    expect(reconnectDelay(1)).toBe(1000);
    expect(reconnectDelay(4)).toBe(8000);
    expect(reconnectDelay(5)).toBe(15_000);
    expect(reconnectDelay(500)).toBe(15_000);
  });
});

describe("LiveConnection", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("tells the backend about the first key press, once", async () => {
    const hub = new FakeHub();
    const { live, handlers } = setup(hub);
    live.open(handlers);
    await vi.advanceTimersByTimeAsync(0);

    document.dispatchEvent(new KeyboardEvent("keydown"));
    await vi.advanceTimersByTimeAsync(0);
    document.dispatchEvent(new KeyboardEvent("keydown"));
    await vi.advanceTimersByTimeAsync(0);

    expect(hub.invoked.filter((method) => method === "InputSeen")).toHaveLength(1);
  });

  it("reports a later key press when the first one came before the hub was connected", async () => {
    const hub = new FakeHub();
    hub.failInvokes.add("InputSeen");
    const { live, handlers } = setup(hub);
    live.open(handlers);
    await vi.advanceTimersByTimeAsync(0);

    document.dispatchEvent(new KeyboardEvent("keydown"));
    await vi.advanceTimersByTimeAsync(0);
    hub.failInvokes.clear();
    document.dispatchEvent(new KeyboardEvent("keydown"));
    await vi.advanceTimersByTimeAsync(0);
    document.dispatchEvent(new KeyboardEvent("keydown"));
    await vi.advanceTimersByTimeAsync(0);

    expect(hub.invoked.filter((method) => method === "InputSeen")).toHaveLength(2);
  });

  it("does not report pointer input", async () => {
    const hub = new FakeHub();
    const { live, handlers } = setup(hub);
    live.open(handlers);
    await vi.advanceTimersByTimeAsync(0);

    document.dispatchEvent(new MouseEvent("pointerdown"));
    document.dispatchEvent(new MouseEvent("click"));
    await vi.advanceTimersByTimeAsync(0);

    expect(hub.invoked).not.toContain("InputSeen");
  });

  it("keeps trying after failed first attempts, then reports ready to the backend", async () => {
    const hub = new FakeHub();
    hub.startResults = ["fail", "fail", "ok"];
    const { live, handlers, events } = setup(hub);

    live.open(handlers);
    await vi.advanceTimersByTimeAsync(500 + 1000);

    expect(events).toEqual(["lost", "lost", "connected"]);
    expect(hub.invoked).toEqual(["Ready"]);
  });

  it("reports a drop and the return of the connection", async () => {
    const hub = new FakeHub();
    const { live, handlers, events } = setup(hub);
    live.open(handlers);
    await vi.advanceTimersByTimeAsync(0);

    hub.drop();
    hub.recover();
    await vi.advanceTimersByTimeAsync(0);

    expect(events).toEqual(["connected", "lost", "connected"]);
  });

  it("passes the repository messages to the handlers", () => {
    const hub = new FakeHub();
    const { live, handlers } = setup(hub);
    const seen: unknown[] = [];
    live.open({
      ...handlers,
      repositoriesChanged: (list) => seen.push(["tabs", list]),
      repositoryChanged: (change) => seen.push(["changed", change]),
      openFailed: (failure) => seen.push(["failed", failure]),
    });

    hub.handlers.get("RepositoriesChanged")!({ activeId: null, tabs: [] });
    hub.handlers.get("RepositoryChanged")!({ id: "a", version: 2, parts: ["graph"] });
    hub.handlers.get("RepositoryOpenFailed")!({ path: "x", message: "no" });

    expect(seen).toEqual([
      ["tabs", { activeId: null, tabs: [] }],
      ["changed", { id: "a", version: 2, parts: ["graph"] }],
      ["failed", { path: "x", message: "no" }],
    ]);
  });

  it("confirms a shown open failure with the backend, and does not fail without a connection", async () => {
    const hub = new FakeHub();
    const { live, handlers } = setup(hub);
    live.open(handlers);
    await vi.advanceTimersByTimeAsync(0);

    await live.confirmOpenFailed("C:/folder");
    hub.failInvokes.add("ConfirmOpenFailed");
    await expect(live.confirmOpenFailed("C:/other")).resolves.toBeUndefined();

    expect(hub.invokedWith.filter((_, index) => hub.invoked[index] === "ConfirmOpenFailed")).toEqual([["C:/folder"], ["C:/other"]]);
  });

  it("passes the three draft events to their handlers", async () => {
    const hub = new FakeHub();
    const { live, handlers } = setup(hub);
    const seen: string[] = [];
    live.open({
      ...handlers,
      draftReady: (draft) => seen.push("ready " + draft.summary),
      draftFailed: (draft) => seen.push("failed " + draft.message),
      draftCancelled: (draft) => seen.push("cancelled " + draft.draftId),
    });

    hub.handlers.get("DraftReady")!({ id: "a", draftId: "d", summary: "Fix", description: "" });
    hub.handlers.get("DraftFailed")!({ id: "a", draftId: "d", message: "No." });
    hub.handlers.get("DraftCancelled")!({ id: "a", draftId: "d" });

    expect(seen).toEqual(["ready Fix", "failed No.", "cancelled d"]);
  });
});
