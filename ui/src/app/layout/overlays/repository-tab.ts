import type { RepositoryTab } from "../../core/repository-types";
import { samePath } from "../../core/same-path";

/**
 * A tab to reach a repository with: the tab `id` or another of its repository (`mainPath`), one whose folder is not among those that
 * go, Main first. A removal closes the tab of a worktree that is gone, so a later request cannot use it.
 */
export function repositoryTab(tabs: readonly RepositoryTab[], id: string, mainPath: string, goes: readonly string[]): string {
  const stays = tabs.filter((tab) => tab.mainPath === mainPath && mainPath !== "" && !goes.some((path) => samePath(path, tab.path)));
  return (stays.find((tab) => tab.isMain) ?? stays.find((tab) => tab.id === id) ?? stays[0])?.id ?? id;
}
