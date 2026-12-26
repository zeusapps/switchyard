import { DestroyRef, inject } from "@angular/core";
import { patchState, signalStoreFeature, withHooks, withMethods, withState } from "@ngrx/signals";
import { RepositoryService } from "../core/repository-service";
import { pathKey } from "../core/same-path";
import type { AgentSession } from "../core/repository-types";

/** How often the list is read while the window has the focus. */
export const AGENT_READ_PACE_MS = 60_000;

const NONE: readonly AgentSession[] = [];

/**
 * The live agent sessions of the worktrees of the open projects, for the badge and the line of two questions. The list is read at a slow
 * pace while the window has the focus, once when it gets the focus back, and when one of the two questions opens; never two reads at once.
 * A list that cannot be read is an empty one, without a word.
 */
export function withAgents() {
  return signalStoreFeature(
    withState({ agents: {} as Record<string, readonly AgentSession[]> }),
    withMethods((store, service = inject(RepositoryService)) => {
      let running: Promise<void> | null = null;

      async function read(): Promise<void> {
        try {
          const answer = await service.agentSessions();
          patchState(store, { agents: Object.fromEntries(answer.worktrees.map((tree) => [pathKey(tree.path), tree.sessions])) });
        } catch (error) {
          console.error(error);
          patchState(store, { agents: {} });
        }
      }

      return {
        loadAgents: (): Promise<void> => (running ??= read().finally(() => (running = null))),
        agentsAt: (path: string): readonly AgentSession[] => store.agents()[pathKey(path)] ?? NONE,
      };
    }),
    withHooks({
      onInit(store, destroyed = inject(DestroyRef)) {
        let pace: ReturnType<typeof setInterval> | undefined;
        const inUse = () => document.visibilityState === "visible" && document.hasFocus();
        const changed = () => {
          if (!inUse()) {
            clearInterval(pace);
            pace = undefined;
          } else if (pace === undefined) {
            void store.loadAgents();
            pace = setInterval(() => void store.loadAgents(), AGENT_READ_PACE_MS);
          }
        };
        window.addEventListener("focus", changed);
        window.addEventListener("blur", changed);
        document.addEventListener("visibilitychange", changed);
        destroyed.onDestroy(() => {
          window.removeEventListener("focus", changed);
          window.removeEventListener("blur", changed);
          document.removeEventListener("visibilitychange", changed);
          clearInterval(pace);
        });
        changed();
      },
    }),
  );
}
