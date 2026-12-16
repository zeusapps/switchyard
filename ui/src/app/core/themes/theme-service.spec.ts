import { TestBed } from "@angular/core/testing";
import { THEME_FILE_LOADER, ThemeService } from "./theme-service";
import { themeSheet } from "./theme-css";
import { mapTheme, ThemeSource } from "./theme-mapping";
import { ALL_PROPERTIES } from "./color-pairs";

const dracula: ThemeSource = { type: "dark", colors: { "editor.background": "#282a36", "editor.foreground": "#f8f8f2" } };

function setup(readFile: (id: string) => Promise<ThemeSource>) {
  TestBed.configureTestingModule({ providers: [{ provide: THEME_FILE_LOADER, useValue: readFile }] });
  return TestBed.inject(ThemeService);
}

describe("ThemeService", () => {
  afterEach(() => document.getElementById("switchyard-color-themes")?.remove());

  it("loads a theme once, and answers Switchyard, an unknown ID and a theme of the other kind with null, without reading a file", async () => {
    const read = vi.fn(async () => dracula);
    const service = setup(read);

    expect(await service.load("switchyard", "dark")).toBeNull();
    expect(await service.load("not-in-this-build", "dark")).toBeNull();
    expect(await service.load("dracula", "light")).toBeNull();
    expect(read).not.toHaveBeenCalled();

    const first = await service.load("dracula", "dark");
    await service.load("dracula", "dark");
    expect(first?.colors["surface"]).toBe("#282a36");
    expect(first).toMatchObject({ id: "dracula", source: dracula });
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("answers null and keeps going when a theme file fails to load, and tries again next time", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const read = vi.fn<(id: string) => Promise<ThemeSource>>().mockRejectedValueOnce(new Error("chunk failed")).mockResolvedValue(dracula);
    const service = setup(read);

    expect(await service.load("dracula", "dark")).toBeNull();
    expect(await service.load("dracula", "dark")).not.toBeNull();
    expect(console.error).toHaveBeenCalledTimes(1);
  });

  it("answers null for a theme file that cannot be mapped", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const service = setup(async () => ({ colors: {} }));
    expect(await service.load("dracula", "dark")).toBeNull();
  });

  it("writes one style element, replaces it on every change and removes it when both modes are Switchyard", async () => {
    const service = setup(async () => dracula);
    const dark = await service.load("dracula", "dark");

    service.apply(null, dark);
    service.apply(null, dark);
    expect(document.querySelectorAll("#switchyard-color-themes")).toHaveLength(1);
    expect(document.getElementById("switchyard-color-themes")!.textContent).toContain("--surface: #282a36");

    service.apply(null, null);
    expect(document.getElementById("switchyard-color-themes")).toBeNull();
  });
});

describe("themeSheet", () => {
  const light = mapTheme({ type: "light", colors: { "editor.background": "#ffffff", "editor.foreground": "#222222" } }, "light");
  const dark = mapTheme(dracula, "dark");

  it("uses the selectors of the built-in sheet, so that following the system needs no code", () => {
    const sheet = themeSheet(light, dark);
    expect(sheet).toContain(":root{color-scheme: dark;");
    expect(sheet).toContain("@media (prefers-color-scheme: light){:root:not([data-theme]){color-scheme: light;");
    expect(sheet).toContain(':root[data-theme="dark"]{');
    expect(sheet).toContain(':root[data-theme="light"]{');
  });

  it("holds every property, and nothing for a mode that keeps Switchyard's colors", () => {
    const onlyDark = themeSheet(null, dark);
    for (const property of ALL_PROPERTIES) expect(onlyDark).toContain(`--${property}: `);
    expect(onlyDark).not.toContain("prefers-color-scheme");
    expect(onlyDark).not.toContain('data-theme="light"');
    expect(themeSheet(null, null)).toBe("");
  });
});
