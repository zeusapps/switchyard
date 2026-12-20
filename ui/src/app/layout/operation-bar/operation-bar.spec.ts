import type { OperationInfo } from "../../core/repository-types";
import { operationText } from "./operation-bar";

const operation = (overrides: Partial<OperationInfo>): OperationInfo => ({ kind: "merge", source: null, target: null, hash: null, step: null, total: null, conflicted: 0, ...overrides });

describe("operationText", () => {
  it("names the branches of a merge, and falls back to the merged commit when git's message was changed", () => {
    expect(operationText(operation({ source: "feature", target: "main" }))).toBe("Merging feature into main");
    expect(operationText(operation({ hash: "abcdef0123456789" }))).toBe("Merging commit abcdef0");
    expect(operationText(operation({}))).toBe("Merging");
  });

  it("names the branches and the commit that a rebase has reached", () => {
    expect(operationText(operation({ kind: "rebase", source: "feature", target: "main", step: 2, total: 3 }))).toBe("Rebasing feature onto main · commit 2 of 3");
    expect(operationText(operation({ kind: "rebase", source: null, hash: "abcdef0123", step: 1, total: 1 }))).toBe("Rebasing the checked-out commits onto abcdef0 · commit 1 of 1");
  });
});
