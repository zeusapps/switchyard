import type { FinishedReason, NamedList, RemovalQuestion } from "../../core/repository-types";

/** The words of the removal of worktrees: the question, the messages and the marks say the same things in the same way. */
export const counted = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** The name of a worktree, as the sidebar shows it: the last part of its folder. */
export function folderName(path: string): string {
  return path.replace(/[\\/]+$/, "").split(/[\\/]/).pop() ?? path;
}

/** The mark of a finished worktree in the sidebar and the cleanup window. A folder that is gone has the mark "missing" already. */
export const FINISHED_MARKS: Record<FinishedReason, string> = { merged: "merged", upstreamGone: "remote gone", folderGone: "missing" };

export const FINISHED_REASONS: Record<FinishedReason, string> = {
  merged: "Merged into the default branch.",
  upstreamGone: "Its branch is gone on the remote.",
  folderGone: "Its folder is gone.",
};

/** One kind of thing that goes, or that stays: a sentence and the names under it. */
export interface LossGroup {
  heading: string;
  names: string[];
  /** How many there are beyond the names. */
  more: number;
}

const group = (list: NamedList, heading: string): LossGroup[] =>
  list.count > 0 ? [{ heading, names: list.names, more: list.count - list.names.length }] : [];

/** What goes with the folder, in the order of the question: files first, then what is ignored, the commits and a merge or rebase. */
export function lossGroups(question: RemovalQuestion): LossGroup[] {
  const { changes, ignoredFiles, ignoredFolders, commits, operation } = question;
  return [
    ...group(changes, counted(changes.count, "changed or new file")),
    ...group(ignoredFiles, `${counted(ignoredFiles.count, "ignored file")} (git does not track ${ignoredFiles.count === 1 ? "it" : "them"})`),
    ...group(ignoredFolders, `${counted(ignoredFolders.count, "ignored folder")}, such as build output`),
    ...(commits.count > 0
      ? [{
          heading: `${counted(commits.count, "commit")} that no branch, tag or remote has`,
          names: commits.items.map((commit) => `${commit.hash.slice(0, 7)} ${commit.subject}`),
          more: commits.count - commits.items.length,
        }]
      : []),
    ...(operation ? [{ heading: `A ${operation} is in progress. It cannot be continued afterwards.`, names: [], more: 0 }] : []),
  ];
}

/** The confirming button. When work would be lost it says so. */
export function confirmWords(question: RemovalQuestion): string {
  if (question.folderGone) return question.losesWork ? "Forget and lose this work" : "Forget worktree";
  return question.losesWork ? "Remove and lose this work" : "Remove worktree";
}

/** The button of the cleanup, for the chosen worktrees. */
export function cleanupWords(chosen: readonly RemovalQuestion[]): string {
  if (chosen.length === 0) return "Remove worktrees";
  const many = counted(chosen.length, "worktree");
  const verb = chosen.every((question) => question.folderGone) ? "Forget" : "Remove";
  return chosen.some((question) => question.losesWork) ? `${verb} ${many} and lose work` : `${verb} ${many}`;
}
