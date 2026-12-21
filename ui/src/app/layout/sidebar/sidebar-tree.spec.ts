import { References } from "../../core/repository-types";
import { buildTree } from "./sidebar-tree";

const hash = (n: number) => n.toString(16).padStart(40, "0");
const branch = (name: string, extra: object = {}) => ({ name, targetHash: hash(1), isHead: false, upstream: null, ahead: 0, behind: 0, upstreamGone: false, ...extra });

const references: References = {
  version: 1,
  head: { hash: hash(1), branch: "main" },
  local: [branch("main", { isHead: true }), branch("feature/b"), branch("feature/a"), branch("feature/deep/c")],
  remotes: [
    { name: "origin", branches: [{ name: "main", fullName: "origin/main", targetHash: hash(1) }, { name: "feature/a", fullName: "origin/feature/a", targetHash: hash(1) }] },
    { name: "empty", branches: [] },
  ],
  tags: [{ name: "v1.0", targetHash: hash(2) }],
  stashes: [
    { name: "stash@{0}", hash: hash(9), baseHash: hash(1), time: "2026-11-02T10:00:00Z", message: "zeta work" },
    { name: "stash@{1}", hash: hash(8), baseHash: hash(1), time: "2026-11-01T10:00:00Z", message: "alpha work" },
  ],
  worktrees: [],
  brokenReferences: [],
};

const none = { collapsedSections: [], collapsedFolders: [] };
const labels = (rows: ReturnType<typeof buildTree>) => rows.map((row) => `${" ".repeat(row.depth)}${row.label}${row.kind === "section" ? ` (${row.count})` : ""}`);

describe("buildTree", () => {
  it("lists the five sections with their counts, groups names with a slash into folders, and keeps git's order for stashes", () => {
    const rows = buildTree(references, "", none);

    expect(labels(rows)).toEqual([
      "Local branches (4)",
      " feature",
      "  deep",
      "   c",
      "  a",
      "  b",
      " main",
      "Remotes (2)",
      " empty",
      " origin",
      "  feature",
      "   a",
      "  main",
      "Worktrees (0)",
      "Stashes (2)",
      " zeta work",
      " alpha work",
      "Tags (1)",
      " v1.0",
    ]);
  });

  it("hides what the user collapsed, and shows the count of a collapsed section", () => {
    const rows = buildTree(references, "", { collapsedSections: ["tags", "stashes"], collapsedFolders: ["local:feature", "remotes:origin"] });

    expect(labels(rows)).toEqual(["Local branches (4)", " feature", " main", "Remotes (2)", " empty", " origin", "Worktrees (0)", "Stashes (2)", "Tags (1)"]);
    expect(rows.find((row) => row.label === "feature")).toMatchObject({ expanded: false, collapseKey: "local:feature" });
  });

  it("filters by name ignoring case, counts the matches, and opens what has matches whatever was collapsed", () => {
    const rows = buildTree(references, "FEATURE/A", { collapsedSections: ["local", "remotes"], collapsedFolders: ["local:feature"] });

    expect(labels(rows)).toEqual(["Local branches (1)", " feature", "  a", "Remotes (1)", " origin", "  feature", "   a", "Worktrees (0)", "Stashes (0)", "Tags (0)"]);
  });

  it("matches a stash by its message", () => {
    expect(labels(buildTree(references, "alpha", none)).filter((label) => label.includes("work"))).toEqual([" alpha work"]);
  });
});
