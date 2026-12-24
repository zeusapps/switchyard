import { inject } from "@angular/core";
import { signalStoreFeature, withMethods } from "@ngrx/signals";
import { RepositoryService } from "../core/repository-service";
import type { RemovalItem } from "../core/repository-types";

/**
 * The requests of the removal of worktrees. The windows of the removal hold what is shown, so the store keeps no state for it.
 * Each request throws the backend's words when it could not be answered.
 */
export function withRemoval() {
  return signalStoreFeature(
    withMethods((_, service = inject(RepositoryService)) => ({
      readRemovalQuestion: (id: string, path: string) => service.removalQuestion(id, path),
      readFinishedWorktrees: (id: string) => service.finishedWorktrees(id),
      removeWorktrees: (id: string, items: RemovalItem[]) => service.removeWorktrees(id, items),
      deleteLeftover: (leftover: string) => service.deleteLeftover(leftover),
    })),
  );
}
