import { provideAppInitializer, inject } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { App } from "./app/app";
import { AppStore } from "./app/state/app.store";

bootstrapApplication(App, {
  providers: [
    // The saved theme and sizes are read before the first paint, so the window does not show the defaults first.
    // Everything else loads in the background and never holds the window back.
    provideAppInitializer(async () => {
      const store = inject(AppStore);
      void store.start();
      await store.loadPreferences();
    }),
  ],
}).catch((error: unknown) => console.error(error));
