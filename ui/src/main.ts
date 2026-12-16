import { provideAppInitializer, inject } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { applyTheme } from "./app/core/document-theme";
import { App } from "./app/app";
import { AppStore } from "./app/state/app.store";

bootstrapApplication(App, {
  providers: [
    // The saved theme, color theme and sizes are read before the first paint, so the window does not show the defaults first.
    // Everything else loads in the background and never holds the window back.
    provideAppInitializer(async () => {
      const store = inject(AppStore);
      await store.loadPreferences();
      // The color theme of the mode in view is read before the first paint too, so the window never shows other colors first. It cannot fail.
      await store.syncColorThemes();
      applyTheme(store.theme());
      document.getElementById("startup-page")?.remove();
      void store.start();
    }),
  ],
}).catch((error: unknown) => console.error(error));
