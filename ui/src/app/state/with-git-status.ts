import { computed, inject } from "@angular/core";
import { patchState, signalStoreFeature, withComputed, withMethods, withState } from "@ngrx/signals";
import { ApiClient } from "../core/api-client";

/** Whether git is known to be there: not yet checked, found, missing, or the check itself failed. */
export type GitResult = "unknown" | "found" | "missing" | "failed";

export function withGitStatus() {
  return signalStoreFeature(
    withState({ gitResult: "unknown" as GitResult, gitVersion: null as string | null, gitProblem: null as string | null, gitChecking: false, gitChecks: 0 }),
    withComputed((store) => ({
      gitFound: computed(() => store.gitResult() === "found"),
    })),
    withMethods((store, api = inject(ApiClient)) => ({
      /** Never throws. While a check runs, the previous result stays visible. */
      async checkGit(): Promise<void> {
        if (store.gitChecking()) return;
        patchState(store, { gitChecking: true });
        try {
          const git = await api.git();
          patchState(store, { gitResult: git.found ? "found" : "missing", gitVersion: git.version, gitProblem: git.problem });
        } catch (error) {
          console.error(error);
          patchState(store, { gitResult: "failed", gitVersion: null, gitProblem: null });
        } finally {
          patchState(store, { gitChecking: false, gitChecks: store.gitChecks() + 1 });
        }
      },
    })),
  );
}
