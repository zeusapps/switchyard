import { nameState } from "./prompt-validation";

const checked = { checked: true, optional: false };
const answer = (value: string, check: { valid: boolean; exists: boolean; reason?: string } | null) => ({ value, check });

describe("nameState", () => {
  it("is empty for no text and valid for an optional field", () => {
    expect(nameState("", checked, null).state).toBe("empty");
    expect(nameState("", { checked: false, optional: true }, null).state).toBe("valid");
  });

  it("waits for the answer to this exact text", () => {
    expect(nameState("a", checked, null).state).toBe("checking");
    expect(nameState("ab", checked, answer("a", { valid: true, exists: false })).state).toBe("checking");
  });

  it("is valid only for a name that git accepts and that does not exist", () => {
    expect(nameState("a", checked, answer("a", { valid: true, exists: false })).state).toBe("valid");
    expect(nameState("a..b", checked, answer("a..b", { valid: false, exists: false, reason: "'a..b' is not a valid branch name." }))).toEqual({
      state: "invalid",
      message: "'a..b' is not a valid branch name.",
    });
    expect(nameState("main", checked, answer("main", { valid: true, exists: true, reason: "A branch named 'main' already exists." })).state).toBe("invalid");
  });

  it("says so when the name could not be checked", () => {
    expect(nameState("a", checked, answer("a", null)).state).toBe("invalid");
  });

  it("does not accept the current name for a rename", () => {
    expect(nameState("old", { ...checked, unchanged: "old" }, answer("old", { valid: true, exists: true })).state).toBe("unchanged");
  });

  it("accepts any text when the name is not checked", () => {
    expect(nameState("any thing", { checked: false, optional: false }, null).state).toBe("valid");
  });
});
