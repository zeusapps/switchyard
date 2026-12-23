import type { RepositoryTab } from "../core/repository-types";
import { tab } from "./fake-repository-service";
import { barItems, movedByStep, movedInGroup, movedItem } from "./tab-order";

const member = (id: string, group: string, isMain = false) => tab(id, { group, groupName: group.toUpperCase(), isMain });
/** A plain tab, a group of Main and two worktrees, another plain tab, and a group without its main worktree. */
const tabs: RepositoryTab[] = [tab("a"), member("main", "p", true), member("one", "p"), member("two", "p"), tab("b"), member("x", "q"), member("y", "q")];
const ids = (list: readonly RepositoryTab[]) => list.map((entry) => entry.id);
const step = (active: string, by: 1 | -1) => movedByStep(tabs, active, by);

it("makes one place of the bar for each group and for each plain tab", () => {
  expect(barItems(tabs).map((item) => [item.project, ids(item.tabs)])).toEqual([
    [null, ["a"]],
    ["P", ["main", "one", "two"]],
    [null, ["b"]],
    ["Q", ["x", "y"]],
  ]);
});

it("moves a tab inside its group, with Main first", () => {
  expect(step("one", 1)).toEqual(["a", "main", "two", "one", "b", "x", "y"]);
  expect(step("y", -1)).toEqual(["a", "main", "one", "two", "b", "y", "x"]);
  expect(movedInGroup(tabs, "p", 2, 1)).toEqual(["a", "main", "two", "one", "b", "x", "y"]);
  expect(movedInGroup(tabs, "p", 1, 0)).toBeNull();
  expect(movedInGroup(tabs, "p", 0, 1)).toBeNull();
});

it("moves the whole group past its neighbour when the tab cannot go further in it, and Main always moves the group", () => {
  const groupLeft = ["main", "one", "two", "a", "b", "x", "y"];
  const groupRight = ["a", "b", "main", "one", "two", "x", "y"];
  expect(step("one", -1)).toEqual(groupLeft);
  expect(step("two", 1)).toEqual(groupRight);
  expect(step("main", -1)).toEqual(groupLeft);
  expect(step("main", 1)).toEqual(groupRight);
});

it("moves a plain tab past a whole group, and nothing past the ends of the bar", () => {
  expect(step("a", 1)).toEqual(["main", "one", "two", "a", "b", "x", "y"]);
  expect(step("b", -1)).toEqual(["a", "b", "main", "one", "two", "x", "y"]);
  expect(step("a", -1)).toBeNull();
  expect(step("y", 1)).toBeNull();
  expect(movedItem(tabs, 3, 0)).toEqual(["x", "y", "a", "main", "one", "two", "b"]);
});
