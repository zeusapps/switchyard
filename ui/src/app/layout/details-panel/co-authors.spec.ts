import { describe, expect, it } from "vitest";
import { coAuthorsOf } from "./co-authors";

describe("coAuthorsOf", () => {
  it("finds a trailer in any letter case", () => {
    const message = "Subject\n\nco-authored-by: Ada <ada@example.test>\nCO-AUTHORED-BY: Sam <sam@example.test>";
    expect(coAuthorsOf(message)).toEqual([
      { name: "Ada", email: "ada@example.test" },
      { name: "Sam", email: "sam@example.test" },
    ]);
  });

  it("lists several people in the order they appear", () => {
    const message = "S\n\nCo-Authored-By: B <b@x.test>\nCo-Authored-By: A <a@x.test>\nCo-Authored-By: C <c@x.test>";
    expect(coAuthorsOf(message).map((person) => person.name)).toEqual(["B", "A", "C"]);
  });

  it("lists a person once, by email without regard to letter case or the spelling of the name", () => {
    const message = "S\n\nCo-Authored-By: Ada <ADA@x.test>\nCo-authored-by: Ada L. <ada@x.test>";
    expect(coAuthorsOf(message)).toEqual([{ name: "Ada", email: "ADA@x.test" }]);
  });

  it("shows a line without an email by its name, and lists it once by name", () => {
    const message = "S\n\nCo-Authored-By: Pat Example\nCo-Authored-By: pat example";
    expect(coAuthorsOf(message)).toEqual([{ name: "Pat Example", email: "" }]);
  });

  it("finds trailers in the middle of a message", () => {
    const message = "S\n\nFirst part\n\nCo-Authored-By: Ada <ada@x.test>\n\n* squashed commit\n\nCo-Authored-By: Sam <sam@x.test>\nmore text";
    expect(coAuthorsOf(message).map((person) => person.email)).toEqual(["ada@x.test", "sam@x.test"]);
  });

  it("finds nobody without a trailer", () => {
    expect(coAuthorsOf("Subject\n\nThanks to Co-Authored-By: nobody in the middle of a line.")).toEqual([]);
    expect(coAuthorsOf("")).toEqual([]);
  });
});
