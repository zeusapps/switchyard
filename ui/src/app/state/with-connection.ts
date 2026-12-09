import { inject } from "@angular/core";
import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import { LiveConnection, LiveHandlers } from "../core/live-connection";

/** "lost" covers a connection that could not be made yet as well as one that dropped; both keep retrying. */
export type ConnectionStatus = "connecting" | "connected" | "lost";

export function withConnection() {
  return signalStoreFeature(
    withState({ connection: "connecting" as ConnectionStatus }),
    withMethods((store, live = inject(LiveConnection)) => ({
      /** Starts the live connection. `restored` is called each time it comes back after a loss. `messages` handles what the backend pushes. */
      connect(restored: () => void, messages: Omit<LiveHandlers, "connected" | "lost"> = {}): void {
        live.open({
          ...messages,
          connected: () => {
            const wasLost = store.connection() === "lost";
            patchState(store, { connection: "connected" });
            if (wasLost) restored();
          },
          lost: () => patchState(store, { connection: "lost" }),
        });
      },
    })),
  );
}
