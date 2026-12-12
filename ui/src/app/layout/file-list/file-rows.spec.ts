import { changedFile } from "../../state/fake-repository-service";
import { FileGroup } from "../../state/with-changes";
import { ListRow, listRows } from "./file-rows";

function group(paths: string[], overrides: Partial<FileGroup> = {}): FileGroup {
  return { id: "files", title: null, target: { kind: "commit", hash: "a".repeat(40) }, files: paths.map((path) => changedFile(path)), added: 0, removed: 0, ...overrides };
}

function describeRows(rows: ListRow[]): string[] {
  return rows.map((row) => (row.type === "group" ? `# ${row.title}` : row.type === "folder" ? `${"  ".repeat(row.depth)}${row.name}/${row.collapsed ? " (collapsed)" : ""}` : `${"  ".repeat(row.depth)}${row.type === "file" ? row.name : ""}`));
}

describe("listRows", () => {
  it("sorts a path list by path and shows the folder part beside the name", () => {
    const rows = listRows([group(["src/b.ts", "README.md", "src/a/c.ts", "Zed.txt"])], "path", []);

    expect(rows.map((row) => (row.type === "file" ? row.file.path : ""))).toEqual(["README.md", "Zed.txt", "src/a/c.ts", "src/b.ts"]);
    expect(rows[2]).toMatchObject({ name: "c.ts", folder: "src/a/" });
  });

  it("builds a tree with folders before files and joins a chain of single folders", () => {
    const rows = listRows([group(["src/app/core/api.ts", "src/app/core/http.ts", "src/main.ts", "docs/a/b/c/readme.md", "top.md"])], "tree", []);

    expect(describeRows(rows)).toEqual([
      "docs/a/b/c/",
      "  readme.md",
      "src/",
      "  app/core/",
      "    api.ts",
      "    http.ts",
      "  main.ts",
      "top.md",
    ]);
    expect(rows.find((row) => row.type === "folder" && row.name === "app/core")).toMatchObject({ key: "files:src/app/core", count: 2 });
  });

  it("does not join a folder that holds files of its own", () => {
    const rows = listRows([group(["a/file.ts", "a/b/deep.ts"])], "tree", []);

    expect(describeRows(rows)).toEqual(["a/", "  b/", "    deep.ts", "  file.ts"]);
  });

  it("hides the files of a collapsed folder, and counts all files below it", () => {
    const rows = listRows([group(["a/b/x.ts", "a/y.ts", "z.ts"])], "tree", ["files:a"]);

    expect(describeRows(rows)).toEqual(["a/ (collapsed)", "z.ts"]);
    expect(rows[0]).toMatchObject({ type: "folder", count: 2 });
  });

  it("adds a header for each titled group and keeps a path that is in two groups apart", () => {
    const rows = listRows(
      [group(["a.ts"], { id: "unstaged", title: "Unstaged", added: 1, removed: 2 }), group(["a.ts"], { id: "staged", title: "Staged" })],
      "path",
      [],
    );

    expect(rows.map((row) => row.key)).toEqual(["group:unstaged", "unstaged:file:a.ts", "group:staged", "staged:file:a.ts"]);
    expect(rows[0]).toMatchObject({ type: "group", count: 1, added: 1, removed: 2 });
  });
});
