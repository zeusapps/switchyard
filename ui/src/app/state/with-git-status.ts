import { inject } from "@angular/core";
import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import { Backend } from "../core/backend";

export function withGitStatus() {
  return signalStoreFeature(
    withState({ gitFound: false, gitVersion: null as string | null }),
    withMethods((store, backend = inject(Backend)) => ({
      async checkGit(): Promise<void> {
        const git = await backend.git();
        patchState(store, { gitFound: git.found, gitVersion: git.version });
      },
    })),
  );
}
