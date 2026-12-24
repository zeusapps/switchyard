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

/**
 * One statement of the question, with the names under it. `safe` has a checkmark and `lost` an exclamation mark; what goes without
 * counting as lost work, and what the user chose to delete, has no mark.
 */
export interface QuestionLine {
  mark: "safe" | "lost" | null;
  text: string;
  names: string[];
  /** How many there are beyond the names. */
  more: number;
  about?: "branch" | "links";
}

const line = (mark: QuestionLine["mark"], text: string, names: string[] = [], more = 0, about?: QuestionLine["about"]): QuestionLine => ({ mark, text, names, more, about });
const listed = (mark: QuestionLine["mark"], text: string, list: NamedList): QuestionLine => line(mark, text, list.names, list.count - list.names.length);

/**
 * What goes and what stays, in the order of the question: files first, then what is ignored, the commits, a merge or rebase, the
 * branch and the links. A checkmark stands only for what the question's data proves; files in use are looked for after the
 * confirmation, so no line speaks of them. The cleanup says in one line that nothing would be lost, and names the branches once.
 */
export function questionLines(question: RemovalQuestion, deleteBranch: boolean, inCleanup: boolean): QuestionLine[] {
  const { folderGone, losesWork, indexUnread, changes, ignoredFiles, ignoredFolders, commits, operation, links, branchChoice } = question;
  const brief = inCleanup && !losesWork;
  const full = !inCleanup;
  const lines: QuestionLine[] = [];
  if (brief) lines.push(line("safe", "Nothing would be lost"));
  if (indexUnread) lines.push(line(null, "What was staged here could not be read, so it is not checked"));
  if (changes.count > 0) lines.push(listed("lost", `${counted(changes.count, "changed or new file")} would be lost`, changes));
  else if (full && !folderGone) lines.push(line("safe", "No changed or new files"));
  if (ignoredFiles.count > 0) {
    lines.push(listed("lost", `${counted(ignoredFiles.count, "ignored file")} would be lost (git does not track ${ignoredFiles.count === 1 ? "it" : "them"})`, ignoredFiles));
  }
  if (ignoredFolders.count > 0) {
    lines.push(listed(null, `${counted(ignoredFolders.count, "ignored folder")}, such as build output, ${ignoredFolders.count === 1 ? "is" : "are"} deleted with the folder`, ignoredFolders));
  }
  if (commits.count > 0) {
    const names = commits.items.map((commit) => `${commit.hash.slice(0, 7)} ${commit.subject}`);
    lines.push(line("lost", `${counted(commits.count, "commit")} that no branch, tag or remote has would be lost`, names, commits.count - names.length));
  } else if (full) {
    lines.push(line("safe", "No commits would be lost"));
  }
  if (operation) lines.push(line("lost", `A ${operation} is in progress and would be lost`));
  if (full && branchChoice) {
    lines.push(deleteBranch
      ? line(null, `The branch ${branchChoice.name} is deleted too. A branch on a remote stays.`, [], 0, "branch")
      : line("safe", `The branch ${branchChoice.name} and its commits stay`, [], 0, "branch"));
  }
  if (links.count > 0 && !brief) {
    const rest = links.count > links.names.length ? ` and ${links.count - links.names.length} more` : "";
    const what = links.count === 1 ? "The link is removed, and what it points at stays" : `${counted(links.count, "link")} are removed, and what they point at stays`;
    lines.push(line(full ? "safe" : null, `${what}: ${links.names.join(", ")}${rest}`, [], 0, "links"));
  }
  return lines;
}

/** The confirming button. When work would be lost it says so. */
export function confirmWords(question: RemovalQuestion): string {
  if (question.folderGone) return question.losesWork ? "Forget and lose this work" : "Forget worktree";
  return question.losesWork ? "Remove and lose this work" : "Remove worktree";
}

/** What "Also delete their merged branches" does with the chosen worktrees. One with a detached HEAD has no branch. */
export function branchPlan(chosen: readonly RemovalQuestion[]) {
  const going: string[] = [];
  const kept: { path: string; branch: string; why: string | null }[] = [];
  for (const { path, branchChoice } of chosen) {
    if (branchChoice?.canDelete) going.push(branchChoice.name);
    else if (branchChoice) kept.push({ path, branch: branchChoice.name, why: branchChoice.why });
  }
  return { going, kept };
}

/** The button of the cleanup, for the chosen worktrees and the number of branches that go with them. */
export function cleanupWords(chosen: readonly RemovalQuestion[], branches = 0): string {
  if (chosen.length === 0) return "Remove worktrees";
  const many = counted(chosen.length, "worktree");
  const verb = chosen.every((question) => question.folderGone) ? "Forget" : "Remove";
  const goes = branches > 0 ? `${many} and ${counted(branches, "branch", "branches")}` : many;
  if (!chosen.some((question) => question.losesWork)) return `${verb} ${goes}`;
  return `${verb} ${goes}${branches > 0 ? "," : ""} and lose work`;
}
