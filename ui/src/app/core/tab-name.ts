import type { RepositoryTab } from "./repository-types";

/** How a question or a command names a tab: a tab of a group needs its project too, because several groups can have a "Main". */
export function tabName(tab: Pick<RepositoryTab, "name" | "group" | "groupName" | "shortName">): string {
  return tab.group ? `${tab.shortName} of ${tab.groupName}` : tab.name;
}
