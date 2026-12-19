import { test, expect } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { IconRules, iconFor } from "../src/app/core/file-icons/file-icon-rules";

// The spec's examples against the rules that the build wrote (`npm run build`), the file that the app loads. This starts no browser.
const folder = resolve(__dirname, "../dist/ui/browser/file-icons");
const rules = JSON.parse(readFileSync(resolve(folder, "rules.json"), "utf8")) as IconRules;
const file = (path: string, mode: "light" | "dark" = "dark") => iconFor(path, "file", mode, rules);

test("the rules name only icons that the build copied", () => {
  const names = new Set<string>([rules.file, rules.folder, rules.folderOpen]);
  for (const tables of [rules, rules.light]) {
    for (const table of [tables.fileNames, tables.fileExtensions, tables.languageIds, tables.folderNames, tables.folderNamesOpen]) for (const name of Object.values(table)) names.add(name);
  }
  expect([...names].filter((name) => !existsSync(resolve(folder, `${name}.svg`)))).toEqual([]);
});

test("languages of other stacks", () => {
  expect(["Main.java", "app.py", "main.go", "lib.rs", "index.php", "Gemfile", "build.gradle"].map((name) => file(name))).toEqual(["java", "python", "go", "rust", "php", "gemfile", "gradle"]);
});

test("an exact file name wins over the extension, and the longest extension wins", () => {
  expect([file("package.json"), file("data.json")]).toEqual(["nodejs", "json"]);
  expect([file("user.service.ts"), file("user.service.spec.ts"), file("user.ts")]).toEqual(["angular-service.clone", "test-ts", "typescript"]);
  expect([file("src/Program.cs"), file("ui/src/app/app.component.ts"), file("pom.xml")]).toEqual(["csharp", "angular-component.clone", "maven"]);
});

test("case does not matter", () => {
  expect([file("NOTES.MD"), file("ReadMe.md"), file("Dockerfile"), file("DOCKERFILE")]).toEqual(["markdown", "readme", "docker", "docker"]);
});

test("a rule with a parent folder", () => {
  expect(iconFor(".github/workflows", "folder", "dark", rules)).toBe("folder-gh-workflows");
  expect(iconFor(".github/workflows", "folder-open", "dark", rules)).toBe("folder-gh-workflows-open");
  expect(file(".devcontainer/devcontainer.json")).toBe("container.clone");
  expect(file("x/devcontainer.json")).not.toBe("container.clone");
});

test("folders", () => {
  expect(iconFor("src", "folder", "dark", rules)).toBe("folder-src");
  expect(iconFor("docs", "folder-open", "dark", rules)).toBe("folder-docs-open");
  expect([iconFor("misc-stuff", "folder", "dark", rules), iconFor("misc-stuff", "folder-open", "dark", rules)]).toEqual(["folder", "folder-open"]);
});

test("an unknown type", () => {
  expect([file("notes.qqq"), file("LICENSE-OTHER")]).toEqual(["file", "file"]);
});

test("a light variant", () => {
  expect([file("a.toml", "dark"), file("a.toml", "light")]).toEqual(["toml", "toml_light"]);
});
