import { TestBed } from "@angular/core/testing";
import { patchState, signalStore, withState } from "@ngrx/signals";
import { Highlighter } from "../core/highlighter";
import { ALL_PROPERTIES } from "../core/themes/color-pairs";
import { ThemeSource } from "../core/themes/theme-mapping";
import { THEME_FILE_LOADER } from "../core/themes/theme-service";
import { PREVIEW_CODE_DELAY_MS, withColorThemes } from "./with-color-themes";

const files: Record<string, ThemeSource> = {
  dracula: { type: "dark", colors: { "editor.background": "#282a36", "editor.foreground": "#f8f8f2" } },
  nord: { type: "dark", colors: { "editor.background": "#2e3440", "editor.foreground": "#d8dee9" } },
  "light-plus": { type: "light", colors: { "editor.background": "#ffffff", "editor.foreground": "#000000" } },
};

const Store = signalStore(
  { providedIn: "root", protectedState: false },
  withState({ theme: "dark" as "system" | "light" | "dark", lightTheme: "switchyard", darkTheme: "switchyard" }),
  withColorThemes(),
);

function setup(read: (id: string) => Promise<ThemeSource> = async (id) => files[id]) {
  const highlighter = { setThemes: vi.fn() };
  TestBed.configureTestingModule({ providers: [{ provide: THEME_FILE_LOADER, useValue: read }, { provide: Highlighter, useValue: highlighter }] });
  return { store: TestBed.inject(Store), highlighter };
}

const sheet = () => document.getElementById("switchyard-color-themes")?.textContent ?? "";

describe("withColorThemes", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    document.getElementById("switchyard-color-themes")?.remove();
  });

  it("shows Switchyard, and writes nothing, until a theme is chosen", async () => {
    const { store, highlighter } = setup();
    await store.syncColorThemes();
    expect(sheet()).toBe("");
    expect(store.codeThemes()).toEqual({ light: null, dark: null });
    expect(highlighter.setThemes).not.toHaveBeenCalled();
  });

  it("waits only for the mode in view and finishes the other one in the background", async () => {
    let releaseLight!: () => void;
    const read = (id: string) => (id === "light-plus" ? new Promise<ThemeSource>((done) => (releaseLight = () => done(files[id]))) : Promise.resolve(files[id]));
    const { store } = setup(read);
    patchState(store, { theme: "dark", darkTheme: "dracula", lightTheme: "light-plus" });

    await store.syncColorThemes();
    expect(sheet()).toContain("--surface: #282a36");
    expect(sheet()).not.toContain('data-theme="light"');

    releaseLight();
    await vi.advanceTimersByTimeAsync(0);
    expect(sheet()).toContain('data-theme="light"');
  });

  it("gives the highlighter the code colors of both modes", async () => {
    const { store, highlighter } = setup();
    patchState(store, { darkTheme: "dracula" });
    await store.syncColorThemes();

    const dark = store.codeThemes().dark!;
    expect(dark.id).toBe("dracula");
    expect(dark.backgrounds).toHaveLength(5);
    expect(store.codeThemes().light).toBeNull();
    expect(highlighter.setThemes).toHaveBeenCalledWith(store.codeThemes());
  });

  it("previews a theme in the window at once, colors the code after 150 ms without change, and leaves the saved choice alone", async () => {
    const { store, highlighter } = setup();
    patchState(store, { darkTheme: "dracula" });
    await store.syncColorThemes();
    highlighter.setThemes.mockClear();

    store.previewColorTheme("dark", "nord");
    await store.syncColorThemes();
    expect(sheet()).toContain("--surface: #2e3440");
    expect(store.darkTheme()).toBe("dracula");
    expect(highlighter.setThemes).not.toHaveBeenCalled();

    store.previewColorTheme("dark", "dracula");
    await store.syncColorThemes();
    await vi.advanceTimersByTimeAsync(PREVIEW_CODE_DELAY_MS - 1);
    expect(highlighter.setThemes).not.toHaveBeenCalled();
    store.previewColorTheme("dark", "nord");
    await store.syncColorThemes();
    await vi.advanceTimersByTimeAsync(PREVIEW_CODE_DELAY_MS);
    expect(highlighter.setThemes).toHaveBeenCalledTimes(1);
    expect(store.codeThemes().dark?.id).toBe("nord");

    store.clearColorThemePreview();
    await store.syncColorThemes();
    expect(sheet()).toContain("--surface: #282a36");
    expect(store.codeThemes().dark?.id).toBe("dracula");
  });

  it("previews a theme of the other kind in the window as if its mode were in use, and the code follows", async () => {
    const { store, highlighter } = setup();
    patchState(store, { theme: "dark", darkTheme: "dracula", lightTheme: "switchyard" });
    await store.syncColorThemes();
    expect(store.visibleKind()).toBe("dark");

    store.previewColorTheme("light", "light-plus");
    expect(store.visibleKind()).toBe("light");
    await store.syncColorThemes();
    expect(sheet()).toContain('data-theme="light"');
    expect(sheet()).toContain("--surface: #ffffff");
    expect(store.theme()).toBe("dark");
    expect(store.lightTheme()).toBe("switchyard");
    highlighter.setThemes.mockClear();
    await vi.advanceTimersByTimeAsync(PREVIEW_CODE_DELAY_MS);
    expect(store.codeThemes().light?.id).toBe("light-plus");

    store.clearColorThemePreview();
    await store.syncColorThemes();
    expect(store.visibleKind()).toBe("dark");
    expect(store.codeThemes().light).toBeNull();
    expect(sheet()).not.toContain('data-theme="light"');
  });

  it("keeps a preview file with its own ID while the next file is slow", async () => {
    let finish!: () => void;
    const { store } = setup((id) => id === "nord"
      ? new Promise((resolve) => finish = () => resolve(files[id]))
      : Promise.resolve(files[id]));
    store.previewColorTheme("dark", "dracula");
    await store.syncColorThemes();
    store.previewColorTheme("dark", "nord");
    const loading = store.syncColorThemes();
    await vi.advanceTimersByTimeAsync(PREVIEW_CODE_DELAY_MS);
    expect(store.codeThemes().dark).toMatchObject({ id: "dracula", source: files["dracula"] });
    finish();
    await loading;
    await vi.advanceTimersByTimeAsync(PREVIEW_CODE_DELAY_MS);
    expect(store.codeThemes().dark).toMatchObject({ id: "nord", source: files["nord"] });
  });

  it("ignores an obsolete load even when the other mode updates the sheet afterwards", async () => {
    const finish: Record<string, () => void> = {};
    const { store } = setup((id) => id === "dracula" ? Promise.resolve(files[id])
      : new Promise((resolve) => finish[id] = () => resolve(files[id])));
    patchState(store, { darkTheme: "nord" });
    const obsolete = store.syncColorThemes();
    patchState(store, { darkTheme: "dracula", lightTheme: "light-plus" });
    await store.syncColorThemes();
    finish["nord"]();
    await obsolete;
    finish["light-plus"]();
    await vi.advanceTimersByTimeAsync(0);
    expect(sheet()).toContain("--surface: #282a36");
    expect(store.codeThemes().dark?.id).toBe("dracula");
    expect(store.codeThemes().light?.id).toBe("light-plus");
  });

  it("shows Switchyard for an unknown ID, a theme of the other kind and a theme that fails to load, and never throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { store } = setup(async () => {
      throw new Error("chunk failed");
    });
    for (const id of ["not-in-this-build", "light-plus", "dracula"]) {
      patchState(store, { darkTheme: id });
      await expect(store.syncColorThemes()).resolves.toBeUndefined();
      expect(sheet()).toBe("");
      expect(store.darkTheme()).toBe(id);
    }
  });

  it("writes every property of a theme", async () => {
    const { store } = setup();
    patchState(store, { darkTheme: "nord" });
    await store.syncColorThemes();
    for (const property of ALL_PROPERTIES) expect(sheet()).toContain(`--${property}: `);
  });
});
