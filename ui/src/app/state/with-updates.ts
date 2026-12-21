import { inject } from "@angular/core";
import { patchState, signalStoreFeature, withComputed, withMethods, withState } from "@ngrx/signals";
import { computed } from "@angular/core";
import { ApiClient, type UpdateState } from "../core/api-client";
import { errorText } from "./notice";

/**
 * Updates of an installed release: what the backend knows (the offer, the install's progress, the answer to the last asked check) and
 * the buttons' requests. The backend pushes every change, so the progress needs no polling. A development build has `installed` false.
 */
export function withUpdates() {
  return signalStoreFeature(
    withState({
      updates: null as UpdateState | null,
      /** The check that the user asked for is running. */
      updateChecking: false,
      /** The sentence of the last refused install or restart. */
      updateRefusal: null as string | null,
    }),
    withComputed((store) => ({
      /** The words of the status bar's notice, or null when there is nothing to say. */
      updateNotice: computed(() => {
        const state = store.updates();
        if (!state?.installed || !state.offer) return null;
        const version = state.offer.version;
        switch (state.phase) {
          case "downloading":
          case "installing":
            return `Updating to ${version}${state.phase === "downloading" ? ` (${state.percent}%)` : ""}`;
          case "ready":
            return `Update ${version} ready to start`;
          default:
            return `Update ${version} available`;
        }
      }),
    })),
    withMethods((store, api = inject(ApiClient)) => ({
      applyUpdates(state: UpdateState): void {
        patchState(store, { updates: state });
      },
      /** Reads the state. Without an answer the interface shows no update. */
      async loadUpdates(): Promise<void> {
        try {
          patchState(store, { updates: await api.updates() });
        } catch (error) {
          console.error(error);
        }
      },
      /** The user's Check for updates. The answer says why nothing is offered. */
      async checkForUpdates(): Promise<void> {
        patchState(store, { updateChecking: true, updateRefusal: null });
        try {
          patchState(store, { updates: await api.checkForUpdates() });
        } catch (error) {
          console.error(error);
          patchState(store, { updateRefusal: errorText(error) });
        } finally {
          patchState(store, { updateChecking: false });
        }
      },
      async installUpdate(): Promise<void> {
        patchState(store, { updateRefusal: null });
        try {
          await api.installUpdate();
          // The first progress message may come before the answer; reading the state shows the start either way.
          patchState(store, { updates: await api.updates() });
        } catch (error) {
          patchState(store, { updateRefusal: error instanceof Error ? error.message : errorText(error) });
        }
      },
      async cancelUpdate(): Promise<void> {
        try {
          await api.cancelUpdate();
          patchState(store, { updates: await api.updates() });
        } catch (error) {
          console.error(error);
        }
      },
      /** Closes the app into the installed version. A refusal (a write runs) is shown in the panel. */
      async restartNow(): Promise<void> {
        patchState(store, { updateRefusal: null });
        try {
          await api.restartNow();
        } catch (error) {
          patchState(store, { updateRefusal: error instanceof Error ? error.message : errorText(error) });
        }
      },
      async openReleaseNotes(): Promise<void> {
        try {
          await api.openReleaseNotes();
        } catch (error) {
          console.error(error);
        }
      },
    })),
  );
}
