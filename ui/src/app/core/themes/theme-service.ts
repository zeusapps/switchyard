import { Injectable, InjectionToken, inject } from "@angular/core";
import type { ThemeSource } from "./theme-mapping";
import { MappedColors, MappedTheme, ThemeKind, mapTheme } from "./theme-mapping";
import { themeSheet } from "./theme-css";
import { bundledThemesInfo } from "shiki/themes";

/** The ID of the app's own colors, which are in the style sheet and need no loading. */
export const SWITCHYARD_THEME = "switchyard";

/** Reads one theme file. A test replaces it, for example with one that fails. */
export const THEME_FILE_LOADER = new InjectionToken<(id: string) => Promise<ThemeSource>>("THEME_FILE_LOADER", {
  providedIn: "root",
  factory: () => async (id) => {
    const info = bundledThemesInfo.find((theme) => theme.id === id);
    if (!info) throw new Error(`No theme file for ${id}`);
    return (await info.import()).default as ThemeSource;
  },
});

const STYLE_ID = "switchyard-color-themes";

/**
 * Loads color themes, maps them to the interface colors and puts them into the document. Only the store's features use it.
 * Nothing here throws: a theme that is unknown, of the wrong kind or fails to load is Switchyard's, and the app starts as usual.
 */
@Injectable({ providedIn: "root" })
export class ThemeService {
  private readonly readFile = inject(THEME_FILE_LOADER);
  private readonly loaded = new Map<string, Promise<ThemeSource | null>>();

  /** The mapped colors of a theme for one mode, or null for Switchyard, an ID this build does not know, a theme of the other kind, or a file that fails. */
  async load(id: string, kind: ThemeKind): Promise<MappedTheme | null> {
    if (id === SWITCHYARD_THEME) return null;
    const info = bundledThemesInfo.find((theme) => theme.id === id);
    if (!info || info.type !== kind) return null;
    let file = this.loaded.get(id);
    if (!file) {
      file = this.readFile(id).catch((error: unknown) => {
        console.error(error);
        this.loaded.delete(id);
        return null;
      });
      this.loaded.set(id, file);
    }
    const source = await file;
    if (!source) return null;
    try {
      return { ...mapTheme(source, kind), id, source };
    } catch (error) {
      console.error(error);
      return null;
    }
  }

  /** Replaces the colors of the window. A null mode shows Switchyard's colors again. */
  apply(light: MappedColors | null, dark: MappedColors | null): void {
    let element = document.getElementById(STYLE_ID);
    const sheet = themeSheet(light, dark);
    if (!sheet) {
      element?.remove();
      return;
    }
    if (!element) {
      element = document.createElement("style");
      element.id = STYLE_ID;
      document.head.appendChild(element);
    }
    element.textContent = sheet;
  }
}
