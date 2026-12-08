import { inject } from "@angular/core";
import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import { Backend } from "../core/backend";

export function withAppInfo() {
  return signalStoreFeature(
    withState({ name: "", version: "" }),
    withMethods((store, backend = inject(Backend)) => ({
      async loadInfo(): Promise<void> {
        const info = await backend.info();
        patchState(store, { name: info.name, version: info.version });
        document.title = info.name;
      },
    })),
  );
}
