import { inject } from "@angular/core";
import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import { ApiClient } from "../core/api-client";

export type InfoStatus = "loading" | "ready" | "failed";

export function withAppInfo() {
  return signalStoreFeature(
    withState({ name: "", version: "", commit: null as string | null, development: false, undoneUpdate: null as string | null, infoStatus: "loading" as InfoStatus }),
    withMethods((store, api = inject(ApiClient)) => ({
      /** Never throws: a failure is shown as the status, so that the other parts keep working. */
      async loadInfo(): Promise<void> {
        try {
          const info = await api.info();
          patchState(store, {
            name: info.name,
            version: info.version,
            commit: info.commit ?? null,
            development: info.development === true,
            undoneUpdate: info.undoneUpdate ?? null,
            infoStatus: "ready",
          });
          document.title = info.title;
        } catch (error) {
          console.error(error);
          patchState(store, { infoStatus: "failed" });
        }
      },
    })),
  );
}
