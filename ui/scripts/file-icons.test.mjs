// Tests of the rules script: it must fail loudly when an update of the icon set loses something, instead of quietly losing icons.
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildRules } from "./file-icons.mjs";

const table = (name) => ({ [name]: "def" });
const section = () => ({ fileNames: table("a"), fileExtensions: table("b"), languageIds: table("cpp"), folderNames: table("c"), folderNamesExpanded: table("c") });
const source = () => ({
  iconDefinitions: { def: { iconPath: "./../icons/def.svg" }, cpp: { iconPath: "./../icons/cpp.svg" } },
  file: "def",
  folder: "def",
  folderExpanded: "def",
  ...section(),
  light: section(),
});

test("builds the rules with lower-case keys and icon names", () => {
  const rules = buildRules({ ...source(), fileNames: { README: "def" } }, {});
  assert.equal(rules.fileNames.readme, "def");
  assert.equal(rules.file, "def");
});

for (const name of ["fileNames", "fileExtensions", "languageIds", "folderNames", "folderNamesExpanded"]) {
  test(`fails when the section ${name} is missing`, () => {
    const broken = source();
    delete broken[name];
    assert.throws(() => buildRules(broken, {}), new RegExp(`"${name}"`));
  });
  test(`fails when the light section ${name} is missing`, () => {
    const broken = source();
    delete broken.light[name];
    assert.throws(() => buildRules(broken, {}), new RegExp(`"light.${name}"`));
  });
}

test("fails when a rule names an icon that has no SVG file", () => {
  assert.throws(() => buildRules(source(), {}, (name) => name !== "def"), /no SVG file for the icon "def"/);
  assert.doesNotThrow(() => buildRules(source(), {}, () => true));
});

test("fails on a language ID that the rules do not have", () => {
  assert.throws(() => buildRules(source(), { zzz: "nope" }), /nope/);
  assert.doesNotThrow(() => buildRules(source(), { zzz: "cpp" }));
});
