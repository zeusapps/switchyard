import { TestBed } from "@angular/core/testing";
import { signalStore } from "@ngrx/signals";
import { ApiClient, type UpdateState } from "../core/api-client";
import { withUpdates } from "./with-updates";

const Store = signalStore({ providedIn: "root" }, withUpdates());

const state = (change: Partial<UpdateState> = {}): UpdateState => ({
  installed: true,
  current: "0.1.0",
  automatic: true,
  lastChecked: null,
  checking: false,
  offer: { version: "0.1.1", notesUrl: "https://github.com/zeusapps/switchyard/releases/tag/v0.1.1" },
  phase: "idle",
  percent: 0,
  message: null,
  checkKind: null,
  checkMessage: null,
  ...change,
});

function setup(api: Partial<Record<keyof ApiClient, unknown>> = {}) {
  TestBed.configureTestingModule({ providers: [{ provide: ApiClient, useValue: api }] });
  return TestBed.inject(Store);
}

describe("withUpdates", () => {
  it("words the status bar notice by the phase of the install", () => {
    const store = setup();
    expect(store.updateNotice()).toBeNull();
    store.applyUpdates(state());
    expect(store.updateNotice()).toBe("Update 0.1.1 available");
    store.applyUpdates(state({ phase: "downloading", percent: 40 }));
    expect(store.updateNotice()).toBe("Updating to 0.1.1 (40%)");
    store.applyUpdates(state({ phase: "ready" }));
    expect(store.updateNotice()).toBe("Update 0.1.1 ready to start");
  });

  it("shows no notice without an offer or for a development build", () => {
    const store = setup();
    store.applyUpdates(state({ offer: null }));
    expect(store.updateNotice()).toBeNull();
    store.applyUpdates(state({ installed: false }));
    expect(store.updateNotice()).toBeNull();
  });

  it("keeps the answer of a check that the user asked for", async () => {
    const store = setup({ checkForUpdates: async () => state({ offer: null, checkKind: "upToDate", checkMessage: "Switchyard is up to date." }) });

    await store.checkForUpdates();

    expect(store.updates()?.checkMessage).toBe("Switchyard is up to date.");
    expect(store.updateChecking()).toBe(false);
  });

  it("keeps the sentence of a refused restart", async () => {
    const store = setup({ restartNow: async () => Promise.reject(new Error("Wait for the push to finish, then restart.")) });

    await store.restartNow();

    expect(store.updateRefusal()).toBe("Wait for the push to finish, then restart.");
  });

  it("does not throw when the state cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const store = setup({ updates: () => Promise.reject(new Error("401")) });

    await store.loadUpdates();

    expect(store.updates()).toBeNull();
  });
});
