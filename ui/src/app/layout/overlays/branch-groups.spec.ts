import type { References } from "../../core/repository-types";
import { branchGroups, groupCompletion, withGroup } from "./branch-groups";

const refs = (local: string[], remote: string[]): References =>
  ({
    local: local.map((name) => ({ name })),
    remotes: [{ name: "origin", branches: remote.map((name) => ({ name, fullName: `origin/${name}` })) }],
  }) as unknown as References;

it("lists the groups of local and remote names, most common first, each name once, at most six", () => {
  const groups = branchGroups(
    refs(["main", "feature/a", "feature/b", "bugfix/c", "x1/a", "x2/a", "x3/a", "x4/a"], ["feature/a", "bugfix/c", "bugfix/d", "bugfix/e", "release/1"]),
  );
  expect(groups).toEqual(["bugfix/", "feature/", "release/", "x1/", "x2/", "x3/"]);
});

it("offers no group when no name has one", () => {
  expect(branchGroups(refs(["main", "develop"], ["main"]))).toEqual([]);
});

it("completes the typing with the first group that starts with it, until a slash is typed", () => {
  const groups = ["feature/", "fix/", "bugfix/"];
  expect(groupCompletion("f", groups)).toBe("eature/");
  expect(groupCompletion("fi", groups)).toBe("x/");
  expect(groupCompletion("feature/", groups)).toBeNull();
  expect(groupCompletion("feature/a", groups)).toBeNull();
  expect(groupCompletion("", groups)).toBeNull();
  expect(groupCompletion("z", groups)).toBeNull();
});

it("puts a chosen group at the start, in place of another group that the name starts with", () => {
  const groups = ["feature/", "bugfix/"];
  expect(withGroup("login", "feature/", groups)).toBe("feature/login");
  expect(withGroup("", "feature/", groups)).toBe("feature/");
  expect(withGroup("feature/login", "feature/", groups)).toBe("feature/login");
  expect(withGroup("bugfix/login", "feature/", groups)).toBe("feature/login");
});
