import { effect } from "@angular/core";
import { signalStore, withHooks, withMethods } from "@ngrx/signals";
import { applyTheme } from "../core/document-theme";
import { withAppInfo } from "./with-app-info";
import { withConnection } from "./with-connection";
import { withGitStatus } from "./with-git-status";
import { withPreferences } from "./with-preferences";

export const AppStore = signalStore(
  { providedIn: "root" },
  withAppInfo(),
  withGitStatus(),
  withPreferences(),
  withConnection(),
  withMethods((store) => {
    /** Reads again what the backend may have changed while the connection was down. */
    async function refresh(): Promise<void> {
      await Promise.all([store.loadInfo(), store.checkGit(), store.savePending()]);
    }

    return {
      refresh,
      /**
       * Loads what the window shows and starts the live connection. The parts do not wait for each other:
       * a failing git check does not delay the connection, which is what tells the backend that the interface is ready.
       */
      async start(): Promise<void> {
        store.connect(() => void refresh());
        await Promise.all([store.loadInfo(), store.checkGit()]);
      },
    };
  }),
  withHooks({
    onInit(store) {
      effect(() => applyTheme(store.theme()));
      // A change that is still waiting for its save goes out when the window is hidden or closed.
      const flush = () => void store.savePending();
      addEventListener("pagehide", flush);
      document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flush());
    },
  }),
);
