import type { RepositoryTab, SyncKind } from "../core/repository-types";
import { tabName } from "../core/tab-name";

/** Why Restart now is unavailable while the app writes to a repository, in the words of the screen; null when nothing is written. */
export function restartBlock(input: {
  tabs: readonly RepositoryTab[];
  syncRuns: Record<string, { kind: SyncKind }>;
  writes: Record<string, { pending: readonly string[] }>;
  refWrites: Record<string, readonly string[]>;
}): string | null {
  for (const tab of input.tabs) {
    const run = input.syncRuns[tab.id];
    if (run) {
      const word = run.kind === "fetch" ? "fetch" : run.kind.startsWith("pull") ? "pull" : "push";
      return `Wait for the ${word} to finish, then restart.`;
    }
    if ((input.writes[tab.id]?.pending.length ?? 0) > 0 || (input.refWrites[tab.id]?.length ?? 0) > 0) {
      return `Wait for the operation in ${tabName(tab)} to finish, then restart.`;
    }
  }
  return null;
}

/** The tabs with a commit message typed in the box: restarting loses it. */
export function tabsWithTypedMessage(tabs: readonly RepositoryTab[], drafts: Record<string, { summary: string; description: string }>): RepositoryTab[] {
  return tabs.filter((tab) => {
    const draft = drafts[tab.id];
    return !!draft && (draft.summary.trim() !== "" || draft.description.trim() !== "");
  });
}
