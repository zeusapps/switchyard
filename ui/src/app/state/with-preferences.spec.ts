import { TestBed } from "@angular/core/testing";
import { signalStore } from "@ngrx/signals";
import { ApiClient, PreferencesChange } from "../core/api-client";
import { SAVE_DELAY_MS, withPreferences } from "./with-preferences";

const Store = signalStore({ providedIn: "root" }, withPreferences());

function setup(overrides: Partial<Record<"preferences" | "savePreferences", unknown>> = {}) {
  const saved: PreferencesChange[] = [];
  const api = {
    preferences: async () => ({ theme: "dark", sidebarWidth: 300, detailsWidth: 400 }),
    savePreferences: async (change: PreferencesChange) => void saved.push(change),
    ...overrides,
  };
  TestBed.configureTestingModule({ providers: [{ provide: ApiClient, useValue: api }] });
  return { store: TestBed.inject(Store), saved };
}

describe("withPreferences", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("starts with the saved values, and with defaults when they cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { store } = setup();
    await store.loadPreferences();
    expect(store.theme()).toBe("dark");
    expect(store.sidebarWidth()).toBe(300);

    TestBed.resetTestingModule();
    const failing = setup({ preferences: () => Promise.reject(new Error("401")) });
    await failing.store.loadPreferences();
    expect(failing.store.theme()).toBe("system");
  });

  it("applies a change at once and saves a whole drag as one request", async () => {
    const { store, saved } = setup();

    for (const width of [301, 305, 320.4, 340]) {
      store.setSidebarWidth(width);
      await vi.advanceTimersByTimeAsync(20);
    }
    expect(store.sidebarWidth()).toBe(340);
    expect(saved).toEqual([]);
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS);

    expect(saved).toEqual([{ sidebarWidth: 340 }]);
  });

  it("keeps the running value when a save fails and saves it again later", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    let failing = true;
    const attempts: PreferencesChange[] = [];
    const { store } = setup({
      savePreferences: async (change: PreferencesChange) => {
        attempts.push(change);
        if (failing) throw new Error("500");
      },
    });

    store.setTheme("light");
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS);
    expect(store.saveFailed()).toBe(true);
    expect(store.theme()).toBe("light");

    failing = false;
    await store.savePending();

    expect(store.saveFailed()).toBe(false);
    expect(attempts).toEqual([{ theme: "light" }, { theme: "light" }]);
  });
});
