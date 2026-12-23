import { tabName } from "./tab-name";

it("names the project with the worktree for a tab of a group only", () => {
  expect(tabName({ name: "Project-worktrees", group: null, groupName: null, shortName: "Project-worktrees" })).toBe("Project-worktrees");
  expect(tabName({ name: "Project-ABC-101", group: "g", groupName: "Project", shortName: "ABC-101" })).toBe("ABC-101 of Project");
});
