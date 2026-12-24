import type { RepositoryTab } from "../core/repository-types";
import { restartBlock, tabsWithTypedMessage } from "./update-restart";

const tab = (id: string, name: string): RepositoryTab => ({ id, name, path: `/x/${name}`, parentName: "x", state: "ready", message: null, refreshError: null, group: null, groupName: null, shortName: name, isMain: true, changedFiles: null, filesLeft: false, canOpenMain: false, groupColor: null, mainPath: null, renamed: false });
const tabs = [tab("a", "alpha"), tab("b", "beta")];

describe("restartBlock", () => {
  it("is null while nothing is written", () => {
    expect(restartBlock({ tabs, syncRuns: {}, writes: { a: { pending: [] } }, refWrites: {} })).toBeNull();
  });

  it("says to wait for the push, the pull or the fetch that runs", () => {
    expect(restartBlock({ tabs, syncRuns: { b: { kind: "forcePush" } }, writes: {}, refWrites: {} })).toBe("Wait for the push to finish, then restart.");
    expect(restartBlock({ tabs, syncRuns: { a: { kind: "pullRebase" } }, writes: {}, refWrites: {} })).toBe("Wait for the pull to finish, then restart.");
    expect(restartBlock({ tabs, syncRuns: { a: { kind: "fetch" } }, writes: {}, refWrites: {} })).toBe("Wait for the fetch to finish, then restart.");
  });

  it("names the repository of another write", () => {
    expect(restartBlock({ tabs, syncRuns: {}, writes: { b: { pending: ["x"] } }, refWrites: {} })).toBe("Wait for the operation in beta to finish, then restart.");
    expect(restartBlock({ tabs, syncRuns: {}, writes: {}, refWrites: { a: ["checkout"] } })).toBe("Wait for the operation in alpha to finish, then restart.");
  });
});

describe("tabsWithTypedMessage", () => {
  it("finds the tabs whose commit box holds text, summary or description", () => {
    const drafts = { a: { summary: "  ", description: "" }, b: { summary: "", description: "why" } };
    expect(tabsWithTypedMessage(tabs, drafts).map((candidate) => candidate.name)).toEqual(["beta"]);
    expect(tabsWithTypedMessage(tabs, {})).toEqual([]);
  });
});
