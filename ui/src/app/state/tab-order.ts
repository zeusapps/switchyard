import type { RepositoryTab } from "../core/repository-types";

/** One place of the tab bar: a group of worktrees, or a plain tab. The backend sends the tabs of a group next to each other, Main first. */
export interface BarItem {
  key: string;
  /** The project name of a group, or null for a plain tab. */
  project: string | null;
  /** The number of the group's color, or null for a plain tab. */
  color: number | null;
  tabs: RepositoryTab[];
}

export function barItems(tabs: readonly RepositoryTab[]): BarItem[] {
  const items: BarItem[] = [];
  for (const tab of tabs) {
    const key = tab.group ?? tab.id;
    const last = items[items.length - 1];
    if (tab.group && last?.key === key) last.tabs.push(tab);
    else items.push({ key, project: tab.group ? tab.groupName : null, color: tab.group ? tab.groupColor : null, tabs: [tab] });
  }
  return items;
}

const idsOf = (items: readonly BarItem[]) => items.flatMap((item) => item.tabs.map((tab) => tab.id));

function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const result = [...list];
  result.splice(to, 0, ...result.splice(from, 1));
  return result;
}

/** The tab IDs after a place of the bar (a group or a plain tab) moved, or null when nothing changes. */
export function movedItem(tabs: readonly RepositoryTab[], from: number, to: number): string[] | null {
  const items = barItems(tabs);
  if (from === to || !items[from] || !items[to]) return null;
  return idsOf(moved(items, from, to));
}

/** The tab IDs after a tab moved inside its group, or null when nothing changes. Main does not move and nothing moves before it. */
export function movedInGroup(tabs: readonly RepositoryTab[], key: string, from: number, to: number): string[] | null {
  const items = barItems(tabs);
  const item = items.find((candidate) => candidate.key === key);
  if (!item || from === to || !item.tabs[from] || !item.tabs[to]) return null;
  if (item.tabs[0].isMain && (from === 0 || to === 0)) return null;
  item.tabs = moved(item.tabs, from, to);
  return idsOf(items);
}

/**
 * The tab IDs after the active tab took one step left (-1) or right (1), or null when nothing changes. A tab of a group changes places
 * inside its group; when it cannot go further there, as Main never can, the whole group steps past its neighbour.
 */
export function movedByStep(tabs: readonly RepositoryTab[], activeId: string | null, step: 1 | -1): string[] | null {
  const items = barItems(tabs);
  const at = items.findIndex((item) => item.tabs.some((tab) => tab.id === activeId));
  if (at < 0) return null;
  const item = items[at];
  const from = item.tabs.findIndex((tab) => tab.id === activeId);
  return movedInGroup(tabs, item.key, from, from + step) ?? movedItem(tabs, at, at + step);
}
