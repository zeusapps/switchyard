import { changedFile } from "../../state/fake-repository-service";
import { FileGroup } from "../../state/with-changes";
import { FolderEntry, WorkingLink } from "../../core/repository-types";
import { FolderRead } from "../../state/with-changes";
import { Listing, ListRow, listRows } from "./file-rows";

function group(paths: string[], overrides: Partial<FileGroup> = {}): FileGroup {
  return { id: "files", title: null, target: { kind: "commit", hash: "a".repeat(40) }, files: paths.map((path) => changedFile(path)), added: 0, removed: 0, ...overrides };
}

function describeRows(rows: ListRow[]): string[] {
  return rows.map((row) => {
    const indent = "  ".repeat(row.type === "group" ? 0 : row.depth);
    switch (row.type) {
      case "group": return `# ${row.title}`;
      case "folder": return `${indent}${row.name}/${row.collapsed ? " (collapsed)" : ""}`;
      case "note": return `${indent}~ ${row.message}`;
      case "file": return `${indent}${row.name}${row.unchanged ? " (unchanged)" : ""}`;
    }
  });
}

describe("listRows", () => {
  it("sorts a path list by path and shows the folder part beside the name", () => {
    const rows = listRows([group(["src/b.ts", "README.md", "src/a/c.ts", "Zed.txt"])], "path", []);

    expect(rows.map((row) => (row.type === "file" ? row.path : ""))).toEqual(["README.md", "Zed.txt", "src/a/c.ts", "src/b.ts"]);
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

  describe("All files", () => {
    const entry = (path: string, type: FolderEntry["type"] = "file"): FolderEntry => ({ name: path.slice(path.lastIndexOf("/") + 1), path, type });
    const ready = (...entries: FolderEntry[]): FolderRead => ({ status: "ready", entries, error: null });
    const listing = (folders: Record<string, FolderRead>, opened: string[] = [], listed = "files" as Listing["group"], changed: string[] = []): Listing => ({ group: listed, folders, opened, changed: new Set(changed) });

    it("starts open only where a change is and keeps the changed files with their rows beside the unchanged ones", () => {
      const rows = listRows(
        [group(["src/app/main.ts"])],
        "all",
        [],
        listing({
          "": ready(entry("docs", "folder"), entry("src", "folder"), entry("README.md")),
          src: ready(entry("src/app", "folder"), entry("src/util.ts")),
          "src/app": ready(entry("src/app/main.ts"), entry("src/app/other.ts")),
        }),
      );

      expect(describeRows(rows)).toEqual([
        "docs/ (collapsed)",
        "src/",
        "  app/",
        "    main.ts",
        "    other.ts (unchanged)",
        "  util.ts (unchanged)",
        "README.md (unchanged)",
      ]);
      expect(rows.find((row) => row.type === "file" && row.name === "main.ts")).toMatchObject({ unchanged: false, file: { path: "src/app/main.ts" } });
      expect(rows.find((row) => row.type === "file" && row.name === "other.ts")).toMatchObject({ unchanged: true, file: null, path: "src/app/other.ts" });
      expect(rows.find((row) => row.type === "folder" && row.name === "docs")).toMatchObject({ count: 0 });
      expect(rows.find((row) => row.type === "folder" && row.name === "src")).toMatchObject({ count: 1 });
    });

    it("opens a folder without changes that the user opened and closes a folder with changes that the user closed", () => {
      const read = {
        "": ready(entry("docs", "folder"), entry("src", "folder")),
        docs: ready(entry("docs/a.md"), entry("docs/b.md")),
        src: ready(entry("src/a.ts")),
      };

      const opened = describeRows(listRows([group(["src/a.ts"])], "all", [], listing(read, ["files:docs"])));
      const closed = describeRows(listRows([group(["src/a.ts"])], "all", ["files:src"], listing(read)));

      expect(opened).toEqual(["docs/", "  a.md (unchanged)", "  b.md (unchanged)", "src/", "  a.ts"]);
      expect(closed).toEqual(["docs/ (collapsed)", "src/ (collapsed)"]);
    });

    it("keeps a deleted file in its folder and shows a renamed file once, at its new path", () => {
      const files = [changedFile("src/gone.ts", { status: "deleted" }), changedFile("src/new-name.ts", { status: "renamed", oldPath: "src/old-name.ts" })];
      const rows = listRows(
        [group([], { files })],
        "all",
        [],
        listing({ "": ready(entry("src", "folder")), src: ready(entry("src/new-name.ts"), entry("src/keep.ts")) }),
      );

      expect(describeRows(rows)).toEqual(["src/", "  gone.ts", "  keep.ts (unchanged)", "  new-name.ts"]);
      expect(rows.filter((row) => row.type === "file" && row.name === "new-name.ts")).toHaveLength(1);
    });

    it("shows a note under a folder that is being read or could not be read, and the rest of the list stays", () => {
      const read = {
        "": ready(entry("a", "folder"), entry("b", "folder"), entry("c.txt")),
        a: { status: "loading", entries: [], error: null } as FolderRead,
        b: { status: "failed", entries: [], error: "fatal: bad object" } as FolderRead,
      };

      const rows = listRows([group(["x.ts"])], "all", [], listing(read, ["files:a", "files:b"]));

      expect(describeRows(rows)).toEqual(["a/", "  ~ Reading the folder", "b/", "  ~ fatal: bad object", "c.txt (unchanged)", "x.ts"]);
      expect(rows.find((row) => row.type === "note" && row.state === "failed")).toMatchObject({ message: "fatal: bad object" });
    });

    it("shows a note for the root while it is read, above the changed files", () => {
      const rows = listRows([group(["x.ts"])], "all", [], listing({ "": { status: "loading", entries: [], error: null } }));

      expect(describeRows(rows)).toEqual(["~ Reading the folder", "x.ts"]);
    });

    it("joins a chain of single folders only where the folders were read, and keeps the join for changes", () => {
      const read = {
        "": ready(entry("a", "folder"), entry("z", "folder")),
        a: ready(entry("a/b", "folder")),
        "a/b": ready(entry("a/b/c.ts")),
        z: ready(entry("z/y", "folder")),
      };

      const rows = listRows([group(["a/b/c.ts"])], "all", [], listing(read, ["files:z"]));

      // a/b has a change below it and joins; z has one folder that was not read, so z stays a line of its own.
      expect(describeRows(rows)).toEqual(["a/b/", "  c.ts", "z/", "  y/ (collapsed)"]);
    });

    it("lists the unstaged group without changes and leaves the staged group to its changes", () => {
      const groups: FileGroup[] = [
        group([], { id: "unstaged", title: "Unstaged" }),
        group(["staged.ts"], { id: "staged", title: "Staged" }),
      ];

      const rows = listRows(groups, "all", [], listing({ "": ready(entry("work.ts"), entry("staged.ts")) }, [], "unstaged"));

      expect(describeRows(rows)).toEqual(["# Unstaged", "staged.ts (unchanged)", "work.ts (unchanged)", "# Staged", "staged.ts"]);
      expect(rows.filter((row) => row.type === "file").map((row) => row.key)).toEqual(["unstaged:file:staged.ts", "unstaged:file:work.ts", "staged:file:staged.ts"]);
    });

    it("shows only the changes, all open, when nothing was read yet", () => {
      expect(describeRows(listRows([group(["a/b.ts", "c.ts"])], "all", []))).toEqual(["a/", "  b.ts", "c.ts"]);
    });

    it("lists a conflicted file once, with its change, and not again as an unchanged file of the unstaged group", () => {
      const rows = listRows(
        [group(["clash.txt"], { id: "conflicted", title: "Conflicted" }), group([], { id: "unstaged", title: "Unstaged" })],
        "all",
        [],
        listing({ "": ready(entry("clash.txt"), entry("other.txt")) }, [], "unstaged", ["clash.txt"]),
      );

      expect(describeRows(rows)).toEqual(["# Conflicted", "clash.txt", "# Unstaged", "other.txt (unchanged)"]);
    });

    it("shows a junction once: the folder of changes below it stays and the link entry of the same path is not listed", () => {
      const rows = listRows(
        [group(["junc/secret.txt", "junc/sub/deep.txt"], { id: "unstaged", title: "Unstaged" })],
        "all",
        [],
        listing({ "": ready(entry("junc", "symbolicLink"), entry("a.txt")) }, [], "unstaged"),
      );

      expect(describeRows(rows)).toEqual(["# Unstaged", "junc/", "  sub/", "    deep.txt", "  secret.txt", "a.txt (unchanged)"]);
    });

    it("keeps a link entry that no folder of changes shares its path with", () => {
      const rows = listRows([group(["a.txt"])], "all", [], listing({ "": ready(entry("junc", "symbolicLink"), entry("a.txt")) }));

      expect(describeRows(rows)).toEqual(["a.txt", "junc (unchanged)"]);
    });

    it("hides a folder that was read and holds only conflicted files, but not a folder that was not read", () => {
      const groups = [group(["sub/clash.txt"], { id: "conflicted", title: "Conflicted" }), group([], { id: "unstaged", title: "Unstaged" })];
      const read = { "": ready(entry("sub", "folder"), entry("unread", "folder"), entry("z.txt")), sub: ready(entry("sub/clash.txt")) };

      const rows = listRows(groups, "all", [], listing(read, [], "unstaged", ["sub/clash.txt"]));

      expect(describeRows(rows)).toEqual(["# Conflicted", "sub/", "  clash.txt", "# Unstaged", "unread/ (collapsed)", "z.txt (unchanged)"]);
    });
  });
});

describe("listRows with links", () => {
  const link = (path: string, folder = true): WorkingLink => ({ path, target: `C:/shared/${path}`, missing: false, folder });
  const read = (...entries: [string, FolderEntry["type"]][]): FolderRead => ({
    status: "ready",
    error: null,
    entries: entries.map(([path, type]) => ({ path, name: path.slice(path.lastIndexOf("/") + 1), type })),
  });
  it("lists a committed link once in the commit that changed it, and opens it as a folder where the commit did not", () => {
    const commit = (files: string[]) =>
      listRows([group(files)], "all", [], { group: "files", folders: { "": read(["docs", "symbolicLink"]) }, opened: [], changed: new Set(files), links: [link("docs")] });

    expect(describeRows(commit(["docs"]))).toEqual(["docs"]);
    expect(describeRows(commit([]))).toEqual(["docs/ (collapsed)"]);
  });

  const rowsOf = (files: string[], folders: Listing["folders"], links: WorkingLink[], opened: string[] = []) =>
    listRows([group(files, { id: "unstaged" })], "all", [], { group: "unstaged", folders, opened, changed: new Set(files), links });

  it("shows a link that no read lists, and has nothing to open, as one inert row, also below a folder that only it is in", () => {
    const rows = rowsOf([], { "": read(["a.txt", "file"]) }, [{ ...link("openspec", false), missing: true }, { ...link("tools/extra"), missing: true }], ["unstaged:tools"]);

    expect(rows.flatMap((row) => (row.type === "file" && row.link ? [[row.path, row.inert]] : []))).toEqual([["tools/extra", true], ["openspec", true]]);
  });

  it("puts the link in place of the folder or the entry that the read lists, and a link to a folder starts collapsed", () => {
    const rows = rowsOf([], { "": read(["docs", "folder"], ["notes.md", "symbolicLink"]) }, [link("docs"), link("notes.md", false)]);

    expect(describeRows(rows)).toEqual(["docs/ (collapsed)", "notes.md (unchanged)"]);
    expect(rows.flatMap((row) => (row.type === "file" ? [[row.path, !!row.through]] : []))).toEqual([["notes.md", false]]);
  });

  it("starts a link with very many folders with changes closed until it is opened", () => {
    const many = (folders: number) => Array.from({ length: folders }, (_, at) => `docs/d${at}/f.txt`);
    const first = (files: string[], opened?: string[]) => describeRows(rowsOf(files, {}, [link("docs")], opened))[0];

    // The link itself is one of the folders with changes.
    expect(first(many(9))).toBe("docs/");
    expect(first(many(10))).toBe("docs/ (collapsed)");
    expect(first(many(10), ["unstaged:docs"])).toBe("docs/");
  });

  it("opens a link to a folder like a folder, with files that are read through it, and keeps it when a folder behind it is empty", () => {
    const folders = { "": read(), docs: read(["docs/empty", "folder"], ["docs/up", "symbolicLink"], ["docs/plan.md", "file"]), "docs/empty": read() };

    const rows = rowsOf([], folders, [link("docs")], ["unstaged:docs", "unstaged:docs/empty"]);

    expect(describeRows(rows)).toEqual(["docs/", "  empty/", "  plan.md (unchanged)", "  up (unchanged)"]);
    expect(rows.flatMap((row) => (row.type === "file" ? [row.through?.path] : []))).toEqual(["docs", "docs"]);
  });

  it("does not show a changed file twice behind a link that git does not ignore", () => {
    const folders = { "": read(), docs: read(["docs/plan.md", "file"], ["docs/kept.md", "file"]) };

    const rows = rowsOf(["docs/plan.md"], folders, [link("docs")], ["unstaged:docs"]);

    expect(describeRows(rows)).toEqual(["docs/", "  kept.md (unchanged)", "  plan.md"]);
  });

  it("drops a folder behind a link that its folder does not list any more", () => {
    const folders = { "": read(), docs: read(["docs/kept.md", "file"]), "docs/gone": read(["docs/gone/old.md", "file"]) };

    const rows = rowsOf([], folders, [link("docs")], ["unstaged:docs", "unstaged:docs/gone"]);

    expect(describeRows(rows)).toEqual(["docs/", "  kept.md (unchanged)"]);
  });

  it("keeps the changes behind a link in it, starts it expanded then, and does not join it with the folder above", () => {
    const rows = rowsOf(["a/docs/plan.md"], { "": read(["a", "folder"]), a: read(["a/docs", "folder"]) }, [link("a/docs")]);

    expect(rows.flatMap((row) => (row.type === "folder" ? [[row.name, !!row.link]] : []))).toEqual([["a/docs", true]]);
    expect(rows.some((row) => row.type === "file" && row.path === "a/docs/plan.md")).toBe(true);
  });
});
