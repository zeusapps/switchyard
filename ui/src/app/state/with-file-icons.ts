import { computed, inject, Signal } from "@angular/core";
import { patchState, signalStoreFeature, type, withComputed, withMethods, withState } from "@ngrx/signals";
import { IconKind, IconRules, iconFor } from "../core/file-icons/file-icon-rules";
import { FileIconService } from "../core/file-icons/file-icon-service";
import { ThemeKind } from "../core/themes/theme-mapping";

/** Chooses the icon of a path, or null while the rules are not loaded or when they could not be. */
export type FileIconFor = (path: string, kind: IconKind) => string | null;

/**
 * The icon rules, loaded once on first use, and the function that chooses an icon with the color mode in view (a previewed theme of the
 * other mode included). A failure to load lasts for the session: rows keep their empty icon space and nothing is retried.
 */
export function withFileIcons() {
  return signalStoreFeature(
    { props: type<{ visibleKind: Signal<ThemeKind> }>() },
    withState({ iconRules: null as IconRules | null }),
    withComputed((store) => ({
      /** The function changes with the rules and the mode, so what draws icons draws them again. */
      fileIconFor: computed<FileIconFor>(() => {
        const rules = store.iconRules();
        const mode = store.visibleKind();
        return (path, kind) => iconFor(path, kind, mode, rules);
      }),
    })),
    withMethods((store, service = inject(FileIconService)) => {
      let requested = false;
      return {
        /** Starts loading the rules, the first time that a file or folder row or a diff header is shown. Later calls do nothing. */
        loadFileIcons(): void {
          if (requested) return;
          requested = true;
          service.load().then(
            (rules) => patchState(store, { iconRules: rules }),
            (error) => console.error(error),
          );
        },
      };
    }),
  );
}
