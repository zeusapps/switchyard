import { computed, DestroyRef, inject, signal } from "@angular/core";
import { patchState, signalStoreFeature, type, withComputed, withMethods, withState } from "@ngrx/signals";
import { Theme } from "../core/api-client";
import { Highlighter } from "../core/highlighter";
import { CodeTheme, CodeThemes } from "../core/highlighting";
import { ThemeService } from "../core/themes/theme-service";
import { MappedTheme, ThemeKind } from "../core/themes/theme-mapping";

/** A previewed theme colors the code only after the marked entry has been still for this long, so that moving through the list stays light. */
export const PREVIEW_CODE_DELAY_MS = 150;

type Preview = { kind: ThemeKind; id: string };

/**
 * The color themes of the window and of highlighted code. The saved choice is in the preferences; this feature loads the themes of
 * the choice (or of a preview that is not saved), puts their colors into the document and tells the highlighter which themes to use.
 * Loading never fails: a theme that is unknown, of the wrong kind or broken is shown as Switchyard.
 */
export function withColorThemes() {
  return signalStoreFeature(
    { state: type<{ theme: Theme; lightTheme: string; darkTheme: string }>() },
    withState({
      /** A theme shown in the window without being saved. It shows the window as if its mode were in use. Null is no preview. */
      themePreview: null as Preview | null,
      /** The themes that code is colored with: null is Switchyard's own colors. */
      codeThemes: { light: null, dark: null } as CodeThemes,
    }),
    withComputed((store) => {
      const media = typeof matchMedia === "function" ? matchMedia("(prefers-color-scheme: light)") : null;
      const light = signal(media?.matches ?? false);
      const update = () => light.set(!!media?.matches);
      media?.addEventListener("change", update);
      inject(DestroyRef).onDestroy(() => media?.removeEventListener("change", update));
      return {
        /** The kind of the saved mode, which follows the system while the mode is system. */
        shownKind: computed<ThemeKind>(() => {
          const mode = store.theme();
          return mode === "system" ? (light() ? "light" : "dark") : mode;
        }),
      };
    }),
    withComputed((store) => ({
      /** The kind the window shows now: the previewed theme's, or else the saved mode's. */
      visibleKind: computed<ThemeKind>(() => store.themePreview()?.kind ?? store.shownKind()),
    })),
    withMethods((store, themes = inject(ThemeService), highlighter = inject(Highlighter)) => {
      const mapped: Record<ThemeKind, MappedTheme | null> = { light: null, dark: null };
      let sequence = 0;
      let codeTimer: ReturnType<typeof setTimeout> | undefined;

      function wanted(kind: ThemeKind): string {
        const preview = store.themePreview();
        if (preview?.kind === kind) return preview.id;
        return kind === "light" ? store.lightTheme() : store.darkTheme();
      }

      const toCode = (kind: ThemeKind): CodeTheme | null => {
        const theme = mapped[kind];
        return theme ? { id: theme.id, backgrounds: theme.code.backgrounds, source: theme.source } : null;
      };

      const sameCode = (a: CodeTheme | null, b: CodeTheme | null) => a?.id === b?.id && a?.backgrounds.join() === b?.backgrounds.join();

      function setCode(): void {
        clearTimeout(codeTimer);
        codeTimer = undefined;
        const next: CodeThemes = { light: toCode("light"), dark: toCode("dark") };
        const current = store.codeThemes();
        if (sameCode(current.light, next.light) && sameCode(current.dark, next.dark)) return;
        highlighter.setThemes(next);
        patchState(store, { codeThemes: next });
      }

      function show(): void {
        themes.apply(mapped.light, mapped.dark);
        const previewing = store.themePreview() !== null;
        if (!previewing) setCode();
        else {
          clearTimeout(codeTimer);
          codeTimer = setTimeout(setCode, PREVIEW_CODE_DELAY_MS);
        }
      }

      /** Loads the wanted theme of one mode and shows it, unless a newer sync has started meanwhile. The service never throws. */
      async function loadInto(kind: ThemeKind, run: number): Promise<boolean> {
        const theme = await themes.load(wanted(kind), kind);
        if (run !== sequence) return false;
        mapped[kind] = theme;
        show();
        return true;
      }

      return {
        /**
         * Loads the themes that are wanted and puts them into the window. It returns once the mode in view is shown, which is what
         * the start waits for, and finishes the other mode in the background. A newer call replaces an older one that is still loading.
         */
        async syncColorThemes(): Promise<void> {
          const run = ++sequence;
          const first = store.visibleKind();
          if (await loadInto(first, run)) void loadInto(first === "light" ? "dark" : "light", run);
        },

        /** Shows a theme of either kind in the window, as if its mode were in use, without saving it. The code follows once it has been still for a moment. */
        previewColorTheme(kind: ThemeKind, id: string): void {
          patchState(store, { themePreview: { kind, id } });
        },

        /** Ends the preview and shows the saved choice again. */
        clearColorThemePreview(): void {
          patchState(store, { themePreview: null });
        },
      };
    }),
  );
}
