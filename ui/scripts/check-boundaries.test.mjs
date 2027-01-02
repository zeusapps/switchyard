// Tests of the check that runs before the unit tests: what it says about a test id in product code.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("check-boundaries.mjs", import.meta.url));
const check = (...folder) => spawnSync(process.execPath, [script, ...folder], { encoding: "utf8", windowsHide: true });

/** Runs the check on a folder that holds these files. */
function checkFiles(context, files) {
  const root = mkdtempSync(join(tmpdir(), "boundaries-"));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return check(root);
}

test("fails on a selector by test id, also in core and state, and names the file", (context) => {
  const result = checkFiles(context, {
    "layout/a.ts": `element.closest('[data-testid="commit-box"]');`,
    "core/b.ts": "document.querySelector(`[data-testid^=row]`);",
    "state/c.ts": `document.querySelector("[data-testid]");`,
  });
  assert.equal(result.status, 1);
  for (const name of ["layout/a.ts", "core/b.ts", "state/c.ts"]) assert.match(result.stderr, new RegExp(name));
});

test("fails on a style file that selects by test id, and names it", (context) => {
  const result = checkFiles(context, {
    "layout/a.scss": `.row [data-testid="entry-type"] { display: none; }`,
    "core/b.css": `[data-testid] { color: red; }`,
  });
  assert.equal(result.status, 1);
  for (const name of ["layout/a.scss", "core/b.css"]) assert.match(result.stderr, new RegExp(name));
});

test("passes a test id that a template or a host writes as an attribute", (context) => {
  const result = checkFiles(context, {
    "layout/a.ts": `@Component({ template: '<div data-testid="a" [attr.data-testid]="id"></div>', host: { "data-testid": "b" } })`,
    "layout/a.spec.ts": `document.querySelector('[data-testid="a"]');`,
  });
  assert.equal(result.status, 0, result.stderr);
});

test("passes the app's code", () => {
  const result = check();
  assert.equal(result.status, 0, result.stderr);
});
