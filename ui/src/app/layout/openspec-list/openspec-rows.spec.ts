import { changedFile } from "../../state/fake-repository-service";
import { openSpecChange, openSpecEntry, openSpecFolderOf } from "./openspec-fixtures";
import { OpenSpecRow, openSpecMarks, openSpecRows, rowIcon } from "./openspec-rows";

const folder = openSpecFolderOf({
  changes: [openSpecChange("newest"), openSpecChange("dep-123", { stage: "Gate A", waiting: "the approval of the plan" }), openSpecChange("older")],
  worktreeChange: "dep-123",
  specs: 2,
  archived: 5,
});
const keys = (rows: OpenSpecRow[]) => rows.map((row) => row.key);
const ready = (...entries: ReturnType<typeof openSpecEntry>[]) => ({ status: "ready" as const, entries, error: null });

describe("openSpecRows", () => {
  it("shows the change of the worktree first and open, the other changes folded under their count, then the specs and the archive", () => {
    const rows = openSpecRows(folder, { "changes/dep-123": ready(openSpecEntry("changes/dep-123/proposal.md"), openSpecEntry("changes/dep-123/specs", "folder")) }, {});

    expect(keys(rows)).toEqual([
      "change:changes/dep-123",
      "status:changes/dep-123",
      "file:changes/dep-123/proposal.md",
      "folder:changes/dep-123/specs",
      "others",
      "section:specs",
      "section:changes/archive",
    ]);
    expect(rows[1]).toMatchObject({ text: "Gate A · Waiting for you: the approval of the plan" });
    expect(rows[4]).toMatchObject({ count: 2, open: false });
    expect(rows[6]).toMatchObject({ count: 5, open: false });
  });

  it("lists the open changes folded and in the order they came, without a change of the worktree and without a status line where there is no ledger", () => {
    const rows = openSpecRows({ ...folder, worktreeChange: null, changes: [openSpecChange("newest"), openSpecChange("older")] }, {}, {});

    expect(keys(rows)).toEqual(["change:changes/newest", "change:changes/older", "section:specs", "section:changes/archive"]);
    expect(rows.slice(0, 2).every((row) => row.type === "change" && !row.open)).toBe(true);
  });

  it("follows what the user folded, and shows a read that is under way or failed in place of the entries", () => {
    const rows = openSpecRows(folder, { specs: { status: "failed", entries: [], error: "gone" } }, { "changes/dep-123": false, others: true, "changes/older": true, specs: true });

    expect(keys(rows)).toEqual([
      "change:changes/dep-123",
      "status:changes/dep-123",
      "others",
      "change:changes/newest",
      "change:changes/older",
      "note:changes/older",
      "section:specs",
      "note:specs",
      "section:changes/archive",
    ]);
    expect(rows[5]).toMatchObject({ state: "loading", depth: 2 });
    expect(rows[7]).toMatchObject({ state: "failed", message: "gone" });
  });

  it("says that there is no open change and still shows the specs and the archive", () => {
    const rows = openSpecRows(openSpecFolderOf({ specs: 1 }), {}, {});

    expect(keys(rows)).toEqual(["note:no-change", "section:specs", "section:changes/archive"]);
  });
});

describe("rowIcon", () => {
  // Says what the icon rules were asked, so that a test sees which icon came from them.
  const asked = (path: string, kind: string) => `${kind} ${path}`;
  const icons = (rows: OpenSpecRow[]) => Object.fromEntries(rows.map((row) => [row.key, rowIcon(row, asked)]));
  const files = (...paths: string[]) => ready(...paths.map((path) => openSpecEntry(path)));

  it("gives the specs, the archive and the other changes the icons of folders of those names, folded and open", () => {
    const closed = icons(openSpecRows(folder, {}, {}));
    expect([closed["section:specs"], closed["section:changes/archive"], closed["others"]]).toEqual(["folder specs", "folder archive", "folder changes"]);
    const open = icons(openSpecRows(folder, {}, { specs: true, "changes/archive": true, others: true }));
    expect([open["section:specs"], open["section:changes/archive"], open["others"]]).toEqual(["folder-open specs", "folder-open archive", "folder-open changes"]);
  });

  it("gives every change the plain folder, whatever its name: the worktree's, another open one and an archived one", () => {
    const rows = openSpecRows(
      { ...folder, changes: [openSpecChange("docs"), openSpecChange("dep-123")] },
      { "changes/archive": ready(openSpecEntry("changes/archive/src", "folder")) },
      { "changes/dep-123": false, others: true, "changes/archive": true },
    );
    expect([icons(rows)["change:changes/dep-123"], icons(rows)["change:changes/docs"], icons(rows)["folder:changes/archive/src"]]).toEqual(["folder ", "folder ", "folder "]);
  });

  it("gives the proposal, the design and the tasks of a change their icons, open or archived", () => {
    const names = ["proposal.md", "design.md", "tasks.md", "brief.md"];
    for (const change of ["changes/dep-123", "changes/archive/done"]) {
      const rows = openSpecRows(folder, { [change]: files(...names.map((name) => `${change}/${name}`)), "changes/archive": ready(openSpecEntry("changes/archive/done", "folder")) }, { [change]: true, "changes/archive": true });
      expect(names.map((name) => icons(rows)[`file:${change}/${name}`])).toEqual(["document", "architecture", "todo", `file ${change}/brief.md`]);
    }
  });

  it("leaves every other file and folder the icon of the set", () => {
    const paths = ["changes/dep-123/specs/search/tasks.md", "changes/archive/design.md", "specs/search/proposal.md"];
    for (const path of paths) expect(rowIcon({ type: "file", key: path, depth: 1, name: "", path, target: null, link: false }, asked)).toBe(`file ${path}`);
    const inside = openSpecRows(folder, { "changes/dep-123": ready(openSpecEntry("changes/dep-123/specs", "folder")) }, {});
    expect(icons(inside)["folder:changes/dep-123/specs"]).toBe("folder changes/dep-123/specs");
  });

  it("has no icon while the icon rules are not loaded", () => {
    const rows = openSpecRows(folder, { "changes/dep-123": files("changes/dep-123/tasks.md") }, {});
    expect(rows.map((row) => rowIcon(row, () => null)).filter((icon) => icon !== null)).toEqual([]);
  });
});

describe("openSpecMarks", () => {
  it("takes the working folder's change over the staged one, except for a file that is new to the commit", () => {
    const marks = openSpecMarks({
      staged: [changedFile("openspec/new.md", { status: "added" }), changedFile("openspec/only-staged.md", { status: "modified" })],
      unstaged: [changedFile("openspec/new.md", { status: "modified" }), changedFile("openspec/tasks.md", { status: "modified" })],
    });

    expect([...marks]).toEqual([
      ["openspec/new.md", "added"],
      ["openspec/only-staged.md", "modified"],
      ["openspec/tasks.md", "modified"],
    ]);
  });
});
