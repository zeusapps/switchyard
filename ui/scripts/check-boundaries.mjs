// Only the store's features and the services in core/ talk to the backend. A component or a shared widget that mentions HTTP,
// the API services, the live connection or the highlighting worker fails this check, which runs before the unit tests.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL("..", import.meta.url)), "src", "app");
const forbidden = [/\bfetch\s*\(/, /\bXMLHttpRequest\b/, /\bHttpClient\b/, /\bApiClient\b/, /\bRepositoryService\b/, /\bFileIconService\b/, /\bLiveConnection\b/, /@microsoft\/signalr/, /\bHighlighter\b/, /\bnew\s+(?:Shared)?Worker\b/];

function* sources(folder) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) yield* sources(path);
    else if (entry.name.endsWith(".ts") && !entry.name.endsWith(".spec.ts")) yield path;
  }
}

const problems = [];
for (const file of sources(root)) {
  const name = relative(root, file).split(sep);
  if (name[0] === "core" || name[0] === "state") continue;
  const text = readFileSync(file, "utf8");
  for (const pattern of forbidden) if (pattern.test(text)) problems.push(`${name.join("/")}: ${pattern}`);
}

if (problems.length > 0) {
  console.error("Components must use the store, not the backend services:\n" + problems.map((line) => "  " + line).join("\n"));
  process.exit(1);
}
console.log("Components and shared code do not reach the backend directly.");
