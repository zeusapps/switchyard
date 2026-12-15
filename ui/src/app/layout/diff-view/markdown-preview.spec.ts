import { makeMarkdownPreview, MAX_MARKDOWN_BYTES, MAX_MARKDOWN_LINES, type MarkdownBlock } from "./markdown-preview";
import { describe, expect, it } from "vitest";

function render(oldText: string | null, newText: string | null, kinds: string, lines: string[]) {
  return makeMarkdownPreview(oldText, newText, [...kinds], lines);
}
function descendants(blocks: readonly MarkdownBlock[]): MarkdownBlock[] { return blocks.flatMap((block) => [block, ...descendants(block.children)]); }
function descendantsInline(nodes: readonly import("./markdown-preview").MarkdownInline[]): import("./markdown-preview").MarkdownInline[] { return nodes.flatMap((node) => [node, ...descendantsInline(node.children ?? [])]); }

describe("makeMarkdownPreview", () => {
  it("keeps full document structure and unchanged neighbors around a changed paragraph", () => {
    const result = render("# Guide\n\nBefore.\n\nShip Monday morning.\n\nAfter.\n", "# Guide\n\nBefore.\n\nShip Friday morning.\n\nAfter.\n", "    -+  ", ["# Guide", "", "Before.", "", "Ship Monday morning.", "Ship Friday morning.", "", "After."]);

    expect(result.reason).toBeNull();
    expect(result.root.map((block) => block.kind)).toEqual(["heading", "paragraph", "paragraph", "paragraph"]);
    expect(result.root[0].change).toBeNull();
    expect(result.root[2].side).toBe("both");
    expect(result.root[2]).toMatchObject({ oldStart: 4, oldEnd: 5, newStart: 4, newEnd: 5 });
    expect(result.root[2].inlines.map((part) => part.text).join("")).toContain("Friday");
    expect(result.changes).toHaveLength(1);
  });

  it("interleaves multiple word replacements and keeps shared words once", () => {
    const oldText = "Ship on Monday morning and Tuesday evening.\n";
    const newText = "Ship on Friday morning and Wednesday evening.\n";
    const result = render(oldText, newText, "-+", [oldText.trimEnd(), newText.trimEnd()]);
    const paragraph = result.root[0];
    const interleaved = paragraph.inlines.map((part) => part.change === "removed" ? `[${part.text}]` : part.change === "added" ? `[${part.text}]` : part.text).join("");

    expect(interleaved).toBe("Ship on [Monday][Friday] morning and [Tuesday][Wednesday] evening.");
    expect(result.changes).toHaveLength(1);
  });

  it("keeps Unicode punctuation edits inside their styled spans and marks adjacent replacements for visual spacing", () => {
    const oldText = "Ship *café Monday,* in `mode`.\n";
    const newText = "Ship *café Friday!* in `mode`.\n";
    const result = render(oldText, newText, "-+", [oldText.trimEnd(), newText.trimEnd()]);
    const paragraph = result.root[0];
    const emphasisNodes = paragraph.inlines.filter((node) => node.kind === "em");
    const removed = emphasisNodes.flatMap((node) => node.children ?? []).filter((node) => node.change === "removed");
    const added = emphasisNodes.flatMap((node) => node.children ?? []).filter((node) => node.change === "added");

    expect(removed?.map((node) => node.text).join("")).toBe("Monday,");
    expect(added?.map((node) => node.text).join("")).toBe("Friday!");
    expect(descendantsInline(paragraph.inlines).some((node) => node.separatorBefore)).toBe(true);
    expect(paragraph.inlines.find((node) => node.kind === "code")).toMatchObject({ text: "mode", change: null });
  });

  it("anchors repeated unchanged passages around an edit by occurrence order", () => {
    const oldText = "# A\n\nsame words\n\nsame words\n";
    const newText = "# A\n\nsame words\n\nsame changed\n";
    const result = render(oldText, newText, "    -+", ["# A", "", "same words", "", "same words", "same changed"]);

    expect(result.root).toHaveLength(3);
    expect(result.root[1]).toMatchObject({ change: null, side: "both", start: 2 });
    expect(result.root[2]).toMatchObject({ change: "changed", side: "both", oldStart: 4, newStart: 4 });
  });

  it("keeps duplicate headings anchored and changes only the second heading", () => {
    const oldText = "# Guide\n\n## Repeat heading\n\nFirst section.\n\n## Repeat heading\n\nLast section.\n";
    const newText = "# Guide\n\n## Repeat heading\n\nFirst section.\n\n## Updated heading\n\nLast section.\n";
    const result = render(oldText, newText, "      -+  ", ["# Guide", "", "## Repeat heading", "", "First section.", "", "## Repeat heading", "## Updated heading", "", "Last section."]);
    const headings = result.root.filter((block) => block.kind === "heading");

    expect(result.reason).toBeNull();
    expect(headings).toHaveLength(3);
    expect(headings[1]).toMatchObject({ change: null, side: "both", start: 2 });
    expect(headings[2]).toMatchObject({ change: "changed", side: "both", oldStart: 6, newStart: 6 });
  });

  it("shows deleted quotations in their original position and structure", () => {
    const oldText = "Before.\n\n> Deleted quotation.\n\nAfter.\n";
    const newText = "Before.\n\nAfter.\n";
    const result = render(oldText, newText, "  -- ", ["Before.", "", "> Deleted quotation.", "", "After."]);
    const quote = result.root.find((block) => block.kind === "quote");

    expect(quote).toMatchObject({ side: "old", change: "removed", oldStart: 2, oldEnd: 3, newStart: null });
    expect(quote?.children.flatMap((block) => block.inlines).map((part) => part.text).join("")).toBe("Deleted quotation.");
    expect(result.root.map((block) => block.kind)).toEqual(["paragraph", "quote", "paragraph"]);
  });

  it("pairs two rewritten paragraphs that each sit alone in their own gap", () => {
    const oldText = "same alpha\n\nsame beta\n";
    const newText = "same gamma\n\nsame delta\n";
    const result = render(oldText, newText, "-+ -+", ["same alpha", "same gamma", "", "same beta", "same delta"]);

    expect(result.reason).toBeNull();
    expect(result.root.map((block) => [block.side, block.change])).toEqual([["both", "changed"], ["both", "changed"]]);
    expect(result.changes).toHaveLength(2);
  });

  it("keeps an ambiguous changed group before its surviving anchor", () => {
    const oldText = "same alpha\n\nsame beta\n\nAnchor.\n";
    const newText = "same gamma\n\nsame delta\n\nAnchor.\n";
    const result = render(oldText, newText, "----++++ ", ["same alpha", "", "same beta", "", "same gamma", "", "same delta", "", "Anchor."]);

    expect(result.reason).toBeNull();
    expect(result.root.map((block) => [block.side, block.inlines.map((part) => part.text).join("")])).toEqual([
      ["old", "same alpha"], ["old", "same beta"], ["new", "same gamma"], ["new", "same delta"], ["both", "Anchor."],
    ]);
  });

  it("shows a changed fenced block before a following deletion and keeps old code before new", () => {
    const oldText = "```html\n<b>literal</b>\n<script>alert(1)</script>\n```\n\nLast paragraph to remove.\n";
    const newText = "```html\n<b>literal</b>\n<img src=x onerror=alert(1)>\n```\n\n";
    const result = render(oldText, newText, "  -+  -", ["```html", "<b>literal</b>", "<script>alert(1)</script>", "<img src=x onerror=alert(1)>", "```", "", "Last paragraph to remove."]);
    const code = result.root.find((block) => block.kind === "code");
    const paragraph = result.root.find((block) => block.kind === "paragraph");

    expect(result.reason).toBeNull();
    expect(result.root.map((block) => block.kind)).toEqual(["code", "paragraph"]);
    expect(code).toMatchObject({ side: "both", change: "changed" });
    expect(code?.inlines.map((part) => [part.text, part.change])).toEqual([
      ["<b>literal</b>\n<script>alert(1)</script>", "removed"],
      ["<b>literal</b>\n<img src=x onerror=alert(1)>", "added"],
    ]);
    expect(paragraph).toMatchObject({ side: "old", change: "removed" });
  });

  it("keeps a deletion at a code block's exclusive end after the changed block", () => {
    const oldText = "```html\n<b>literal</b>\n<script>alert(1)</script>\n```\nLast paragraph to remove.\n";
    const newText = "```html\n<b>literal</b>\n<img src=x onerror=alert(1)>\n```\n";
    const result = render(oldText, newText, "  -+ -", ["```html", "<b>literal</b>", "<script>alert(1)</script>", "<img src=x onerror=alert(1)>", "```", "Last paragraph to remove."]);

    expect(result.reason).toBeNull();
    expect(result.root.map((block) => [block.kind, block.side])).toEqual([["code", "both"], ["paragraph", "old"]]);
  });

  it("keeps a top addition before a final removal using Git's actual line kinds", () => {
    const result = render("A\n\nB\n\nC\n", "X\n\nA\n\nB\n", "++   --", ["X", "", "A", "", "B", "", "C"]);

    expect(result.reason).toBeNull();
    expect(result.root.map((block) => [block.inlines.map((part) => part.text).join(""), block.change])).toEqual([
      ["X", "added"], ["A", null], ["B", null], ["C", "removed"],
    ]);
    expect(result.changes.map((change) => change.kind)).toEqual(["added", "removed"]);
  });

  it("pairs a paragraph touched by two disjoint Git diff spans once", () => {
    const result = render("Ship Monday\nkeep same\nLeave Friday\n", "Ship Tuesday\nkeep same\nLeave Saturday\n", "-+ -+", ["Ship Monday", "Ship Tuesday", "keep same", "Leave Friday", "Leave Saturday"]);
    const changed = result.root.filter((block) => block.kind === "paragraph" && block.side === "both");

    expect(result.reason).toBeNull();
    expect(changed).toHaveLength(1);
    expect(changed[0].inlines.map((part) => part.text).join("")).toContain("keep same");
    expect(result.root.filter((block) => block.inlines.some((part) => part.text.includes("keep same")))).toHaveLength(1);
    expect(result.changes).toHaveLength(1);
  });

  it("does not infer a parent task state from a nested child checkbox", () => {
    const result = render("- Parent\n  - [ ] Child\n", "- Parent\n  - [x] Child\n", " -+", ["- Parent", "  - [ ] Child", "  - [x] Child"]);
    const items = descendants(result.root).filter((block) => block.kind === "list-item");
    const child = items.find((block) => block.side === "both" && block.checked === true);
    const parent = items.find((block) => block.inlines.some((part) => part.text.includes("Parent")));

    expect(result.reason).toBeNull();
    expect(parent?.checked).toBeUndefined();
    expect(parent?.taskStateChanged).toBeFalsy();
    expect(child).toMatchObject({ checked: true, previousChecked: false, taskStateChanged: true });
    expect(items.filter((block) => block.taskStateChanged)).toHaveLength(1);
    expect(result.changes).toHaveLength(1);
  });

  it("labels an unmatched new paragraph Added with Git's actual line kinds", () => {
    const result = render("A\n", "A\n\nAdded paragraph\n", " ++", ["A", "", "Added paragraph"]);

    expect(result.reason).toBeNull();
    expect(result.root.map((block) => [block.inlines.map((part) => part.text).join(""), block.change])).toEqual([
      ["A", null], ["Added paragraph", "added"],
    ]);
    expect(result.changes.map((change) => change.kind)).toEqual(["added"]);
  });

  it("preserves list, task, table, quote and literal code structure", () => {
    const source = "> quoted\n\n- [x] task\n  - nested\n\n| A | B |\n| - | - |\n| 1 | 2 |\n\n```md\n<script>\n```\n";
    const sourceLines = source.split("\n").slice(0, -1);
    const result = render(null, source, "+".repeat(sourceLines.length), sourceLines);
    const blocks = descendants(result.root);

    expect(blocks.some((block) => block.kind === "quote")).toBe(true);
    expect(blocks.some((block) => block.kind === "list-item" && block.checked === true)).toBe(true);
    expect(blocks.some((block) => block.kind === "table-row")).toBe(true);
    expect(blocks.find((block) => block.kind === "code")?.text).toBe("<script>");
  });

  it("keeps changed table cells and deleted rows under their original columns", () => {
    const oldText = "| Item | Count |\n| --- | --- |\n| apples | 2 |\n| pears | 3 |\n| plums | 4 |\n";
    const newText = "| Item | Count |\n| --- | --- |\n| apples | 5 |\n| plums | 4 |\n";
    const result = render(oldText, newText, "  -+- ", ["| Item | Count |", "| --- | --- |", "| apples | 2 |", "| apples | 5 |", "| pears | 3 |", "| plums | 4 |"]);
    const rows = descendants(result.root).filter((block) => block.kind === "table-row");
    const rowText = (row: MarkdownBlock) => row.children.map((cell) => cell.inlines.map((part) => part.text).join(""));
    const changed = rows.find((row) => row.side === "both" && rowText(row).includes("apples"));
    const removed = rows.find((row) => row.change === "removed" && rowText(row).includes("pears"));
    expect(changed).toBeDefined();
    expect(result.reason).toBeNull();
    expect(changed?.children.map((cell) => cell.inlines.map((part) => part.text).join(""))).toEqual(["apples", "25"]);
    expect(changed?.children[1].inlines.map((part) => [part.text, part.change])).toEqual([["2", "removed"], ["5", "added"]]);
    expect(removed?.children.map((cell) => cell.inlines.map((part) => part.text).join(""))).toEqual(["pears", "3"]);
    expect(removed?.change).toBe("removed");
    expect(result.changes).toHaveLength(2);
    expect(new Set(descendants(result.root).map((block) => block.id)).size).toBe(descendants(result.root).length);
    expect(result.changes.filter((change) => change.kind === "changed")).toHaveLength(1);
    const changedRow = rows.find((row) => row.side === "both" && rowText(row).includes("apples"));
    expect(changedRow?.changeId).toBe(result.changes.find((change) => change.kind === "changed")?.id);
    expect(changedRow?.children.every((cell) => cell.changeId === null)).toBe(true);
  });

  it("keeps old and new fenced code literal and exposes task state transitions", () => {
    const oldText = "- [ ] task\n\n```md\n<script>old</script>\n```\n";
    const newText = "- [x] task\n\n```md\n<script>new</script>\n```\n";
    const result = render(oldText, newText, "-+  -+ ", ["- [ ] task", "- [x] task", "", "```md", "<script>old</script>", "<script>new</script>", "```"]);
    const blocks = descendants(result.root);
    const listItem = blocks.find((block) => block.kind === "list-item" && block.side === "both");
    const code = blocks.find((block) => block.kind === "code" && block.side === "both");

    expect(listItem).toMatchObject({ checked: true, previousChecked: false, taskStateChanged: true });
    expect(result.changes.filter((change) => change.id === listItem?.id)).toHaveLength(1);
    expect(code?.inlines.map((part) => [part.text, part.change])).toEqual([["<script>old</script>", "removed"], ["<script>new</script>", "added"]]);
  });

  it("pairs the changed nested task once while keeping the removed sibling separate", () => {
    const oldText = "- [ ] Parent\n  - [ ] Child\n  - [ ] Removed child\n";
    const newText = "- [ ] Parent\n  - [x] Child\n";
    const result = render(oldText, newText, " -+-", ["- [ ] Parent", "  - [ ] Child", "  - [x] Child", "  - [ ] Removed child"]);
    const items = descendants(result.root).filter((block) => block.kind === "list-item");
    const child = items.find((block) => block.side === "both" && block.checked === true);
    const removed = items.find((block) => block.side === "old" && block.change === "removed");

    expect(result.reason).toBeNull();
    expect(child).toMatchObject({ checked: true, previousChecked: false, taskStateChanged: true });
    expect(removed && descendants(removed.children).flatMap((block) => block.inlines).map((node) => node.text).join("")).toContain("Removed child");
    expect(items.filter((block) => block.taskStateChanged)).toHaveLength(1);
    expect(result.changes).toHaveLength(2);
    const parent = items.find((block) => descendants(block.children).some((childBlock) => childBlock.inlines.some((node) => node.text === "Parent")));
    expect(parent?.change).toBeNull();
  });

  it("shows invisible source changes with an old or new excerpt and one change stop", () => {
    const result = render("paragraph\n\nnext\n", "paragraph\nnext\n", " - ", ["paragraph", "", "next"]);
    const residual = result.root.find((block) => block.kind === "other");

    expect(residual).toMatchObject({ kind: "other", change: "removed", oldStart: 1, newStart: null, sourceExcerpt: "old: (blank source line)" });
    expect(result.changes).toHaveLength(1);
    expect(result.changes[0]).toMatchObject({ oldStart: 1, oldEnd: 2, newStart: null, newEnd: null });
  });

  it("reports a final-newline-only difference as a concise source excerpt", () => {
    const result = render("same text\n", "same text", "-+", ["same text", "same text"]);
    const changed = result.root[0];

    expect(changed.sourceExcerpt).toContain("old ending: final newline");
    expect(changed.sourceExcerpt).toContain("new ending: no final newline");
    expect(result.changes).toHaveLength(1);
  });

  it("shows changed link destinations as inert old and new text", () => {
    const oldText = "[same label](https://old.example)\n";
    const newText = "[same label](javascript:alert(1))\n";
    const result = render(oldText, newText, "-+", [oldText.trimEnd(), newText.trimEnd()]);
    const link = result.root[0].inlines.find((node) => node.kind === "link");

    expect(link?.change).toBe("changed");
    expect(link?.text).toBe("same label");
    expect(link?.destinationExcerpt).toContain("old destination: https://old.example");
    expect(link?.destinationExcerpt).toContain("new destination: javascript:alert(1)");
    expect(JSON.stringify(result)).not.toContain('"href"');
  });

  it("preserves rendered text and adds actual old/new excerpts for formatting-only changes", () => {
    const oldText = "We need **bold** words.\n";
    const newText = "We need *bold* words.\n";
    const result = render(oldText, newText, "-+", [oldText.trimEnd(), newText.trimEnd()]);
    const inlines = result.root[0].inlines;
    const visible = inlines.filter((part) => part.kind !== "source-excerpt").map((part) => part.text).join("");
    const excerpt = inlines.find((part) => part.kind === "source-excerpt");

    expect(visible).toBe("We need bold words.");
    expect(excerpt?.text).toContain('old source: "**bold**"');
    expect(excerpt?.text).toContain('new source: "*bold*"');
    expect(result.changes).toHaveLength(1);
  });

  it("shows invisible trailing-whitespace changes as exact escaped source excerpts", () => {
    const oldText = "A line  \ncontinues.\n";
    const newText = "A line\ncontinues.\n";
    const result = render(oldText, newText, "-+ ", ["A line  ", "A line", "continues."]);
    const excerpt = result.root[0].inlines.find((part) => part.kind === "source-excerpt");
    const visible = result.root[0].inlines.filter((part) => part.kind !== "source-excerpt").map((part) => part.text).join("");

    expect(visible).toBe("A line\ncontinues.");
    expect(excerpt?.text).toContain('old source: "A line  \\ncontinues."');
    expect(excerpt?.text).toContain('new source: "A line\\ncontinues."');
  });

  it("parses malformed Markdown safely and retains indented code literally on both sides", () => {
    const malformed = "# Broken [heading\n\n[link](\n";
    const malformedLines = malformed.split("\n").slice(0, -1);
    const malformedResult = render(null, malformed, "+".repeat(malformedLines.length), malformedLines);
    const oldCode = "    const value = 1;\n";
    const newCode = "    const value = 2;\n";
    const codeResult = render(oldCode, newCode, "-+", [oldCode.trimEnd(), newCode.trimEnd()]);
    const code = codeResult.root.find((block) => block.kind === "code");

    expect(malformedResult.reason).toBeNull();
    expect(malformedResult.root.flatMap((block) => block.inlines).map((part) => part.text).join("")).toContain("Broken [heading");
    expect(code?.inlines.map((part) => [part.text, part.change])).toEqual([["const value = 1;", "removed"], ["const value = 2;", "added"]]);
  });

  it("places deleted blocks in source order and labels them Removed", () => {
    const result = render("First.\n\nDeleted heading\n===============\n\nLast.\n", "First.\n\nLast.\n", "  --- ", ["First.", "", "Deleted heading", "===============", "", "Last."]);
    const deleted = descendants(result.root).find((block) => block.side === "old");

    expect(deleted).toBeDefined();
    expect(deleted?.change).toBe("removed");
    expect(deleted).toMatchObject({ oldStart: 2, oldEnd: 4, newStart: null, newEnd: null });
    expect(result.root.map((block) => block.inlines.map((part) => part.text).join(""))).toEqual(["First.", "Deleted heading", "Last."]);
  });

  it("makes links inert and represents images by their descriptions", () => {
    const result = render(null, "[safe](javascript:alert(1)) and ![diagram](file:///secret)\n", "+", ["[safe](javascript:alert(1)) and ![diagram](file:///secret)"]);
    const nodes = descendants(result.root).flatMap((block) => block.inlines);
    const link = nodes.find((node) => node.kind === "link");

    expect(link?.text).toBe("safe");
    expect(link?.destinationExcerpt).toContain("javascript:");
    expect(nodes.some((node) => node.kind === "image-placeholder" && node.text === "diagram")).toBe(true);
    expect(JSON.stringify(result)).not.toContain("href");
  });

  it("represents changed and deleted images as inert placeholders on both sides", () => {
    const oldText = "Before ![old map](file:///old.png) after\n\n![deleted chart](https://old.invalid/chart.png)\n";
    const newText = "Before ![new map](https://remote.invalid/new.png) after\n";
    const result = render(oldText, newText, "-+--", ["Before ![old map](file:///old.png) after", "Before ![new map](https://remote.invalid/new.png) after", "", "![deleted chart](https://old.invalid/chart.png)"]);
    const images = descendants(result.root).flatMap((block) => block.inlines).filter((node) => node.kind === "image-placeholder");

    expect(images.map((node) => [node.text, node.change])).toEqual([["old map", "removed"], ["new map", "added"], ["deleted chart", "removed"]]);
    expect(JSON.stringify(result)).not.toMatch(/https?:|file:/);
  });

  it("labels every passage in whole-file additions and deletions", () => {
    const addedText = "# New file\n\nFirst passage.\n\nFinal passage.\n";
    const addedLines = addedText.split("\n").slice(0, -1);
    const added = render(null, addedText, "+".repeat(addedLines.length), addedLines);
    const removedLines = addedLines;
    const removed = render(addedText, null, "-".repeat(removedLines.length), removedLines);

    expect(added.reason).toBeNull();
    expect(added.root.every((block) => block.change === "added")).toBe(true);
    expect(added.root.at(-1)?.inlines.map((part) => part.text).join("")).toContain("Final passage.");
    expect(removed.root.every((block) => block.change === "removed")).toBe(true);
    expect(removed.root.at(-1)?.inlines.map((part) => part.text).join("")).toContain("Final passage.");
  });

  it("retains unchanged long paragraph ends when the bounded middle alignment falls back", () => {
    const prefix = `${"unchanged ".repeat(900)}before `;
    const suffix = `after${" ending".repeat(900)}`;
    const oldMiddle = `${"old ".repeat(900).trimEnd()} `;
    const newMiddle = `${"new ".repeat(900).trimEnd()} `;
    const oldText = `${prefix}${oldMiddle}${suffix}`;
    const newText = `${prefix}${newMiddle}${suffix}`;
    const result = render(oldText, newText, "-+", [oldText, newText]);
    const marked = result.root[0].inlines;

    expect(marked[0].text).toBe(prefix);
    expect(marked[1]).toMatchObject({ text: oldMiddle.trimEnd(), change: "removed" });
    expect(marked[2]).toMatchObject({ text: newMiddle.trimEnd(), change: "added" });
    expect(marked.at(-1)?.text).toBe(` ${suffix}`);
  });

  it("returns an explained fallback at byte, line, and node limits", () => {
    expect(makeMarkdownPreview(null, "x".repeat(MAX_MARKDOWN_BYTES + 1), ["+"], ["x"]).reason).toContain("1 MiB");
    expect(makeMarkdownPreview(null, Array(MAX_MARKDOWN_LINES + 1).fill("x").join("\n"), ["+"], ["x"]).reason).toContain("10,000 line");
    const maxLineSource = `\`\`\`\n${Array(MAX_MARKDOWN_LINES - 2).fill("x").join("\n")}\n\`\`\``;
    const maxLineList = maxLineSource.split("\n");
    expect(makeMarkdownPreview(null, maxLineSource, Array(maxLineList.length).fill("+"), maxLineList).reason).toBeNull();
    const many = Array(4000).fill("**p**").join("\n\n");
    const manyLines = many.split("\n");
    const tooManyNodes = makeMarkdownPreview(null, many, Array(manyLines.length).fill("+"), manyLines);
    expect(tooManyNodes.reason).toContain("10,000 node");
  });

  it("rejects a line-kind stream that cannot map back to source", () => {
    expect(render("old", "new", "+", ["old", "new"]).reason).toContain("could not match");
  });
  it("pairs a table or list with its edited version when a row or item is appended or removed at the end", () => {
    const table = "| A | B |\n| - | - |\n| one | two |\n| three | four |\n";
    const grown = table + "| five | six |\n";
    const rows = table.trimEnd().split("\n");
    const appendedTable = render(table, grown, "    +", [...rows, "| five | six |"]);
    expect(appendedTable.root.map((block) => `${block.kind}:${block.change}`)).toEqual(["table:null"]);
    expect(descendants(appendedTable.root).filter((block) => block.kind === "table-row" && block.change).map((block) => block.change)).toEqual(["added"]);
    const items = render("- one\n- two\n", "- one\n- two\n- three\n", "  +", ["- one", "- two", "- three"]);
    expect(items.root.map((block) => block.kind)).toEqual(["list"]);
    expect(descendants(items.root).filter((block) => block.kind === "list-item" && block.change).map((block) => block.change)).toEqual(["added"]);
    const shrunk = render("- one\n- two\n- three\n", "- one\n- two\n", "  -", ["- one", "- two", "- three"]);
    expect(shrunk.root.map((block) => block.kind)).toEqual(["list"]);
    expect(descendants(shrunk.root).filter((block) => block.kind === "list-item" && block.change).map((block) => `${block.change}:${block.inlines.map((part) => part.text).join("")}${block.children.map((child) => child.inlines.map((part) => part.text).join("")).join("")}`)).toEqual(["removed:three"]);
    const middle = render("- one\n- two\n- three\n", "- one\n- three\n", " - ", ["- one", "- two", "- three"]);
    expect(middle.root.map((block) => block.kind)).toEqual(["list"]);
  });

  describe("pairing by surviving context", () => {
    /** A line diff like Git's: removals before additions inside a changed run. */
    function diffOf(oldText: string, newText: string) {
      const before = oldText.split("\n").slice(0, -1), after = newText.split("\n").slice(0, -1);
      const table = Array.from({ length: before.length + 1 }, () => new Array<number>(after.length + 1).fill(0));
      for (let i = before.length - 1; i >= 0; i--) for (let j = after.length - 1; j >= 0; j--) table[i][j] = before[i] === after[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
      const kinds: string[] = [], lines: string[] = [], removed: string[] = [], added: string[] = [];
      const flush = () => { for (const line of removed) { kinds.push("-"); lines.push(line); } for (const line of added) { kinds.push("+"); lines.push(line); } removed.length = 0; added.length = 0; };
      let i = 0, j = 0;
      while (i < before.length || j < after.length) {
        if (i < before.length && j < after.length && before[i] === after[j]) { flush(); kinds.push(" "); lines.push(before[i]); i++; j++; }
        else if (j >= after.length || (i < before.length && table[i + 1][j] >= table[i][j + 1])) removed.push(before[i++]);
        else added.push(after[j++]);
      }
      flush();
      return makeMarkdownPreview(oldText, newText, kinds, lines);
    }
    const flat = (block: MarkdownBlock) => block.inlines.map((part) => part.text).join("");
    const texts = (blocks: readonly MarkdownBlock[]) => descendants(blocks).map(flat).filter(Boolean);

    it("pairs a hard-wrapped paragraph that gains, loses or starts with another line, showing its unchanged lines once", () => {
      for (const [before, after] of [["first line\nsecond line\n", "first line\nsecond line\nthird line\n"], ["first line\nsecond line\n", "zeroth line\nfirst line\nsecond line\n"], ["first line\nsecond line\nthird line\n", "first line\nsecond line\n"]]) {
        const result = diffOf(before, after);
        expect(result.root).toHaveLength(1);
        expect(result.root[0]).toMatchObject({ kind: "paragraph", side: "both" });
        expect(result.changes).toHaveLength(1);
        const text = flat(result.root[0]);
        expect(text.match(/first line/g)).toHaveLength(1);
        expect(text.match(/second line/g)).toHaveLength(1);
      }
    });

    it("pairs a quote that gains a lazy line and one that loses its first paragraph", () => {
      const grown = diffOf("> quoted one\n> quoted two\n", "> quoted one\n> quoted two\nlazy three\n");
      expect(grown.root.map((block) => block.kind)).toEqual(["quote"]);
      expect(grown.changes).toHaveLength(1);
      expect(texts(grown.root).join("|").match(/quoted one/g)).toHaveLength(1);
      const shrunk = diffOf("> gone paragraph\n>\n> kept paragraph\n", "> kept paragraph\n");
      expect(shrunk.root.map((block) => block.kind)).toEqual(["quote"]);
      expect(texts(shrunk.root).filter((text) => text.includes("kept paragraph"))).toHaveLength(1);
      expect(descendants(shrunk.root).filter((block) => block.change === "removed").map(flat)).toEqual(["gone paragraph"]);
    });

    it("pairs a list or table that loses its first item or whose only body row is rewritten", () => {
      const list = diffOf("- first\n- second\n- third\n", "- second\n- third\n");
      expect(list.root.map((block) => block.kind)).toEqual(["list"]);
      expect(texts(list.root).filter((text) => text === "second")).toHaveLength(1);
      expect(descendants(list.root).filter((block) => block.kind === "list-item" && block.change).map((block) => block.change)).toEqual(["removed"]);
      const table = diffOf("| A | B |\n| - | - |\n| one | two |\n", "| A | B |\n| - | - |\n| three | four |\n");
      expect(table.root.map((block) => block.kind)).toEqual(["table"]);
      expect(descendants(table.root).filter((block) => block.kind === "table-cell" && flat(block) === "A")).toHaveLength(1);
      expect(table.changes).toHaveLength(1);
    });

    it("keeps a list plain when the paragraph or heading after it is removed, with the removal after the list", () => {
      for (const gone of ["Gone paragraph.", "## Gone heading"]) {
        const result = diffOf(`# Plan\n\n- one\n- two\n\n${gone}\n\nKept text.\n`, "# Plan\n\n- one\n- two\n\nKept text.\n");
        const kinds = result.root.map((block) => `${block.kind}:${block.change}`);
        expect(kinds).toEqual(["heading:null", "list:null", `${gone.startsWith("##") ? "heading" : "paragraph"}:removed`, "paragraph:null"]);
        expect(result.changes).toHaveLength(1);
      }
    });

    it("shows a relabelled item with its unchanged nested children once, under one marker", () => {
      const result = diffOf("- Foo\n  - child a\n  - child b\n- tail\n", "- Bar\n  - child a\n  - child b\n- tail\n");
      const items = descendants(result.root).filter((block) => block.kind === "list-item");
      expect(items).toHaveLength(4);
      expect(texts(result.root).filter((text) => text === "child a")).toHaveLength(1);
      const parent = items[0];
      expect(parent.children[0].inlines.map((part) => [part.text, part.change])).toEqual([["Foo", "removed"], ["Bar", "added"]]);
      expect(result.changes).toHaveLength(1);
    });

    it("keeps a nested task state change visible when its parent item is relabelled", () => {
      const result = diffOf("- [ ] Alpha\n  - [ ] child a\n  - child b\n", "- [ ] Omega\n  - [x] child a\n  - child b\n");
      const nested = descendants(result.root).find((block) => block.kind === "list-item" && block.taskStateChanged);
      expect(nested).toMatchObject({ checked: true, previousChecked: false });
      expect(texts(result.root).filter((text) => text === "child b")).toHaveLength(1);
      expect(result.changes).toHaveLength(2);
    });

    it("pairs a heavily rewritten paragraph with under 30% shared words as one stop", () => {
      const result = diffOf("Ship the release candidate to every staging cluster tonight.\n", "Rotate vendor credentials quarterly, then archive stale tokens safely.\n");
      expect(result.root).toHaveLength(1);
      expect(result.root[0].inlines.map((part) => part.change)).toEqual(["removed", "added"]);
      expect(result.changes).toHaveLength(1);
    });

    it("pairs corresponding items next to an unrelated addition and shows the task state change on its own item", () => {
      const result = diffOf("- Alpha stays\n- Beta changes today\n- [ ] Task one\n", "- Alpha stays\n- Beta changed today\n- Gamma is added\n- [x] Task one\n");
      const items = descendants(result.root).filter((block) => block.kind === "list-item");
      expect(items.map((item) => item.change)).toEqual([null, null, "added", "changed"]);
      expect(items[1].children[0].change).toBe("changed");
      expect(items[1].children[0].inlines.some((part) => part.change === "removed" && part.text === "changes")).toBe(true);
      expect(items[3].children[0].inlines.every((part) => part.change === null)).toBe(true);
      expect(items[3]).toMatchObject({ taskStateChanged: true, checked: true, previousChecked: false });
      expect(result.changes).toHaveLength(3);
    });

    it("keeps a changed link destination visible when other words in the paragraph change too", () => {
      const result = diffOf("See [the guide](old.md) for Monday details.\n", "See [the guide](new.md) for Friday details.\n");
      const link = result.root[0].inlines.find((part) => part.kind === "link");
      expect(link?.destinationExcerpt).toContain("old.md");
      expect(link?.destinationExcerpt).toContain("new.md");
      expect(result.root[0].inlines.some((part) => part.change === "added" && part.text === "Friday")).toBe(true);
    });
  });

  describe("placement and pairing of unchanged and removed passages", () => {
    // Line kinds come from `git diff --no-index -U1000000` on the same two documents.
    const mark = (node: import("./markdown-preview").MarkdownInline): string => {
      const text = node.children ? node.children.map(mark).join("") : node.text;
      return node.change === "removed" ? `[-${text}]` : node.change === "added" ? `[+${text}]` : text;
    };
    const outline = (blocks: readonly MarkdownBlock[]): string[] => blocks.flatMap((block) => {
      const own = block.inlines.map(mark).join("");
      return [...(own ? [`${block.change ?? "same"}:${own}`] : []), ...outline(block.children)];
    });

    it("shows a child added under a task as the only change and leaves every task state alone", () => {
      const oldText = "- [x] A\n- [ ] B\n- [x] C\n- [ ] D\n";
      const newText = "- [x] A\n  - evidence\n- [ ] B\n- [x] C\n- [ ] D\n";
      const result = render(oldText, newText, " +   ", ["- [x] A", "  - evidence", "- [ ] B", "- [x] C", "- [ ] D"]);

      expect(result.changes).toHaveLength(1);
      expect(descendants(result.root).some((block) => block.taskStateChanged)).toBe(false);
      expect(outline(result.root)).toEqual(["same:A", "added:[+evidence]", "same:B", "same:C", "same:D"]);
    });

    it("shows a removed nested item once at its level and keeps its unchanged parent and siblings unmarked", () => {
      const cases: [string, string, string, string[], string[]][] = [
        ["- parent aaa\n  - kid one\n  - kid two\n- tail bbb\n", "- parent aaa\n  - kid one\n- tail bbb\n", "  - ", ["- parent aaa", "  - kid one", "  - kid two", "- tail bbb"], ["same:parent aaa", "same:kid one", "removed:[-kid two]", "same:tail bbb"]],
        ["- parent aaa\n  - kid one\n  - kid two\n- tail bbb\n", "- parent aaa\n  - kid two\n- tail bbb\n", " -  ", ["- parent aaa", "  - kid one", "  - kid two", "- tail bbb"], ["same:parent aaa", "removed:[-kid one]", "same:kid two", "same:tail bbb"]],
        ["- parent aaa\n  - kid one\n  - kid two\n  - kid three\n- tail bbb\n", "- parent aaa\n  - kid one\n  - kid three\n- tail bbb\n", "  -  ", ["- parent aaa", "  - kid one", "  - kid two", "  - kid three", "- tail bbb"], ["same:parent aaa", "same:kid one", "removed:[-kid two]", "same:kid three", "same:tail bbb"]],
        ["- parent aaa\n  - kid one\n  - kid two\n", "- parent aaa\n  - kid one\n", "  -", ["- parent aaa", "  - kid one", "  - kid two"], ["same:parent aaa", "same:kid one", "removed:[-kid two]"]],
        ["- parent aaa\n  - [ ] kid one\n  - [x] kid two\n- tail bbb\n", "- parent aaa\n  - [ ] kid one\n- tail bbb\n", "  - ", ["- parent aaa", "  - [ ] kid one", "  - [x] kid two", "- tail bbb"], ["same:parent aaa", "same:kid one", "removed:[-kid two]", "same:tail bbb"]],
      ];
      for (const [oldText, newText, kinds, lines, expected] of cases) {
        const result = render(oldText, newText, kinds, lines);
        expect(outline(result.root)).toEqual(expected);
        expect(result.changes).toHaveLength(1);
        expect(descendants(result.root).some((block) => block.taskStateChanged)).toBe(false);
      }
    });

    it("keeps a removed item or row in its place beside edited and added siblings", () => {
      const before = render("- keep\n- Delete me entirely\n- Beta changes today\n- tail\n", "- keep\n- Beta changed today\n- Gamma new\n- tail\n", " --++ ",
        ["- keep", "- Delete me entirely", "- Beta changes today", "- Beta changed today", "- Gamma new", "- tail"]);
      expect(outline(before.root)).toEqual(["same:keep", "removed:[-Delete me entirely]", "changed:Beta [-changes][+changed] today", "added:[+Gamma new]", "same:tail"]);

      const after = render("- keep\n- Beta changes today\n- Delete me entirely\n- tail\n", "- keep\n- Gamma new\n- Beta changed today\n- tail\n", " --++ ",
        ["- keep", "- Beta changes today", "- Delete me entirely", "- Gamma new", "- Beta changed today", "- tail"]);
      expect(outline(after.root)).toEqual(["same:keep", "added:[+Gamma new]", "changed:Beta [-changes][+changed] today", "removed:[-Delete me entirely]", "same:tail"]);

      const rows = render("| H | V |\n|---|---|\n| keep | 1 |\n| Delete me entirely | 2 |\n| Beta changes today | 3 |\n| tail | 4 |\n", "| H | V |\n|---|---|\n| keep | 1 |\n| Beta changed today | 3 |\n| Gamma new | 5 |\n| tail | 4 |\n", "   --++ ",
        ["| H | V |", "|---|---|", "| keep | 1 |", "| Delete me entirely | 2 |", "| Beta changes today | 3 |", "| Beta changed today | 3 |", "| Gamma new | 5 |", "| tail | 4 |"]);
      expect(rows.root[0].children.slice(1).map((row) => [row.change, row.children.map((cell) => cell.inlines.map(mark).join("")).join(" | ")])).toEqual([
        [null, "keep | 1"], ["removed", "[-Delete me entirely] | [-2]"], [null, "Beta [-changes][+changed] today | 3"], ["added", "[+Gamma new] | [+5]"], [null, "tail | 4"],
      ]);
    });

    it("pairs each lone rewrite under its own heading even when two rewrites share the same words", () => {
      const same = render("# A\n\nDue Monday.\n\n# B\n\nDue Monday.\n", "# A\n\nDue Friday.\n\n# B\n\nDue Friday.\n", "  -+   -+",
        ["# A", "", "Due Monday.", "Due Friday.", "", "# B", "", "Due Monday.", "Due Friday."]);
      expect(same.changes).toHaveLength(2);
      expect(outline(same.root).filter((line) => line.startsWith("changed"))).toEqual(["changed:Due [-Monday][+Friday].", "changed:Due [-Monday][+Friday]."]);

      const rewrites = render("# A\n\nThe system SHALL provide the user with a list of the items in the queue of the day and the owner.\n\n# B\n\nThe auditor reads every record when the tide turns because nothing else matters here.\n",
        "# A\n\nA reviewer MAY open the report of any file in a folder, so notes stay with the log of it.\n\n# B\n\nOur pilots fly gliders over meadows while the cattle graze beside quiet streams today.\n", "  -+   -+",
        ["# A", "", "The system SHALL provide the user with a list of the items in the queue of the day and the owner.", "A reviewer MAY open the report of any file in a folder, so notes stay with the log of it.", "", "# B", "", "The auditor reads every record when the tide turns because nothing else matters here.", "Our pilots fly gliders over meadows while the cattle graze beside quiet streams today."]);
      expect(rewrites.changes).toHaveLength(2);
      expect(rewrites.root.filter((block) => block.kind === "paragraph").map((block) => block.inlines.map((part) => part.change))).toEqual([["removed", "added"], ["removed", "added"]]);
    });

    it("shows old and new destinations of a link in a table cell, alone or beside another changed cell", () => {
      const both = render("| A | B |\n|---|---|\n| [x](old.md) | 1 |\n", "| A | B |\n|---|---|\n| [x](new.md) | 2 |\n", "  -+", ["| A | B |", "|---|---|", "| [x](old.md) | 1 |", "| [x](new.md) | 2 |"]);
      const alone = render("| A | B |\n|---|---|\n| [x](old.md) | 1 |\n", "| A | B |\n|---|---|\n| [x](new.md) | 1 |\n", "  -+", ["| A | B |", "|---|---|", "| [x](old.md) | 1 |", "| [x](new.md) | 1 |"]);
      const bold = render("| A | B |\n|---|---|\n| **[x](old.md)** | 1 |\n", "| A | B |\n|---|---|\n| **[x](new.md)** | 1 |\n", "  -+", ["| A | B |", "|---|---|", "| **[x](old.md)** | 1 |", "| **[x](new.md)** | 1 |"]);
      for (const [result, secondChange] of [[both, "changed"], [alone, null], [bold, null]] as const) {
        const [link, second] = result.root[0].children[1].children;
        expect(link.change).toBe("changed");
        expect(descendantsInline(link.inlines).find((node) => node.kind === "link")?.destinationExcerpt).toBe("old destination: old.md; new destination: new.md");
        expect(second.change).toBe(secondChange);
        expect(result.root[0].children[0].children.every((cell) => cell.change === null)).toBe(true);
      }
    });

    it("keeps inline edits for a paragraph that only gains or only loses text", () => {
      const short = "Short intro text.", added = "Second line added now to it.";
      const gain = render(`${short}\n`, `${short}\n${added}\n`, " +", [short, added]);
      expect(gain.root.map((block) => block.inlines.map(mark).join(""))).toEqual([`${short}[+\n][+${added}]`]);
      const loss = render(`${short}\n${added}\n`, `${short}\n`, " -", [short, added]);
      expect(loss.root.map((block) => block.inlines.map(mark).join(""))).toEqual([`${short}[-\n][-${added}]`]);

      const gainedTwice = render("The quick brown fox jumps over the lazy dog today.\n", "The very quick brown fox happily jumps over the lazy sleepy dog today again.\n", "-+", ["The quick brown fox jumps over the lazy dog today.", "The very quick brown fox happily jumps over the lazy sleepy dog today again."]);
      expect(gainedTwice.root[0].inlines.map(mark).join("")).toBe("The [+very ]quick brown fox [+happily ]jumps over the lazy [+sleepy ]dog today[+ again].");

      const oldWord = "Short intro text with notes.", newWord = "Short intro word with notes.", longer = "A much longer addition follows with many more words in it.";
      const edited = render(`${oldWord}\n`, `${newWord}\n${longer}\n`, "-++", [oldWord, newWord, longer]);
      expect(edited.root.map((block) => block.inlines.map(mark).join(""))).toEqual([`Short intro [-text][+word] with notes[+.][+\n][+${longer.slice(0, -1)}].`]);
    });
  });

  describe("blank separators, removals beside merged blocks and rewrites of paragraphs of different length", () => {
    const mark = (node: import("./markdown-preview").MarkdownInline): string => {
      const text = node.children ? node.children.map(mark).join("") : node.text;
      return node.change === "removed" ? `[-${text}]` : node.change === "added" ? `[+${text}]` : text;
    };
    const outline = (blocks: readonly MarkdownBlock[]): string[] => blocks.flatMap((block) => {
      const own = block.inlines.map(mark).join("");
      return [...(own ? [`${block.change ?? "same"}:${own}`] : []), ...outline(block.children)];
    });
    // Line kinds come from `git diff --no-index -U1000000` on the same two documents.

    it("leaves an untouched item unmarked when only the blank line after it changes with a neighboring block", () => {
      const cases: [string, string, string, string[], string[], number][] = [
        ["- one\n- two\n", "- one\n- two\n\nNext.\n", "  ++", ["- one", "- two", "", "Next."], ["same:one", "same:two", "added:[+Next.]"], 1],
        ["- one\n- two\n\nNext.\n", "- one\n- two\n", "  --", ["- one", "- two", "", "Next."], ["same:one", "same:two", "removed:[-Next.]"], 1],
        ["- one\n\nMiddle.\n\n- two\n", "- one\n- two\n", " --- ", ["- one", "", "Middle.", "", "- two"], ["same:one", "same:two", "removed:[-Middle.]"], 1],
        ["## 1. A\n\n- [ ] 1.1 one\n- [ ] 1.2 two\n", "## 1. A\n\n- [ ] 1.1 one\n- [ ] 1.2 two\n\n## 2. B\n\n- [ ] 2.1 three\n", "    ++++", ["## 1. A", "", "- [ ] 1.1 one", "- [ ] 1.2 two", "", "## 2. B", "", "- [ ] 2.1 three"],
          ["same:1. A", "same:1.1 one", "same:1.2 two", "added:[+2. B]", "added:[+2.1 three]"], 2],
        ["## 1. A\n\n- [ ] 1.1 one\n- [ ] 1.2 two\n\n## 2. B\n\n- [ ] 2.1 three\n", "## 1. A\n\n- [ ] 1.1 one\n- [ ] 1.2 two\n", "    ----", ["## 1. A", "", "- [ ] 1.1 one", "- [ ] 1.2 two", "", "## 2. B", "", "- [ ] 2.1 three"],
          ["same:1. A", "same:1.1 one", "same:1.2 two", "removed:[-2. B]", "removed:[-2.1 three]"], 2],
        ["- a one\n- b two\n- c three\n", "- a one\n\n## Heading\n\n- b two\n- c three\n", " +++  ", ["- a one", "", "## Heading", "", "- b two", "- c three"], ["same:a one", "added:[+Heading]", "same:b two", "same:c three"], 1],
        ["- one item\n\n- two item\n\n- three item\n", "- one item\n\n- two item\n\n- three item\n\n- four item\n", "     ++", ["- one item", "", "- two item", "", "- three item", "", "- four item"], ["same:one item", "same:two item", "same:three item", "added:[+four item]"], 1],
      ];
      for (const [oldText, newText, kinds, lines, expected, stops] of cases) {
        const result = render(oldText, newText, kinds, lines);
        expect(outline(result.root)).toEqual(expected);
        expect(result.changes).toHaveLength(stops);
      }
    });

    it("still shows a change that consists only of a blank line between two items", () => {
      const result = render("- a one\n- b two\n", "- a one\n\n- b two\n", " + ", ["- a one", "", "- b two"]);
      expect(result.changes).toHaveLength(1);
      expect(outline(result.root)).toEqual(["same:a one", "same:b two"]);
    });

    it("keeps a removal next to a block with no unique partner, old before new, or directly after a merged list", () => {
      const merged = render("## One\n\n- alpha\n\n## Two\n\n- bravo\n", "- alpha\n\n- bravo\n", "--  -- ", ["## One", "", "- alpha", "", "## Two", "", "- bravo"]);
      expect(outline(merged.root)).toEqual(["removed:[-One]", "same:alpha", "same:bravo", "removed:[-Two]"]);

      const split = render("alpha one\nkeep two\nkeep three\n", "alpha ONE\nkeep two\n\nkeep three\n", "-+ + ", ["alpha one", "alpha ONE", "keep two", "", "keep three"]);
      expect(outline(split.root)[0]).toBe("removed:[-alpha one][-\n][-keep two][-\n][-keep three]");
      expect(outline(split.root).slice(1).join("")).toContain("alpha ONE");
    });

    it("puts a removal after the merged block that holds the surviving content on both sides of it", () => {
      const nested = render("- one\n- two\n  - child\n", "- one\n  - child\n", " - ", ["- one", "- two", "  - child"]);
      expect(outline(nested.root)).toEqual(["same:one", "same:child", "removed:[-two]", "same:child"]);

      const merged = render("- a\n\n## Gone\n\n- b1\n- b2\n", "- a\n- b2\n", " ---- ", ["- a", "", "## Gone", "", "- b1", "- b2"]);
      expect(outline(merged.root)).toEqual(["same:a", "same:b2", "removed:[-Gone]", "removed:[-b1]", "same:b2"]);
    });

    it("shows the whole old and new paragraph when a short and a long paragraph share only a few words, in both directions", () => {
      const shortText = "Users can export the report from the main menu at any time.";
      const longText = "The export command was removed in this release because it wrote files outside the repository. Open the report in the viewer instead, choose Print from the main window, and keep the PDF next to the change so that reviewers can find it at any later time.";
      for (const [oldText, newText] of [[shortText, longText], [longText, shortText]]) {
        const result = render(`${oldText}\n`, `${newText}\n`, "-+", [oldText, newText]);
        expect(result.root[0].inlines.map((part) => [part.change, part.text])).toEqual([["removed", oldText], ["added", newText]]);
        expect(result.changes).toHaveLength(1);
      }
    });

    it("never alternates fragments across 100 unrelated short and long paragraphs that share common words", () => {
      let seed = 5;
      const random = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
      const common = ["the", "of", "to", "a", "in", "and", "report", "from", "main", "at", "any", "time", "is", "for", "with"];
      const sentence = (count: number) => `${Array.from({ length: count }, () => random() < 0.3 ? common[Math.floor(random() * common.length)] : `term${Math.floor(random() * 300)}`).join(" ")}.`;
      for (let pair = 0; pair < 100; pair++) {
        const shortText = sentence(7 + Math.floor(random() * 6)), longText = sentence(25 + Math.floor(random() * 20));
        for (const [oldText, newText] of [[shortText, longText], [longText, shortText]]) {
          const result = render(`${oldText}\n`, `${newText}\n`, "-+", [oldText, newText]);
          expect(result.root[0].inlines.map((part) => part.change)).toEqual(["removed", "added"]);
        }
      }
    });
  });

  describe("list items whose own text changes while their children change", () => {
    const mark = (node: import("./markdown-preview").MarkdownInline): string => {
      const text = node.children ? node.children.map(mark).join("") : node.text;
      return node.change === "removed" ? `[-${text}]` : node.change === "added" ? `[+${text}]` : text;
    };
    const outline = (blocks: readonly MarkdownBlock[]): string[] => blocks.flatMap((block) => {
      const own = block.inlines.map(mark).join("");
      return [...(own ? [`${block.change ?? "same"}:${own}`] : []), ...outline(block.children)];
    });
    // Line kinds come from `git diff --no-index -U1000000` on the same two documents.
    const kids = ["  - [ ] Collect the numbers", "  - [ ] Draft the summary"];
    const added = ["added:[+Collect the numbers]", "added:[+Draft the summary]"];
    const removed = ["removed:[-Collect the numbers]", "removed:[-Draft the summary]"];

    it("keeps one item with an inline edit when nested items are added or removed beside it", () => {
      const item = "- [ ] Write the plan", edited = "- [ ] Write the final plan", kidText = `${kids.join("\n")}\n`;
      const forward = render(`${item}\n`, `${edited}\n${kidText}`, "-+++", [item, edited, ...kids]);
      expect(outline(forward.root)).toEqual(["changed:Write the [+final ]plan", ...added]);

      const reverse = render(`${edited}\n${kidText}`, `${item}\n`, "---+", [edited, ...kids, item]);
      expect(outline(reverse.root)).toEqual(["changed:Write the [-final ]plan", ...removed]);

      const neighbor = render(`- [ ] first thing\n${item}\n- [ ] last thing\n`, `- [ ] first thing\n${edited}\n${kidText}- [ ] Brand new unrelated entry\n- [ ] last thing\n`, " -++++ ",
        ["- [ ] first thing", item, edited, ...kids, "- [ ] Brand new unrelated entry", "- [ ] last thing"]);
      expect(outline(neighbor.root)).toEqual(["same:first thing", "changed:Write the [+final ]plan", ...added, "added:[+Brand new unrelated entry]", "same:last thing"]);

      const several = render(`${item}\n- [ ] Other item alpha\n`, `${edited}\n${kidText}`, "--+++", [item, "- [ ] Other item alpha", edited, ...kids]);
      expect(outline(several.root)).toEqual(["changed:Write the [+final ]plan", ...added, "removed:[-Other item alpha]"]);

      const checked = render(`${item}\n`, `- [x] Write the final plan\n${kidText}`, "-+++", [item, "- [x] Write the final plan", ...kids]);
      expect(descendants(checked.root).filter((block) => block.taskStateChanged)).toHaveLength(1);
      expect(outline(checked.root)).toEqual(["changed:Write the [+final ]plan", ...added]);
    });

    it("still shows an item with unrelated text and unrelated children as removed and added", () => {
      const oldLines = ["- Open the heavy door at dawn before the guests arrive", "  - Find the brass key"];
      const newLines = ["- Paint the tall wall during summer when the weather clears", "  - Mix the green colors"];
      const result = render(`${oldLines.join("\n")}\n`, `${newLines.join("\n")}\n`, "--++", [...oldLines, ...newLines]);
      expect(outline(result.root)).toEqual([
        "removed:[-Open the heavy door at dawn before the guests arrive]", "removed:[-Find the brass key]",
        "added:[+Paint the tall wall during summer when the weather clears]", "added:[+Mix the green colors]",
      ]);
    });
  });

  describe("word marks for rewritten paragraphs", () => {
    const shown = (text: string, nodes: readonly import("./markdown-preview").MarkdownInline[]) => text + nodes.map((part) => part.change === "removed" ? `[-${part.text}]` : part.change === "added" ? `[+${part.text}]` : part.text).join("");

    it("merges edits separated by a few short words into one removed run and one added run", () => {
      const oldText = "The server shall use the old pool of workers today.\n";
      const newText = "The server shall run the new set of tasks today.\n";
      const result = render(oldText, newText, "-+", [oldText.trimEnd(), newText.trimEnd()]);
      expect(shown("", result.root[0].inlines)).toBe("The server shall [-use the old pool of workers][+run the new set of tasks] today.");
      expect(result.changes).toHaveLength(1);
    });

    it("shows a mostly rewritten long paragraph as the whole old text then the whole new text at one stop", () => {
      const oldText = "The system SHALL provide the user with a list of the items in the queue of the day and the owner of each.\n";
      const newText = "A reviewer MAY open the report of any file in a folder, so the notes of every run stay with the log of it.\n";
      const result = render(oldText, newText, "-+", [oldText.trimEnd(), newText.trimEnd()]);
      const parts = result.root[0].inlines;
      expect(parts.map((part) => part.change)).toEqual(["removed", "added"]);
      expect(parts[0].text).toBe(oldText.trimEnd());
      expect(parts[1].text).toBe(newText.trimEnd());
      expect(result.changes).toHaveLength(1);
    });

    it("keeps a few separate word edits inline with the shared words once", () => {
      const oldText = "Ship on Monday morning with the careful team and review on Tuesday evening after lunch.\n";
      const newText = "Ship on Friday morning with the careful team and review on Wednesday evening after lunch.\n";
      const result = render(oldText, newText, "-+", [oldText.trimEnd(), newText.trimEnd()]);
      expect(shown("", result.root[0].inlines)).toBe("Ship on [-Monday][+Friday] morning with the careful team and review on [-Tuesday][+Wednesday] evening after lunch.");
    });

    it("keeps an edit in a short sentence inline even when the edited word is most of it", () => {
      const result = render("Ship Monday\n", "Ship Friday\n", "-+", ["Ship Monday", "Ship Friday"]);
      expect(shown("", result.root[0].inlines)).toBe("Ship [-Monday][+Friday]");
    });
  });
});
