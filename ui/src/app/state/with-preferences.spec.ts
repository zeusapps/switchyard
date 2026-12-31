import { TestBed } from "@angular/core/testing";
import { signalStore } from "@ngrx/signals";
import { ApiClient, PreferencesChange } from "../core/api-client";
import { SAVE_DELAY_MS, withPreferences } from "./with-preferences";

const Store = signalStore({ providedIn: "root" }, withPreferences());

function setup(overrides: Partial<Record<"preferences" | "savePreferences", unknown>> = {}) {
  const saved: PreferencesChange[] = [];
  const api = {
    preferences: async () => ({ theme: "dark", sidebarWidth: 300, detailsWidth: 400, lightTheme: "switchyard", darkTheme: "switchyard" }),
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

  it("reads the collapsed panels, both open from a file without them, and saves them with the widths kept", async () => {
    const old = setup();
    await old.store.loadPreferences();
    expect([old.store.sidebarCollapsed(), old.store.detailsCollapsed()]).toEqual([false, false]);
    old.store.setDetailsCollapsed(true);
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS);
    expect(old.saved).toEqual([{ detailsCollapsed: true }]);
    expect(old.store.detailsWidth()).toBe(400);

    TestBed.resetTestingModule();
    const { store } = setup({ preferences: async () => ({ theme: "dark", sidebarWidth: 300, detailsWidth: 400, sidebarCollapsed: true, detailsCollapsed: false }) });
    await store.loadPreferences();
    expect([store.sidebarCollapsed(), store.detailsCollapsed()]).toEqual([true, false]);
  });

  it("reads and saves the color themes for light and dark", async () => {
    const { store, saved } = setup({ preferences: async () => ({ theme: "dark", sidebarWidth: 300, detailsWidth: 400, lightTheme: "switchyard", darkTheme: "nord" }) });
    await store.loadPreferences();
    expect(store.darkTheme()).toBe("nord");
    expect(store.lightTheme()).toBe("switchyard");

    store.setLightTheme("light-plus");
    store.setDarkTheme("dracula");
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS);

    expect(saved).toEqual([{ lightTheme: "light-plus", darkTheme: "dracula" }]);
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

  it("keeps the file list mode, the diff layout and the whitespace setting, and saves only the field that changed", async () => {
    const { store, saved } = setup({
      preferences: async () => ({ theme: "dark", lightTheme: "switchyard", darkTheme: "switchyard", sidebarWidth: 300, detailsWidth: 400, labelsWidth: 220, fileListMode: "tree", diffLayout: "sideBySide", ignoreWhitespace: true, markdownView: "source" }),
    });
    await store.loadPreferences();
    expect([store.fileListMode(), store.diffLayout(), store.ignoreWhitespace(), store.markdownView()]).toEqual(["tree", "sideBySide", true, "source"]);

    store.setFileListMode("path");
    store.setDiffLayout("unified");
    store.setIgnoreWhitespace(false);
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS);

    // A field that the interface does not send keeps what the backend has, including settings of a newer build.
    expect(saved).toEqual([{ fileListMode: "path", diffLayout: "unified", ignoreWhitespace: false }]);
  });

  it("uses the defaults for settings that an older answer does not have", async () => {
    const { store } = setup();
    await store.loadPreferences();

    expect([store.fileListMode(), store.diffLayout(), store.ignoreWhitespace(), store.markdownView()]).toEqual(["path", "unified", false, "rendered"]);
    expect(store.calmMode()).toBe(false);
  });

  it("has the default key layout from an older answer, and keeps and saves a chosen one, also an unknown one", async () => {
    const old = setup();
    await old.store.loadPreferences();
    expect(old.store.keyLayout()).toBe("default");
    old.store.setKeyLayout("left-hand");
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS);
    expect(old.saved).toEqual([{ keyLayout: "left-hand" }]);

    TestBed.resetTestingModule();
    const { store } = setup({ preferences: async () => ({ keyLayout: "from-a-newer-build" }) });
    await store.loadPreferences();
    expect(store.keyLayout()).toBe("from-a-newer-build");
  });

  it("applies a saved calm preference and persists an explicit toggle", async () => {
    const { store, saved } = setup({ preferences: async () => ({ calmMode: true }) });
    await store.loadPreferences();
    expect(store.calmMode()).toBe(true);

    store.setCalmMode(false);
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS);
    expect(saved).toEqual([{ calmMode: false }]);
  });

  it("persists only an explicit Markdown choice and recovers after a failed save", async () => {
    let failing = true;
    const saved: PreferencesChange[] = [];
    const { store } = setup({
      savePreferences: async (change: PreferencesChange) => { saved.push(change); if (failing) throw new Error("offline"); },
    });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await store.loadPreferences();
    store.setMarkdownView("source");
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS);
    expect(store.markdownView()).toBe("source");
    expect(store.saveFailed()).toBe(true);
    failing = false;
    await store.savePending();
    expect(store.saveFailed()).toBe(false);
    expect(saved).toEqual([{ markdownView: "source" }, { markdownView: "source" }]);
  });
});
