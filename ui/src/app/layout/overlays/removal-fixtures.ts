import type { RemovalQuestion, RemovalResult } from "../../core/repository-types";

/** For the unit tests of the removal: a question about a clean worktree, and the parts that a test changes. */
export function question(path: string, overrides: Partial<RemovalQuestion> = {}): RemovalQuestion {
  const none = { count: 0, names: [] };
  return {
    token: `token of ${path}`, path, branch: "feature", folderGone: false, losesWork: false, indexUnread: false, refusal: null,
    changes: none, ignoredFiles: none, ignoredFolders: none, commits: { count: 0, items: [] }, operation: null, links: none,
    branchChoice: { name: "feature", canDelete: true, why: null },
    ...overrides,
  };
}

export function result(path: string, outcome: RemovalResult["outcome"], overrides: Partial<RemovalResult> = {}): RemovalResult {
  return { path, outcome, message: null, files: [], programs: [], question: null, left: null, branchDeleted: false, branchMessage: null, ...overrides };
}
