import type { References } from "../../core/repository-types";

/** How many groups the create-branch prompt offers as chips. */
export const MAX_BRANCH_GROUPS = 6;

/**
 * The name groups that the repository's branches use: the text before the first `/` of a local or remote branch name (the remote's
 * own name is not part of it), most common first, then by name. Each is returned with its closing `/`, as `feature/`. A name counts
 * once, also when it exists locally and on a remote.
 */
export function branchGroups(refs: References): string[] {
  const names = new Set<string>([...refs.local.map((branch) => branch.name), ...refs.remotes.flatMap((remote) => remote.branches.map((branch) => branch.name))]);
  const counts = new Map<string, number>();
  for (const name of names) {
    const slash = name.indexOf("/");
    if (slash <= 0) continue;
    const group = name.slice(0, slash + 1);
    counts.set(group, (counts.get(group) ?? 0) + 1);
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .slice(0, MAX_BRANCH_GROUPS)
    .map(([group]) => group);
}

/** The text to add after `typed` so that it becomes the first group that starts with it; null when none does or the name has a group already. */
export function groupCompletion(typed: string, groups: readonly string[]): string | null {
  if (typed.length === 0 || typed.includes("/")) return null;
  const group = groups.find((candidate) => candidate.length > typed.length && candidate.startsWith(typed));
  return group ? group.slice(typed.length) : null;
}

/** The name after a click on a group chip: the group at the start, in place of a group that the name starts with. */
export function withGroup(name: string, group: string, groups: readonly string[]): string {
  if (name.startsWith(group)) return name;
  const own = groups.find((candidate) => name.startsWith(candidate));
  return group + (own ? name.slice(own.length) : name);
}
