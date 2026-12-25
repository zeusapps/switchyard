import { inject } from "@angular/core";
import { signalStoreFeature, withMethods } from "@ngrx/signals";
import { RepositoryService } from "../core/repository-service";
import type { CreateWorktree, WorktreeStart } from "../core/repository-types";

/**
 * The requests of New worktree and of the links of the working folder. The window and the file list hold what is shown, so the
 * store keeps no state for them. Each request throws the backend's words when it could not be answered.
 */
export function withCreation() {
  return signalStoreFeature(
    withMethods((_, service = inject(RepositoryService)) => ({
      readNewWorktree: (id: string, start: WorktreeStart) => service.newWorktree(id, start),
      readNewWorktreeLinks: (id: string) => service.newWorktreeLinks(id),
      readWorktreeName: (id: string, start: WorktreeStart, name: string, folder: string | null, signal?: AbortSignal) => service.worktreeName(id, start, name, folder, signal),
      createWorktree: (id: string, request: CreateWorktree) => service.createWorktree(id, request),
      readLinks: (id: string, signal?: AbortSignal) => service.links(id, signal),
      openLinkTarget: (id: string, path: string) => service.openLinkTarget(id, path),
    })),
  );
}
