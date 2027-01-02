// Two rules for the source files of the app that are not specs. This check runs before the unit tests.
// - Only the store's features and the services in core/ talk to the backend. A component or a shared widget that mentions HTTP,
//   the API services, the live connection or the highlighting worker fails.
// - No code and no style selects by a test id, in any folder: a test id is for tests, product code finds its parts by `data-part`,
//   and a style rule by a class or by the structure.
// The argument is the folder to check. Without it, the first rule reads the app's code, and the second also the shared styles.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const source = join(fileURLToPath(new URL("..", import.meta.url)), "src");
const root = process.argv[2] ?? join(source, "app");
const styleRoot = process.argv[2] ?? source;
const forbidden = [/\bfetch\s*\(/, /\bXMLHttpRequest\b/, /\bHttpClient\b/, /\bApiClient\b/, /\bRepositoryService\b/, /\bFileIconService\b/, /\bLiveConnection\b/, /@microsoft\/signalr/, /\bHighlighter\b/, /\bnew\s+(?:Shared)?Worker\b/];
// A selector starts with the bracket. A test id written as an attribute, as in an inline template, does not.
const byTestId = /\[\s*data-testid/;

const isCode = (name) => name.endsWith(".ts") && !name.endsWith(".spec.ts");
const isStyle = (name) => name.endsWith(".scss") || name.endsWith(".css");

function* sources(folder, wanted) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) yield* sources(path, wanted);
    else if (wanted(entry.name)) yield path;
  }
}

const backend = [];
const testIds = [];
const styleTestIds = [];
for (const file of sources(root, isCode)) {
  const name = relative(root, file).split(sep);
  const text = readFileSync(file, "utf8");
  if (byTestId.test(text)) testIds.push(name.join("/"));
  if (name[0] === "core" || name[0] === "state") continue;
  for (const pattern of forbidden) if (pattern.test(text)) backend.push(`${name.join("/")}: ${pattern}`);
}
for (const file of sources(styleRoot, isStyle)) {
  if (byTestId.test(readFileSync(file, "utf8"))) styleTestIds.push(relative(styleRoot, file).split(sep).join("/"));
}

const report = (rule, lines) => lines.length > 0 && console.error(`${rule}:\n` + lines.map((line) => "  " + line).join("\n"));
report("Components must use the store, not the backend services", backend);
report("Code must find its parts by data-part, not by a test id", testIds);
report("A style rule must select by a class or by the structure, not by a test id", styleTestIds);
if (backend.length > 0 || testIds.length > 0 || styleTestIds.length > 0) process.exit(1);
console.log("Components and shared code do not reach the backend directly, and no code or style selects by a test id.");
