import { inject } from "@angular/core";
import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import { Backend } from "../core/backend";

export type ConnectionStatus = "connecting" | "ready" | "failed";

export function withConnection() {
  return signalStoreFeature(
    withState({ connection: "connecting" as ConnectionStatus }),
    withMethods((store, backend = inject(Backend)) => ({
      async connect(): Promise<void> {
        try {
          await backend.connectLive();
          patchState(store, { connection: "ready" });
        } catch (error) {
          console.error(error);
          patchState(store, { connection: "failed" });
          throw error;
        }
      },
    })),
  );
}
