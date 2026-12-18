import { commitReason } from "./commit-box";

describe("commitReason", () => {
  const ready = { summary: "Fix", staged: 1, amend: false, inProgress: null };

  it("is available with a summary and something staged", () => {
    expect(commitReason(ready)).toBeNull();
  });

  it("needs a summary, and something staged unless amending", () => {
    expect(commitReason({ ...ready, summary: "  " })).toBe("Write a summary to commit.");
    expect(commitReason({ ...ready, staged: 0 })).toBe("Stage changes to commit.");
    expect(commitReason({ ...ready, staged: 0, amend: true })).toBeNull();
  });

  it("says that finishing a merge comes in a later version, before any other reason", () => {
    expect(commitReason({ ...ready, summary: "", inProgress: "merge" })).toBe("Finishing a merge comes in a later version.");
    expect(commitReason({ ...ready, inProgress: "rebase" })).toBe("Continuing a rebase comes in a later version.");
    expect(commitReason({ ...ready, inProgress: "cherry-pick" })).toBe("Finishing a cherry-pick comes in a later version.");
  });
});
