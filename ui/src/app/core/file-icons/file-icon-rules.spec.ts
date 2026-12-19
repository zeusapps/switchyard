import { IconRules, iconFor } from "./file-icon-rules";

// A small hand-made fixture with the shape of the real rules (ui/scripts/file-icons.mjs output), holding only the entries that the edge cases below use.
const rules: IconRules = {
  file: "file",
  folder: "folder",
  folderOpen: "folder-open",
  fileNames: { ".gitignore": "git", ".devcontainer/devcontainer.json": "container", "devcontainer.json": "devcontainer-plain" },
  fileExtensions: {
    ts: "typescript",
    "spec.ts": "test-ts",
    json: "json",
    toml: "toml",
    "b.c": "compound",
  },
  languageIds: { cpp: "cpp", jsonc: "json" },
  folderNames: { ".github/workflows": "folder-gh-workflows", workflows: "folder-workflows", jinja: "folder-jinja" },
  folderNamesOpen: { src: "folder-src-open", ".github/workflows": "folder-gh-workflows-open", workflows: "folder-workflows-open", jinja: "folder-jinja-open" },
  languages: { mpp: "cpp", jslintrc: "jsonc", nope: "missing-language" },
  light: {
    fileNames: {},
    fileExtensions: { toml: "toml_light" },
    languageIds: {},
    folderNames: { jinja: "folder-jinja_light" },
    folderNamesOpen: { jinja: "folder-jinja-open_light" },
  },
};

const file = (name: string, mode: "light" | "dark" = "dark") => iconFor(name, "file", mode, rules);

// The policy examples of the spec run against the built rules in ui/e2e/file-icon-rules.spec.ts. These are the edge cases, on made-up names.
describe("iconFor edge cases", () => {
  it("prefers the longest compound extension, whatever the case", () => {
    expect(file("a.b.c")).toBe("compound");
    expect(file("x.A.B.C")).toBe("compound");
    expect(file("user.service.spec.ts")).toBe("test-ts");
  });

  it("uses the generic icon for an unknown extension, a trailing dot and an unknown dot file", () => {
    expect(file("Makefile2")).toBe("file");
    expect(file("trailing.")).toBe("file");
    expect(file(".unknownrc")).toBe("file");
    expect(file(".gitignore")).toBe("git");
  });

  it("falls back to the language of an extension that the icon set does not know", () => {
    expect(file("main.mpp")).toBe("cpp");
    expect(file("tool.jslintrc")).toBe("json");
    expect(file("x.nope")).toBe("file");
    expect(file("mpp")).toBe("file");
  });

  it("is not confused by names of object members", () => {
    expect([file("constructor"), file("a.constructor"), file("__proto__")]).toEqual(["file", "file", "file"]);
    expect(iconFor("constructor", "folder", "dark", rules)).toBe("folder");
  });

  it("uses the open form of a folder, and the plain open folder otherwise", () => {
    expect(iconFor("SRC", "folder-open", "dark", rules)).toBe("folder-src-open");
    expect(iconFor("misc-stuff", "folder-open", "dark", rules)).toBe("folder-open");
  });

  it("lets a rule with the parent folder win only with exactly that parent, anywhere in the path", () => {
    expect(iconFor("repo/.github/workflows", "folder-open", "dark", rules)).toBe("folder-gh-workflows-open");
    expect(iconFor("other/workflows", "folder", "dark", rules)).toBe("folder-workflows");
    expect(file("a/.DevContainer/devcontainer.json")).toBe("container");
    expect(file("x/devcontainer.json")).toBe("devcontainer-plain");
  });

  it("uses a light override in light mode only, for files and folders", () => {
    expect(file("a.toml", "light")).toBe("toml_light");
    expect(file("a.json", "light")).toBe("json");
    expect(iconFor("jinja", "folder-open", "light", rules)).toBe("folder-jinja-open_light");
    expect(iconFor("jinja", "folder", "dark", rules)).toBe("folder-jinja");
  });

  it("returns no icon before the rules have loaded", () => {
    expect(iconFor("a.ts", "file", "dark", null)).toBeNull();
    expect(iconFor("src", "folder", "light", null)).toBeNull();
  });
});
