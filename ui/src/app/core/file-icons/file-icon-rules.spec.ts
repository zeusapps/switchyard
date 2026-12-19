import { IconRules, iconFor } from "./file-icon-rules";

// A slice of the real rules (ui/scripts/file-icons.mjs output for Material Icon Theme 5.41.0) with the same names and shape.
const rules: IconRules = {
  file: "file",
  folder: "folder",
  folderOpen: "folder-open",
  fileNames: { "package.json": "nodejs", "pom.xml": "maven", gemfile: "gemfile", dockerfile: "docker", "readme.md": "readme", ".gitignore": "git", license: "license", ".devcontainer/devcontainer.json": "container", "devcontainer.json": "devcontainer-plain" },
  fileExtensions: {
    cs: "csharp",
    ts: "typescript",
    "spec.ts": "test-ts",
    "component.ts": "angular-component.clone",
    "service.ts": "angular-service.clone",
    json: "json",
    md: "markdown",
    java: "java",
    py: "python",
    go: "go",
    rs: "rust",
    php: "php",
    gradle: "gradle",
    toml: "toml",
    "b.c": "compound",
  },
  languageIds: { cpp: "cpp", jsonc: "json", yaml: "yaml" },
  folderNames: { src: "folder-src", docs: "folder-docs", ".github/workflows": "folder-gh-workflows", workflows: "folder-workflows", jinja: "folder-jinja" },
  folderNamesOpen: { src: "folder-src-open", docs: "folder-docs-open", ".github/workflows": "folder-gh-workflows-open", jinja: "folder-jinja-open" },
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

describe("iconFor", () => {
  it("chooses the icons of the other stacks", () => {
    expect(["Main.java", "app.py", "main.go", "lib.rs", "index.php", "Gemfile", "build.gradle"].map((name) => file(name))).toEqual(["java", "python", "go", "rust", "php", "gemfile", "gradle"]);
  });

  it("prefers an exact file name over the extension", () => {
    expect(file("package.json")).toBe("nodejs");
    expect(file("data.json")).toBe("json");
  });

  it("prefers the longest extension", () => {
    expect(file("user.service.ts")).toBe("angular-service.clone");
    expect(file("user.service.spec.ts")).toBe("test-ts");
    expect(file("user.ts")).toBe("typescript");
    expect(file("a.b.c")).toBe("compound");
    expect(file("x.a.b.c")).toBe("compound");
  });

  it("compares names without regard to case", () => {
    expect([file("NOTES.MD"), file("ReadMe.md"), file("Dockerfile"), file("DOCKERFILE"), file("Program.CS")]).toEqual(["markdown", "readme", "docker", "docker", "csharp"]);
  });

  it("uses the generic icon for an unknown type and a name without an extension", () => {
    expect(file("notes.qqq")).toBe("file");
    expect(file("LICENSE-OTHER")).toBe("file");
    expect(file("Makefile2")).toBe("file");
    expect(file("trailing.")).toBe("file");
    expect(file("LICENSE")).toBe("license");
  });

  it("handles a dot file", () => {
    expect(file(".gitignore")).toBe("git");
    expect(file(".unknownrc")).toBe("file");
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

  it("uses the closed and open forms of a folder, and the plain folder otherwise", () => {
    expect(iconFor("src", "folder", "dark", rules)).toBe("folder-src");
    expect(iconFor("SRC", "folder-open", "dark", rules)).toBe("folder-src-open");
    expect(iconFor("misc-stuff", "folder", "dark", rules)).toBe("folder");
    expect(iconFor("misc-stuff", "folder-open", "dark", rules)).toBe("folder-open");
  });

  it("lets a rule with the parent folder win over a rule for the name alone", () => {
    expect(iconFor(".github/workflows", "folder", "dark", rules)).toBe("folder-gh-workflows");
    expect(iconFor(".github/workflows", "folder-open", "dark", rules)).toBe("folder-gh-workflows-open");
    expect(iconFor("repo/.github/workflows/", "folder", "dark", rules)).toBe("folder-gh-workflows");
    expect(iconFor("other/workflows", "folder", "dark", rules)).toBe("folder-workflows");
    expect(file(".devcontainer/devcontainer.json")).toBe("container");
    expect(file("a/.DevContainer/devcontainer.json")).toBe("container");
    expect(file("x/devcontainer.json")).toBe("devcontainer-plain");
    expect(file("devcontainer.json")).toBe("devcontainer-plain");
  });

  it("uses a path's last segment", () => {
    expect(file("ui/src/app/app.component.ts")).toBe("angular-component.clone");
    expect(iconFor("a/docs", "folder", "dark", rules)).toBe("folder-docs");
  });

  it("uses a light override in light mode only", () => {
    expect(file("a.toml", "light")).toBe("toml_light");
    expect(file("a.toml", "dark")).toBe("toml");
    expect(file("a.json", "light")).toBe("json");
    expect(iconFor("jinja", "folder", "light", rules)).toBe("folder-jinja_light");
    expect(iconFor("jinja", "folder-open", "light", rules)).toBe("folder-jinja-open_light");
    expect(iconFor("jinja", "folder", "dark", rules)).toBe("folder-jinja");
  });

  it("returns no icon before the rules have loaded", () => {
    expect(iconFor("a.ts", "file", "dark", null)).toBeNull();
    expect(iconFor("src", "folder", "light", null)).toBeNull();
  });
});
