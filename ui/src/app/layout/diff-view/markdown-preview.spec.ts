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

  it("keeps ambiguous reordered paragraphs in source order within their diff hunk", () => {
    const oldText = "same alpha\n\nsame beta\n";
    const newText = "same gamma\n\nsame delta\n";
    const result = render(oldText, newText, "-+ -+", ["same alpha", "same gamma", "", "same beta", "same delta"]);

    expect(result.reason).toBeNull();
    expect(result.root.map((block) => [block.side, block.inlines.map((part) => part.text).join("")])).toEqual([
      ["old", "same alpha"], ["new", "same gamma"], ["old", "same beta"], ["new", "same delta"],
    ]);
    expect(result.changes).toHaveLength(4);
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
});
