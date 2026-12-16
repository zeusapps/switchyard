import { makeMarkdownPreview, MAX_MARKDOWN_BYTES, MAX_MARKDOWN_LINES, type MarkdownBlock, type MarkdownSourceNote } from "./markdown-preview";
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

/** Git's line diff of two documents (removals before additions in each gap), so these cases run without a repository. */
function lineDiff(oldText: string, newText: string): { kinds: string[]; lines: string[] } {
  const split = (text: string) => text === "" ? [] : text.replace(/\n$/, "").split("\n");
  const a = split(oldText), b = split(newText);
  const table = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
  const kinds: string[] = [], lines: string[] = [];
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { kinds.push(" "); lines.push(a[i]); i++; j++; continue; }
    const removed: string[] = [], added: string[] = [];
    while ((i < a.length || j < b.length) && !(i < a.length && j < b.length && a[i] === b[j])) {
      if (i < a.length && (j >= b.length || table[i + 1][j] >= table[i][j + 1])) removed.push(a[i++]); else added.push(b[j++]);
    }
    for (const line of removed) { kinds.push("-"); lines.push(line); }
    for (const line of added) { kinds.push("+"); lines.push(line); }
  }
  return { kinds, lines };
}
function compare(oldText: string, newText: string) {
  const { kinds, lines } = lineDiff(oldText, newText);
  return makeMarkdownPreview(oldText, newText, kinds, lines);
}
function marked(nodes: readonly import("./markdown-preview").MarkdownInline[]): boolean { return nodes.some((node) => node.change !== null || node.kind === "source-excerpt" || marked(node.children ?? [])); }
/** Every block that is marked Changed with nothing marked inside it and no note, which a reader could not explain. */
function unexplained(blocks: readonly MarkdownBlock[]): MarkdownBlock[] {
  return descendants(blocks).filter((block) => block.change === "changed" && !block.taskStateChanged && !marked(block.inlines) && !block.children.some((child) => descendants([child]).some((inner) => inner.change !== null)) && !block.sourceNote);
}
/** The shown old and new lines of a note, as text a reader would compare. */
const lines = (note: MarkdownSourceNote | undefined) => ({ old: note?.old.lines.join("\n") ?? "", new: note?.new.lines.join("\n") ?? "" });
const notes = (blocks: readonly MarkdownBlock[]) => descendants(blocks).flatMap((block) => block.sourceNote === undefined ? [] : [block.sourceNote]);
const inlineSources = (blocks: readonly MarkdownBlock[]) => descendants(blocks).flatMap((block) => descendantsInline(block.inlines)).filter((node) => node.kind === "source-excerpt");

describe("numbered lists", () => {
  const three = "1. first\n2. second\n3. third\n";

  it("marks only an item inserted at the top and leaves the renumbered items unmarked", () => {
    const result = compare(three, "1. zeroth\n2. first\n3. second\n4. third\n");
    const items = descendants(result.root).filter((block) => block.kind === "list-item");
    expect(items.map((item) => item.change)).toEqual(["added", null, null, null]);
    expect(result.changes).toHaveLength(1);
    expect(inlineSources(result.root)).toEqual([]);
    expect(notes(result.root)).toEqual([]);
  });

  it("gives stops only for the real changes when an item is removed or moved", () => {
    const removed = compare(three, "1. first\n2. third\n");
    expect(removed.changes).toHaveLength(1);
    expect(descendants(removed.root).filter((block) => block.kind === "list-item").map((item) => item.change)).toEqual([null, "removed", null]);
    const moved = compare(three, "1. second\n2. first\n3. third\n");
    expect(moved.changes).toHaveLength(2);
    expect(inlineSources(moved.root)).toEqual([]);
    expect(unexplained(moved.root)).toEqual([]);
  });

  it("shows only the edit of an item that is renumbered and edited", () => {
    const result = compare("1. one two\n2. second\n", "1. one three\n2. second\n3. last\n");
    const edited = descendants(result.root).find((block) => block.kind === "paragraph" && block.change === "changed");
    expect(edited?.inlines.map((node) => node.kind)).not.toContain("source-excerpt");
    expect(result.changes).toHaveLength(2);
    expect(notes(result.root)).toEqual([]);
  });

  it("does not count items that only take another number as the other change", () => {
    const result = compare("1. a\n1. b\n1. c\n", "1. a\n2. B\n3. c\n");
    expect(result.changes).toHaveLength(1);
    expect(descendants(result.root).filter((block) => block.change !== null).map((block) => block.kind)).toEqual(["paragraph"]);
    expect(notes(result.root)).toEqual([]);
  });

  it.each([
    ["every item numbered 1 gets real numbers", "1. a\n1. b\n1. c\n", "1. a\n2. b\n3. c\n"],
    ["a different start number", "1. a\n2. b\n", "5. a\n6. b\n"],
    ["a single item", "1. a\n", "2. a\n"],
    ["a shift of one digit with an indented continuation", "9. a\n   more\n10. b\n", "10. a\n    more\n11. b\n"],
  ])("marks and explains the list as one stop when the numbers are the only difference: %s", (_name, before, after) => {
    const result = compare(before, after);
    expect(result.changes).toHaveLength(1);
    expect(result.root[0]).toMatchObject({ kind: "list", change: "changed" });
    expect(result.root[0].children.every((item) => item.change === null && !marked(item.children.flatMap((child) => child.inlines)))).toBe(true);
    expect(lines(result.root[0].sourceNote).old).not.toBe(lines(result.root[0].sourceNote).new);
    expect(unexplained(result.root)).toEqual([]);
  });

  it("keeps items with several paragraphs and nested children unmarked when the number grows a digit", () => {
    const before = "8. a\n\n   para\n\n   - n1\n   - n2\n9. b\n\n   second\n";
    const after = "9. a\n\n   para\n\n   - n1\n   - n2\n10. b\n\n    second\n";
    const result = compare(before, after);
    expect(result.changes).toHaveLength(1);
    expect(descendants(result.root).filter((block) => block.kind !== "list").every((block) => block.change === null)).toBe(true);
    const withEdit = compare(before, after.replace("n2", "n2 extra"));
    expect(withEdit.changes).toHaveLength(1);
    expect(notes(withEdit.root)).toEqual([]);
  });

  it("marks a nested numbered list once and leaves the outer list alone when only the inner numbers change", () => {
    const result = compare("1. a\n   1. x\n   1. y\n2. b\n", "1. a\n   1. x\n   2. y\n2. b\n");
    expect(result.changes).toHaveLength(1);
    const lists = descendants(result.root).filter((block) => block.kind === "list");
    expect(lists.map((list) => list.change)).toEqual([null, "changed"]);
    expect(lines(lists[1].sourceNote).new).toContain("2. y");
  });

  it("takes one stop for the outer list when the outer and the nested numbers change together", () => {
    const result = compare("1. a\n   1. x\n   1. y\n1. b\n", "1. a\n   1. x\n   2. y\n2. b\n");
    expect(result.changes).toHaveLength(1);
    const lists = descendants(result.root).filter((block) => block.kind === "list");
    expect(lists.map((list) => list.change)).toEqual(["changed", null]);
    expect(notes(result.root)).toHaveLength(1);
  });

  it("keeps a nested list in an unchanged outer item unmarked when only the outer number grows a digit", () => {
    const result = compare("9. a\n   1. x\n   2. y\n", "10. a\n    1. x\n    2. y\n");
    expect(result.changes).toHaveLength(1);
    expect(descendants(result.root).filter((block) => block.kind === "list").map((list) => list.change)).toEqual(["changed", null]);
  });

  it("treats a changed delimiter as a real change that is marked and explained", () => {
    const result = compare("1. a\n2. b\n", "1) a\n2) b\n");
    expect(result.changes).toHaveLength(2);
    expect(inlineSources(result.root).map((node) => node.text)).toEqual(['old source: "1. a"; new source: "1) a"', 'old source: "2. b"; new source: "2) b"']);
  });

  it("treats a marker style change as a real change", () => {
    const result = compare("- a\n- b\n", "* a\n* b\n");
    expect(result.changes).toHaveLength(2);
    expect(unexplained(result.root)).toEqual([]);
  });

  it("keeps a toggled task box in a numbered list at one stop without any note, and a renumbered task list as one list stop", () => {
    const toggled = compare("1. [ ] a\n2. [x] b\n", "1. [x] a\n2. [x] b\n3. [ ] c\n");
    expect(toggled.changes).toHaveLength(2);
    expect(notes(toggled.root)).toEqual([]);
    expect(inlineSources(toggled.root)).toEqual([]);
    expect(descendants(toggled.root).find((block) => block.taskStateChanged)?.change).toBe("changed");
    const renumbered = compare("1. [ ] a\n1. [x] b\n", "1. [ ] a\n2. [x] b\n");
    expect(renumbered.changes).toHaveLength(1);
    expect(renumbered.root[0]).toMatchObject({ kind: "list", change: "changed" });
    expect(descendants(renumbered.root).filter((block) => block.taskStateChanged)).toEqual([]);
  });
});

describe("numbered lists with blank lines between the items", () => {
  const steps = ["Install the tools", "Read the guide", "Configure the server", "Run the tests", "Check the logs", "Deploy the build", "Review the output", "Update the notes", "Archive the files", "Restart the service", "Verify the result", "Close the ticket"];
  const fresh = "Brand new step";
  const spaced = (items: readonly string[], format: (text: string, number: number) => string = (text, number) => `${number}. ${text}`, start = 1, separator = "") =>
    items.map((text, index) => format(text, start + index)).join(`\n${separator}\n`) + "\n";
  const same = (...texts: string[]) => texts.map((text) => `=${text}`);
  /** The line stream for kinds as `git diff --no-index` reports them (the lines follow from the two texts). */
  function fromGit(oldText: string, newText: string, kinds: string): { kinds: string[]; lines: string[] } {
    const split = (text: string) => text.replace(/\n$/, "").split("\n");
    const before = split(oldText), after = split(newText);
    let old = 0, added = 0;
    return { kinds: [...kinds], lines: [...kinds].map((kind) => kind === "-" ? before[old++] : kind === "+" ? after[added++] : (added++, before[old++])) };
  }
  /** Each item of the first list in output order, as its mark and its own text: + added, - removed, ~ edited, = unmarked. */
  function items(root: readonly MarkdownBlock[]): string[] {
    const list = descendants(root).find((block) => block.kind === "list")!;
    return list.children.map((item) => {
      const paragraph = item.children[0];
      const change = item.change ?? paragraph?.change ?? null;
      const text = paragraph.inlines.filter((node) => change === "removed" || node.change !== "removed").map((node) => node.text).join("");
      return `${change === null ? "=" : { added: "+", removed: "-", changed: "~" }[change]}${text}`;
    });
  }
  const one = (text: string, number: number) => `${number}. ${text}\n\n   Details of ${text}.`;
  const nested = (text: string, number: number) => `${number}. ${text}\n\n   - ${text} a\n   - ${text} b`;
  const task = (text: string, number: number) => `${number}. [ ] ${text}`;
  const quote = (items2: readonly string[]) => items2.map((text, index) => `> ${index + 1}. ${text}`).join("\n>\n") + "\n";
  const top = (count: number) => spaced(steps.slice(0, count)), topNew = (count: number) => spaced([fresh, ...steps.slice(0, count)]);
  const edited = (count: number) => steps.slice(0, count).map((text, index) => index === count - 2 ? `${text} today` : text);
  const three = steps.slice(0, 3);
  const greek = ["Alpha", "Beta", "Gamma", "Delta"];
  // The kinds of every case were produced by `git diff --no-index -U99999` with GIT_CONFIG_GLOBAL and GIT_CONFIG_SYSTEM pointing at nothing.
  const cases: [string, string, string, string, string[], number][] = [
    ["an item is inserted at the top of 3", top(3), topNew(3), "-+ -+ -+++", [`+${fresh}`, ...same(...steps.slice(0, 3))], 1],
    ["an item is inserted at the top of 5", top(5), topNew(5), "-+ -+ -+ -+ -+++", [`+${fresh}`, ...same(...steps.slice(0, 5))], 1],
    ["an item is inserted at the top of 12", top(12), topNew(12), "-+ -+ -+ -+ -+ -+ -+ -+ -+ -+ -+ -+++", [`+${fresh}`, ...same(...steps)], 1],
    ["an item is inserted in the middle of 5", top(5), spaced([...steps.slice(0, 2), fresh, ...steps.slice(2, 5)]), "    -+ -+ -+++", [...same(...steps.slice(0, 2)), `+${fresh}`, ...same(...steps.slice(2, 5))], 1],
    ["an item is added at the end of 5", top(5), spaced([...steps.slice(0, 5), fresh]), "         ++", [...same(...steps.slice(0, 5)), `+${fresh}`], 1],
    ["the second of 3 is removed", top(3), spaced([steps[0], steps[2]]), "  ---+", [`=${steps[0]}`, `-${steps[1]}`, `=${steps[2]}`], 1],
    ["the second of 5 is removed", top(5), spaced([steps[0], ...steps.slice(2, 5)]), "  -+ -+ ---+", [`=${steps[0]}`, `-${steps[1]}`, ...same(...steps.slice(2, 5))], 1],
    ["the second of 12 is removed", top(12), spaced([steps[0], ...steps.slice(2)]), "  -+ -+ -+ -+ -+ -+ -+ -+ -+ ---+", [`=${steps[0]}`, `-${steps[1]}`, ...same(...steps.slice(2))], 1],
    ["two items change places", top(5), spaced([steps[1], steps[0], ...steps.slice(2, 5)]), "-+ -+      ", [`-${steps[0]}`, `=${steps[1]}`, `+${steps[0]}`, ...same(...steps.slice(2, 5))], 2],
    ["an item is inserted at the top of 5 and a later one gains a word", top(5), spaced([fresh, ...edited(5)]), "-+ -+ -+ -+ -+++", [`+${fresh}`, ...same(...steps.slice(0, 3)), `~${steps[3]} today`, `=${steps[4]}`], 2],
    ["an item is inserted at the top of 12 and a later one gains a word", top(12), spaced([fresh, ...edited(12)]), "-+ -+ -+ -+ -+ -+ -+ -+ -+ -+ -+ -+++", [`+${fresh}`, ...same(...steps.slice(0, 10)), `~${steps[10]} today`, `=${steps[11]}`], 2],
    ["items have a second paragraph", spaced(three, one), spaced([fresh, ...three], one), "-+++++   -+   -+  ", [`+${fresh}`, ...same(...three)], 1],
    ["items hold nested lists", spaced(three, nested), spaced([fresh, ...three], nested), "-++++++    -+    -+   ", [`+${fresh}`, ...same(...three)], 1],
    ["items are task boxes", spaced(three, task), spaced([fresh, ...three], task), "-+ -+ -+++", [`+${fresh}`, ...same(...three)], 1],
    ["items read the same", spaced(["Same step", "Same step", "Same step"]), spaced(["Same step", "Same step", "Same step", "Fresh idea"]), "     ++", [...same("Same step", "Same step", "Same step"), "+Fresh idea"], 1],
    ["the list is inside a quote", quote(three), quote([fresh, ...three]), "-+ -+ -+++", [`+${fresh}`, ...same(...three)], 1],
    ["numbers gain a digit", spaced(three, undefined, 8), spaced([fresh, ...three], undefined, 8), "-+ -+ -+++", [`+${fresh}`, ...same(...three)], 1],
    ["the last two items of a quoted list change places", quote(greek), quote([greek[0], greek[1], greek[3], greek[2]]), "    -+ -+", ["=Alpha", "=Beta", "-Gamma", "=Delta", "+Gamma"], 2],
  ];
  it.each(cases)("shows only the real change when %s", (_name, before, after, kinds, expected, stops) => {
    const stream = fromGit(before, after, kinds);
    const result = makeMarkdownPreview(before, after, stream.kinds, stream.lines);
    expect(items(result.root)).toEqual(expected);
    expect(result.changes).toHaveLength(stops);
    expect(unexplained(result.root)).toEqual([]);
    const list = descendants(result.root).find((block) => block.kind === "list")!;
    const numbers = list.children.filter((item) => item.change !== "removed").map((item) => item.number!);
    expect(numbers, "the numbers of the items that stay in the new list").toEqual(numbers.map((_, index) => numbers[0] + index));
  });

  /** Every item and paragraph in output order: an item as "item" and its mark, a paragraph as its mark and its own text. */
  function flow(root: readonly MarkdownBlock[]): string[] {
    const mark = (block: MarkdownBlock) => block.change === null ? "=" : { added: "+", removed: "-", changed: "~" }[block.change];
    return descendants(root).filter((block) => block.kind === "list-item" || block.kind === "paragraph" || block.kind === "heading").map((block) =>
      block.kind === "list-item" ? `item ${mark(block)}` : `${mark(block)}${block.inlines.filter((node) => block.change === "removed" || node.change !== "removed").map((node) => node.text).join("")}`);
  }
  /** An item with its title paragraph and, unless it has none, the "Details" paragraph, all with one mark. */
  const entry = (mark: string, title: string, details = true) => [`item ${mark}`, `${mark}${title}`, ...(details ? [`${mark}Details of ${title}.`] : [])];
  const long = steps.slice(0, 5);
  const gains = (text: string, number: number) => text === steps[1] ? `${number}. ${text}\n\n   It is on the wiki` : `${number}. ${text}`;
  const shifted = (parts: string[]) => (text: string, number: number) => text === steps[1] ? `${number}. ${text}\n\n   ${parts.join("\n\n   ")}` : one(text, number);
  const fenced = (text: string, number: number) => `${number}. ${text}\n\n   \`\`\`${text === "Alpha" ? "bash" : ""}\n   run ${text}\n   \`\`\``;
  const table = (text: string, number: number) => text === "Deploy it" ? `${number}. ${text}\n\n${" ".repeat(String(number).length + 2)}| a | b |\n${" ".repeat(String(number).length + 2)}| - | - |\n${" ".repeat(String(number).length + 2)}| 1 | 2 |` : `${number}. ${text}`;
  const partCases: [string, string, string, string, string[], number][] = [
    ["a two-paragraph item moves", spaced(long, one), spaced([long[1], long[0], ...long.slice(2)], one), "-+ -+ -+ -+            ",
      [...entry("-", long[0]), ...entry("=", long[1]), ...entry("+", long[0]), ...long.slice(2).flatMap((text) => entry("=", text))], 2],
    ["an item is inserted at the top and the last is removed", spaced(long, one), spaced([fresh, ...long.slice(0, 4)], one), "-+++++   -+   -+   -+  ----",
      [...entry("+", fresh), ...long.slice(0, 4).flatMap((text) => entry("=", text)), ...entry("-", long[4])], 2],
    ["an item gains a paragraph beside an insertion", spaced(three), spaced([fresh, ...three], gains), "-+ -+ -+++++",
      [...entry("+", fresh, false), ...entry("=", three[0], false), ...entry("=", three[1], false), "+It is on the wiki", ...entry("=", three[2], false)], 2],
    ["an item loses a paragraph beside an insertion", spaced(three, gains), spaced([fresh, ...three]), "-+ -+ -+ -+",
      [...entry("+", fresh, false), ...entry("=", three[0], false), ...entry("=", three[1], false), "-It is on the wiki", ...entry("=", three[2], false)], 2],
    ["an item shifts its paragraphs beside an insertion", spaced(three, shifted(["Alpha", "Beta", "Gamma"])), spaced([fresh, ...three], shifted(["Beta", "Gamma", "Delta"])), "-+ -+++ -+ -+     -+++  ",
      [...entry("+", fresh), ...entry("=", three[0]), "item =", `=${three[1]}`, "-Alpha", "=Beta", "=Gamma", "+Delta", ...entry("=", three[2])], 3],
    ["a quote of two paragraphs is rewritten", "> Alpha beta gamma delta.\n>\n> Epsilon zeta eta theta.\n", "> Iota kappa lambda mu.\n>\n> Nu xi omicron pi.\n", "-+ -+", ["~Iota kappa lambda mu.", "~Nu xi omicron pi."], 2],
    ["an item that Git did not flag is left without a partner", "1. Same step\n\n2. Same step\n\n   Same step\n", "1. Same step\n\n   Same step\n\n2. Fresh idea\n", "  -- ++",
      ["item -", "-Same step", "item =", "=Same step", "=Same step", "item +", "+Fresh idea"], 2],
    ["a heading is put into the list and a later item is edited", "1. Install the tools\n\n2. Read the guide\n\n3. Configure the server\n\n4. Run the tests\n", "1. Install the tools\n\n2. Read the guide today\n\n# Part two\n\n3. Configure the server\n\n4. Run the tests\n", "  -+++    ",
      ["item =", "=Install the tools", "item =", "~Read the guide today", "+Part two", "item =", "=Configure the server", "item =", "=Run the tests"], 2],
    ["a paragraph of an item is split by a blank line", "1. Install the tools\n\n   First part here.\n   Second part here.\n\n2. Read the guide\n", "1. Install the tools\n\n   First part here.\n\n   Second part here.\n\n2. Read the guide\n", "   +   ",
      ["item ~", "=Install the tools", "=First part here.", "=Second part here.", "item =", "=Read the guide"], 1],
    ["an item with nested bullets goes from 9 to 10", "8. Fix the build\n\n9. Deploy it\n\n   - first part\n   - second part\n\n10. Tell the team\n", "8. Fix the build\n\n9. Fresh idea\n\n10. Deploy it\n\n    - first part\n    - second part\n\n11. Tell the team\n", "  -+ --+ -++++",
      ["item =", "=Fix the build", "item +", "+Fresh idea", "item =", "=Deploy it", "item =", "=first part", "item =", "=second part", "item =", "=Tell the team"], 1],
    ["a word is edited and the next paragraph is rewritten", "1. Install the tools\n\n   The quick brown fox jumps over the lazy dog today.\n\n   Entirely different second paragraph with many unrelated words here.\n\n2. Read the guide\n", "1. Install the tools\n\n   The quick brown fox jumps over the lazy cat today.\n\n   Nothing alike remains in this replaced closing paragraph at all.\n\n2. Read the guide\n", "  -+ -+  ",
      ["item =", "=Install the tools", "~The quick brown fox jumps over the lazy cat today.", "~Nothing alike remains in this replaced closing paragraph at all.", "item =", "=Read the guide"], 2],
    ["two neighbors with code blocks, one with a language, change places", spaced(greek, fenced), spaced([greek[1], greek[0], greek[2], greek[3]], fenced), "-+ --++  -+ --++             ",
      ["item -", "-Alpha", "item =", "=Beta", "item +", "+Alpha", "item =", "=Gamma", "item =", "=Delta"], 2],
    ["a table in an item goes from 9 to 10", spaced(["Fix the build", "Deploy it", "Tell the team"], table, 8), spaced(["Fix the build", "Fresh idea", "Deploy it", "Tell the team"], table, 8), "  -+ ---+ -+++++",
      ["item =", "=Fix the build", "item +", "+Fresh idea", "item =", "=Deploy it", "item =", "=Tell the team"], 1],
  ];
  it.each(partCases)("pairs the parts of an item by their own text when %s", (_name, before, after, kinds, expected, stops) => {
    const stream = fromGit(before, after, kinds);
    const result = makeMarkdownPreview(before, after, stream.kinds, stream.lines);
    expect(flow(result.root)).toEqual(expected);
    expect(result.changes).toHaveLength(stops);
    expect(unexplained(result.root)).toEqual([]);
  });
});

describe("changes that look the same when rendered", () => {
  it("marks a re-aligned table once with one note that shows the spacing, and no row", () => {
    const result = compare("| a | b |\n| - | - |\n| 1 | 2 |\n| 3 | 4 |\n", "| a   | b |\n| --- | - |\n| 1   | 2 |\n| 3   | 4 |\n");
    expect(result.changes).toHaveLength(1);
    expect(result.root[0]).toMatchObject({ kind: "table", change: "changed" });
    expect(descendants(result.root[0].children).every((block) => block.change === null)).toBe(true);
    expect(lines(result.root[0].sourceNote).new).toContain("| a   | b |");
    expect(lines(result.root[0].sourceNote).old).toContain("| a | b |");
    expect(unexplained(result.root)).toEqual([]);
  });

  it("keeps the row with a real cell edit as its own stop beside the table note", () => {
    const result = compare("| a | b |\n| - | - |\n| 1 | 2 |\n| 3 | 4 |\n", "| a   | b |\n| --- | - |\n| 1   | 5 |\n| 3   | 4 |\n");
    expect(result.changes).toHaveLength(1);
    expect(result.changes[0].kind).toBe("changed");
    const rows = descendants(result.root).filter((block) => block.kind === "table-row");
    expect(rows.map((row) => hasMark(row))).toEqual([false, true, false]);
    expect(result.root[0].change).toBeNull();
    expect(lines(result.root[0].sourceNote).new).toContain("| a   | b |");
    expect(lines(result.root[0].sourceNote).new).not.toContain("5");
  });

  it("explains a table whose only change is its column alignment", () => {
    const result = compare("| a | b |\n| - | - |\n| 1 | 2 |\n", "| a | b |\n| :-: | - |\n| 1 | 2 |\n");
    expect(result.changes).toHaveLength(1);
    expect(lines(result.root[0].sourceNote).new).toContain(":-:");
  });

  it("explains a table alignment change that comes with a cell edit", () => {
    const result = compare("| a | b |\n| - | - |\n| 1 | 2 |\n", "| a | b |\n| :-: | - |\n| 1 | 3 |\n");
    expect(result.changes).toHaveLength(1);
    expect(lines(result.root[0].sourceNote).new).toContain(":-:");
  });

  it("centers a long table's note on its first difference and says how many lines are left out", () => {
    const row = (index: number, pad: string) => `| ${index}${index >= 30 ? pad : ""} | name ${index} |`;
    const table = (pad: string) => ["| id | name |", "| - | - |", ...Array.from({ length: 40 }, (_, index) => row(index, pad))].join("\n") + "\n";
    const note = compare(table(""), table("  ")).root[0].sourceNote!;
    expect(note.old.lines.length).toBeLessThanOrEqual(8);
    expect(note.old.before).toBeGreaterThan(25);
    expect(note.old.after).toBeGreaterThan(0);
    expect(note.old.lines).not.toEqual(note.new.lines);
    expect(note.new.lines.some((line) => line.startsWith("| 30   |"))).toBe(true);
  });

  it("shortens one very long differing line around the difference, the same way on both sides", () => {
    const long = (pad: string) => `| ${"x".repeat(150)} | mid${pad} | ${"y".repeat(150)} |`;
    const note = compare(`${long("")}\n| - | - | - |\n`, `${long("   ")}\n| - | - | - |\n`).root[0].sourceNote!;
    expect(note.old.lines[0]).toContain("| mid |");
    expect(note.new.lines[0]).toContain("| mid    |");
    expect(note.old.lines[0].length).toBeLessThan(100);
    expect(note.old.lines[0].startsWith("…")).toBe(true);
    expect(note.old.lines[0]).not.toBe(note.new.lines[0]);
  });

  it("shows trailing spaces as dots and blank lines in words, so every note has a visible difference", () => {
    const note = compare("- a\n\n- b\n", "- a\n- b\n").root[0].sourceNote!;
    expect(note.old.lines).toEqual(["- a", "(blank)", "- b"]);
    expect(note.new.lines).toEqual(["- a", "- b"]);
  });

  it("explains an extra blank line inside a quote", () => {
    const result = compare("> a\n>\n> b\n", "> a\n>\n>\n> b\n");
    expect(result.changes).toHaveLength(1);
    expect(result.root[0]).toMatchObject({ kind: "quote", change: "changed" });
    expect(result.root[0].sourceNote!.old.lines).toEqual([">", "> b"]);
    expect(result.root[0].sourceNote!.new.lines).toEqual([">", ">", "> b"]);
  });

  it("explains a loose list made tight and a tight list made loose, spelling out the blank lines", () => {
    const tight = compare("- a\n\n- b\n\n- c\n", "- a\n- b\n- c\n");
    expect(tight.changes).toHaveLength(1);
    expect(tight.root[0].sourceNote!.old.lines).toEqual(["- a", "(blank)", "- b", "(blank)", "- c"]);
    expect(tight.root[0].sourceNote!.new.lines).toEqual(["- a", "- b", "- c"]);
    const loose = compare("- a\n- b\n", "- a\n\n- b\n");
    expect(loose.changes).toHaveLength(1);
    expect(loose.root[0].sourceNote!.new.lines).toContain("(blank)");
  });

  it("explains a fence language change", () => {
    const result = compare("```js\nx\n```\n", "```ts\nx\n```\n");
    expect(result.changes).toHaveLength(1);
    expect(result.root[0].sourceNote!.old.lines).toEqual(["```js", "x", "```"]);
    expect(result.root[0].sourceNote!.new.lines).toEqual(["```ts", "x", "```"]);
  });

  it("adds no note to a task whose box changed, or to a passage with marked words", () => {
    const task = compare("- [ ] a\n- b\n", "- [x] a\n- b\n");
    expect(notes(task.root)).toEqual([]);
    expect(task.changes).toHaveLength(1);
    expect(notes(compare("- a\n- b\n", "- a\n- c\n").root)).toEqual([]);
  });

  it("never leaves a changed block without a mark or a note across these spacing edits", () => {
    const pairs: [string, string][] = [
      ["> a\n>\n> b\n", "> a\n>\n>\n> b\n"], ["- a\n\n- b\n", "- a\n- b\n"], ["```js\nx\n```\n", "```\nx\n```\n"],
      ["| a | b |\n| - | - |\n", "| a  | b |\n| -- | - |\n"], ["1. a\n   x\n2. b\n", "1. a\n    x\n2. b\n"], ["- a\n  - b\n", "- a\n    - b\n"],
    ];
    for (const [before, after] of pairs) {
      const result = compare(before, after);
      expect(result.changes.length, `${JSON.stringify(before)} to ${JSON.stringify(after)}`).toBeGreaterThan(0);
      expect(unexplained(result.root), `${JSON.stringify(before)} to ${JSON.stringify(after)}`).toEqual([]);
    }
  });
});
function hasMark(block: MarkdownBlock): boolean { return descendants([block]).some((inner) => inner.change !== null || marked(inner.inlines)); }

describe("list numbers", () => {
  const lists = (blocks: readonly MarkdownBlock[]) => descendants(blocks).filter((block) => block.kind === "list");

  it("carries the first source number, as Markdown counts it", () => {
    expect(lists(compare("", "3. a\n4. b\n").root)[0].numberStart).toBe(3);
    expect(lists(compare("", "1. a\n1. b\n").root)[0].numberStart).toBe(1);
    expect(lists(compare("", "0. a\n1. b\n").root)[0].numberStart).toBe(0);
    expect(lists(compare("", "123456789. a\n").root)[0].numberStart).toBe(123456789);
    expect(lists(compare("", "- a\n").root)[0].numberStart).toBeUndefined();
  });

  it("counts a nested list on its own first number", () => {
    const result = compare("", "5. a\n\n   7. b\n   8. c\n6. d\n");
    expect(lists(result.root).map((list) => list.numberStart)).toEqual([5, 7]);
  });

  const numbersOf = (blocks: readonly MarkdownBlock[]): (number | undefined)[][] => lists(blocks).map((list) => list.children.map((item) => item.number));

  it("gives every item its own number, survivors and added items on the new count and removed items on the old", () => {
    expect(numbersOf(compare("1. a\n2. b\n", "5. a\n6. b\n").root)).toEqual([[5, 6]]);
    const removedFirst = compare("1. a\n2. b\n3. c\n", "2. b\n3. c\n");
    expect(removedFirst.root[0]).toMatchObject({ numberStart: 2 });
    expect(removedFirst.root[0].children.map((item) => item.change)).toEqual(["removed", null, null]);
    expect(numbersOf(removedFirst.root)).toEqual([[1, 2, 3]]);
  });

  it("counts a repeated old list straight up, also when only some of its items are marked removed", () => {
    const result = compare("4. a\n5. b\n6. c\n", "4. A\n\ntext\n\n5. b\n6. c\n");
    for (const list of lists(result.root)) {
      const numbers = list.children.map((item) => item.number ?? 0);
      expect(numbers.every((number, index) => index === 0 || number === numbers[index - 1] + 1), JSON.stringify(numbers)).toBe(true);
    }
    expect(lists(result.root).map((list) => list.children.map((item) => item.number)).flat()).not.toContain(undefined);
  });

  it("gives whole added and removed lists their own start", () => {
    expect(render(null, "7. a\n", "+", ["7. a"]).root[0]).toMatchObject({ change: "added", numberStart: 7 });
    expect(render("4. a\n", null, "-", ["4. a"]).root[0]).toMatchObject({ change: "removed", numberStart: 4 });
  });

  it("keeps a numbered list inside a quote from showing a difference when its number gains a digit", () => {
    const result = compare("> 9. a\n>    more\n> 10. b\n", "> 10. a\n>     more\n> 11. b\n");
    expect(result.changes).toHaveLength(1);
    expect(result.root[0].kind).toBe("quote");
    expect(descendants(result.root).filter((block) => block.kind !== "list" && block.kind !== "quote").every((block) => block.change === null)).toBe(true);
  });
});

/** Git's diff, with a change of only the final newline shown as its last line removed and added, which is how Git reports it. */
function gitLikeDiff(oldText: string, newText: string): { kinds: string[]; lines: string[] } {
  const diff = lineDiff(oldText, newText);
  if (oldText !== "" && newText !== "" && oldText.endsWith("\n") !== newText.endsWith("\n") && diff.kinds.at(-1) === " ") {
    const last = diff.lines.at(-1)!;
    return { kinds: [...diff.kinds.slice(0, -1), "-", "+"], lines: [...diff.lines.slice(0, -1), last, last] };
  }
  return diff;
}

/** The source lines a reader is told about: lines of a marked or noted passage, minus the lines of any unmarked passage inside it. */
const noteDocuments = new WeakMap<MarkdownBlock, { old: readonly string[]; new: readonly string[] }>();
function coveredLines(root: readonly MarkdownBlock[], documents: { old: readonly string[]; new: readonly string[] }): { old: Set<number>; new: Set<number> } {
  for (const block of descendants(root)) noteDocuments.set(block, documents);
  const covered = { old: new Set<number>(), new: new Set<number>() };
  const subtreeMarked = (block: MarkdownBlock): boolean => block.change !== null || block.sourceNote !== undefined || block.children.some(subtreeMarked);
  const range = (set: Set<number>, from: number | null, to: number | null, add: boolean) => { for (let line = from ?? 0; from !== null && line < (to ?? 0); line++) add ? set.add(line) : set.delete(line); };
  const all = descendants(root);
  for (const block of all) if (block.change !== null || block.sourceNote !== undefined) { range(covered.old, block.oldStart, block.oldEnd, true); range(covered.new, block.newStart, block.newEnd, true); }
  // An unmarked passage inside a marked one claims its own lines as unchanged. A table cell shares its row's lines, and the first paragraph of a marked item shares the item's first line, so neither claims them.
  const parents = new Map<MarkdownBlock, MarkdownBlock>();
  for (const block of all) for (const child of block.children) parents.set(child, block);
  for (const block of all) {
    if (subtreeMarked(block) || block.kind === "table-cell") continue;
    const parent = parents.get(block);
    if (parent !== undefined && parent.change !== null && block.oldStart === parent.oldStart && block.newStart === parent.newStart) continue;
    range(covered.old, block.oldStart, block.oldEnd, false); range(covered.new, block.newStart, block.newEnd, false);
  }
  // A note covers only the lines it shows: a line of its passage is covered when its text is among the note's shown lines for that side.
  for (const block of all) {
    if (block.sourceNote === undefined) continue;
    const document = noteDocuments.get(block);
    for (const [side, set, from, to, part] of [["old", covered.old, block.oldStart, block.oldEnd, block.sourceNote.old], ["new", covered.new, block.newStart, block.newEnd, block.sourceNote.new]] as const) {
      const shown = part.lines.join("\n");
      for (let line = from ?? 0; from !== null && line < (to ?? 0); line++) {
        const text = document?.[side][line]?.trim() ?? "";
        if (shown.includes(text === "" ? "(blank" : text.slice(0, 30)) && (text !== "" || shown.includes("(blank"))) set.add(line);
      }
    }
  }
  return covered;
}
/**
 * The accepted exceptions, each a line that only something a reader does not see explains: a list number and the indentation that moves with it
 * (a tab only where it is the same on both sides), and the padding of a table line. Both lines are reduced to the same form, or the change is lost.
 */
function numberOnlyForm(line: string): string | null {
  // A tab in the indentation is only accepted where it is equal on both sides, so the lines still differ if it moved.
  if (line.includes("\t")) return line.replace(/^(\s*(?:>\s*)*)\d+([.)])/, "$1N$2");
  if (line.trimStart().startsWith("|")) return line.trim().replace(/ *\| */g, "|").replace(/ {2,}/g, " ").replace(/-+/g, "-");
  return line.replace(/^(\s*(?:>\s*)*)\d+([.)])/, "$1N$2").replace(/^(\s*(?:>\s*)*)/, (lead) => lead.replace(/ +/g, " ")).replace(/^(\s*(?:>\s*)*)([-+*]|N[.)]) +\[[ xX]\]/, "$1$2 [ ]");
}
function lostChanges(oldText: string, newText: string): { stops: number; lost: string[]; hasChangedLines: boolean; onlyNumbers: boolean } {
  const { kinds, lines } = gitLikeDiff(oldText, newText);
  const result = makeMarkdownPreview(oldText, newText, kinds, lines);
  const split = (text: string) => text === "" ? [] : text.replace(/\n$/, "").split("\n");
  const covered = coveredLines(result.root, { old: split(oldText), new: split(newText) });
  const lost: string[] = [];
  let oldLine = 0, newLine = 0, hasChangedLines = false;
  const uncoveredOld: string[] = [], uncoveredNew: string[] = [];
  kinds.forEach((kind, index) => {
    if (kind === " ") { oldLine++; newLine++; return; }
    hasChangedLines = true;
    if (kind === "-") { if (!covered.old.has(oldLine)) uncoveredOld.push(lines[index]); oldLine++; }
    else { if (!covered.new.has(newLine)) uncoveredNew.push(lines[index]); newLine++; }
  });
  // The only accepted exception: lines that differ in a list number and the indentation that moves with it.
  const forms = (items: readonly string[]) => items.map((line) => numberOnlyForm(line));
  const oldForms = forms(uncoveredOld), newForms = forms(uncoveredNew);
  const explained = oldForms.every((form) => form !== null) && newForms.every((form) => form !== null) && JSON.stringify([...oldForms].sort()) === JSON.stringify([...newForms].sort());
  if (!explained) lost.push(...uncoveredOld.map((line) => `old: ${JSON.stringify(line)}`), ...uncoveredNew.map((line) => `new: ${JSON.stringify(line)}`));
  // Lines that only a number explains need no stop of their own, so a document with nothing else changed may show none.
  const onlyNumbers = uncoveredOld.length + uncoveredNew.length > 0 && explained;
  return { stops: result.changes.length, lost, hasChangedLines, onlyNumbers };
}

describe("no real change goes unmarked (safety net)", () => {
  const code = "```py\nif x:\n    a()\n    b()\n```";
  // Each case: a name, the old and new text. Cases in `accepted` name the exception that applies; there is none for any other input.
  const cases: [string, string, string][] = [
    ["tab-indented code in a numbered item, last line moves into the if", `1. step\n\n\t\`\`\`py\n\tif x:\n\t\ta()\n\tb()\n\t\`\`\`\n`, `1. step\n\n\t\`\`\`py\n\tif x:\n\t\ta()\n\t\tb()\n\t\`\`\`\n`],
    ["tab-indented code in a bullet item, last line moves into the if", `- step\n\n\t\`\`\`py\n\tif x:\n\t\ta()\n\tb()\n\t\`\`\`\n`, `- step\n\n\t\`\`\`py\n\tif x:\n\t\ta()\n\t\tb()\n\t\`\`\`\n`],
    ["space-indented code in a numbered item, last line moves into the if", `1. step\n\n   ${code.replace(/\n/g, "\n   ")}\n`, `1. step\n\n   ${code.replace("    b()", "        b()").replace(/\n/g, "\n   ")}\n`],
    ["nested bullet with a tab becomes two spaces", "- a\n\t- b\n", "- a\n  - b\n"],
    ["nested bullet with two spaces becomes a tab", "- a\n  - b\n", "- a\n\t- b\n"],
    ["nested lists from tabs to spaces", "- a\n\t- b\n\t\t- c\n", "- a\n    - b\n        - c\n"],
    ["continuation line loses its indent", "- foo\n  bar\n", "- foo\nbar\n"],
    ["code line in a quote loses a space between the signs", "> > x\n", ">>  x\n"],
    ["empty task box is ticked and has a child", "- [ ]\n  - sub\n", "- [x]\n  - sub\n"],
    ["empty task box is ticked and is followed by a paragraph", "- [ ]\n\n  text\n", "- [x]\n\n  text\n"],
    ["task box is ticked", "- [ ] one\n- [ ] two\n", "- [x] one\n- [ ] two\n"],
    ["numbered task box is ticked", "1. [ ] one\n2. two\n", "1. [x] one\n2. two\n"],
    ["task box in a 1) list is ticked", "1) [ ] one\n2) two\n", "1) [x] one\n2) two\n"],
    ["the numbers of a whole list move", "1. a\n2. b\n3. c\n", "2. a\n3. b\n4. c\n"],
    ["an item is inserted at the top of a numbered list", "1. a\n2. b\n", "1. new\n2. a\n3. b\n"],
    ["numbers gain a digit with an indented continuation", "9. a\n   more\n10. b\n", "10. a\n    more\n11. b\n"],
    ["numbers gain a digit and the continuation is not re-indented", "9. a\n   more\n", "10. a\n   more\n"],
    ["numbers gain a digit around a nested list", "9. a\n   1. x\n   2. y\n", "10. a\n    1. x\n    2. y\n"],
    ["numbers gain a digit around a code block", "9. a\n\n   ```\n   x\n   ```\n", "10. a\n\n    ```\n    x\n    ```\n"],
    ["a delimiter changes", "1. a\n2. b\n", "1) a\n2) b\n"],
    ["a marker style changes", "- a\n- b\n", "* a\n* b\n"],
    ["a list becomes loose", "- a\n- b\n", "- a\n\n- b\n"],
    ["a list becomes tight", "- a\n\n- b\n\n- c\n", "- a\n- b\n- c\n"],
    ["a fence language changes", "```js\nx\n```\n", "```ts\nx\n```\n"],
    ["a quote gains an empty line", "> a\n> b\n", "> a\n>\n> b\n"],
    ["a quote line gains a sign", "> a\nb\n", "> a\n> b\n"],
    ["a table is re-aligned", "| a | b |\n| - | - |\n| 1 | 2 |\n", "| a   | b   |\n| --- | --- |\n| 1   | 2   |\n"],
    ["a table cell becomes bold", "| a | b |\n| - | - |\n| 1 | 2 |\n| 3 | 4 |\n", "| a | b |\n| - | - |\n| **1** | 2 |\n| 3 | 4 |\n"],
    ["a table cell becomes bold in a re-aligned table", "| a | b |\n| - | - |\n| 1 | 2 |\n| 3 | 4 |\n", "| a     | b     |\n| ----- | ----- |\n| **1** | 2     |\n| 3     | 4     |\n"],
    ["a bold cell far down a re-aligned long table", `| a | b |\n| - | - |\n${Array.from({ length: 30 }, (_, i) => `| r${i} | v${i} |`).join("\n")}\n`, `| a    | b    |\n| ---- | ---- |\n${Array.from({ length: 30 }, (_, i) => i === 24 ? "| **r24** | v24  |" : `| r${i}  | v${i}  |`).join("\n")}\n`],
    ["an image changes in a table cell", "| a | b |\n| - | - |\n| ![x](one.png) | 2 |\n", "| a | b |\n| - | - |\n| ![x](two.png) | 2 |\n"],
    ["a table column alignment changes", "| a | b |\n| - | - |\n| 1 | 2 |\n", "| a | b |\n| :-: | - |\n| 1 | 2 |\n"],
    ["a final newline is added after a re-aligned table", "| a | b |\n| - | - |\n| 1 | 2 |", "| a   | b   |\n| --- | --- |\n| 1   | 2   |\n"],
    ["a final newline is added after a number-only list", "1. a\n2. b", "2. a\n3. b\n"],
    ["a final newline is added after a quote", "> a\n> b", "> a\n> b\n"],
    ["a final newline is added after a paragraph", "text", "text\n"],
    ["a final newline is removed after a list", "- a\n- b\n", "- a\n- b"],
    ["a trailing tab replaces a trailing space", "a \n", "a\t\n"],
    ["a trailing tab on a task", "- [ ] a \n", "- [ ] a\t\n"],
    ["a whitespace-only line of spaces becomes tabs", "a\n\n  \nb\n", "a\n\n\t\t\nb\n"],
    ["a list separator loses its spaces", "- a\n  \n- b\n", "- a\n\n- b\n"],
    ["a quote separator loses its trailing space", "> a\n> \n> b\n", "> a\n>\n> b\n"],
    ["a whitespace-only line in a fence is emptied", "```\na\n  \nb\n```\n", "```\na\n\nb\n```\n"],
    ["spaces move around a leading sign in code", "    > x\n", "     >x\n"],
    ["non-breaking spaces replace spaces in a continued line", "x\n    a\n", "x\n\u00a0\u00a0\u00a0\u00a0a\n"],
    ["an emphasis marker changes", "a *b* c\n", "a _b_ c\n"],
    ["a link destination changes in a list item", "- [a](one)\n", "- [a](two)\n"],
    ["a list inside a quote is renumbered", "> 1. a\n> 2. b\n", "> 2. a\n> 3. b\n"],
    ["a task with an image changes its address", "- [ ] ![a](x.png)\n", "- [ ] ![a](y.png)\n"],
    ["text is added to a nested item", "1. a\n   - b\n", "1. a\n   - b more\n"],
    ["a heading style changes", "Title\n=====\n", "# Title\n"],
  ];
  for (const [name, before, after] of cases) {
    it(`${name}: shows a stop and covers every changed line`, () => {
      const { stops, lost, hasChangedLines } = lostChanges(before, after);
      expect(hasChangedLines).toBe(true);
      expect(lost, "lines that no marked or noted passage covers").toEqual([]);
      expect(stops, "stops").toBeGreaterThanOrEqual(1);
    });
  }

  it("accepts one exception: a blank line added between untouched items of a list when another item changed", () => {
    // Accepted exception: when one item of a list changes and the list also becomes loose, the blank line added between two untouched items is not marked, because no passage owns a separator between untouched items.
    const { lost } = lostChanges("- a\n- b\n- c\n", "- a\n\n- B\n\n- c\n");
    expect(lost.every((line) => line === 'new: ""')).toBe(true);
  });
});

describe("indentation, task boxes, excerpts, rows, endings and notes", () => {
  const tabCode = (last: string) => `1. step\n\n\t\`\`\`py\n\tif x:\n\t\ta()\n${last}\n\t\`\`\`\n`;

  it("marks and explains tab-indented code in a list item whose last line moves into the if", () => {
    const result = compare(tabCode("\tb()"), tabCode("\t\tb()"));
    expect(result.changes).toHaveLength(1);
    expect(descendants(result.root).some((block) => block.kind === "code" && block.change === "changed")).toBe(true);
  });

  it("marks a nested bullet whose tab became two spaces, with a note, and does the same for a continuation line that lost its indent", () => {
    const tab = compare("- a\n\t- b\n", "- a\n  - b\n");
    expect(tab.changes.length).toBeGreaterThanOrEqual(1);
    expect(unexplained(tab.root)).toEqual([]);
    expect(notes(tab.root).length + inlineSources(tab.root).length).toBeGreaterThan(0);
    expect(compare("- foo\n  bar\n", "- foo\nbar\n").changes).toHaveLength(1);
  });

  it("keeps only indentation that moves with a number that changed width unmarked", () => {
    expect(compare("9. a\n   more\n10. b\n", "10. a\n    more\n11. b\n").changes).toHaveLength(1);
    expect(descendants(compare("9. a\n   more\n10. b\n", "10. a\n    more\n11. b\n").root).filter((block) => block.kind === "list-item").every((item) => item.change === null)).toBe(true);
  });

  it("marks an empty task box that is ticked, with a child or a paragraph of its own", () => {
    expect(compare("- [ ]\n  - sub\n", "- [x]\n  - sub\n").changes).toHaveLength(1);
    expect(compare("- [ ]\n\n  text\n", "- [x]\n\n  text\n").changes).toHaveLength(1);
    // A box the model shows as a task state is still shown by its state, with no extra mark.
    const task = compare("- [ ] one\n", "- [x] one\n");
    expect(task.changes).toHaveLength(1);
    expect(descendants(task.root).some((block) => block.taskStateChanged)).toBe(true);
  });

  it("quotes the file in an excerpt: the real number, delimiter and ticked box, never the comparison form", () => {
    const result = compare("3. [x] alpha beta \n", "3. [x] alpha beta\n");
    const texts = inlineSources(result.root).map((node) => node.text).concat(notes(result.root).flatMap((note) => [...note.old.lines, ...note.new.lines]));
    expect(texts.join("\n")).toContain("3. [x] alpha beta");
    expect(texts.join("\n")).not.toMatch(/N\.|\[ \] alpha/);
  });

  it("keeps a row whose formatting changed as its own stop, with the note starting at it, and a padding-only row unmarked", () => {
    const rows = (cell: (index: number) => string, pad: number) => Array.from({ length: 30 }, (_, index) => `| ${cell(index).padEnd(pad)} | v${index} |`).join("\n");
    const result = compare(`| a | b |\n| - | - |\n${rows((i) => `r${i}`, 0)}\n`, `| a      | b |\n| ------ | - |\n${rows((i) => i === 24 ? "**r24**" : `r${i}`, 6)}\n`);
    const tableRows = descendants(result.root).filter((block) => block.kind === "table-row");
    expect(tableRows.filter((row) => row.change !== null)).toHaveLength(1);
    expect(tableRows.find((row) => row.change !== null)!.newStart).toBe(26);
    const note = notes(result.root)[0];
    expect(note.new.lines.join("\n")).toContain("**r24**");
    expect(result.changes).toHaveLength(1);
    // An edited row beside a formatting-only row stays two stops.
    const two = compare("| a | b |\n| - | - |\n| 1 | 2 |\n| 3 | 4 |\n", "| a | b |\n| - | - |\n| **1** | 2 |\n| 3 | 5 |\n");
    expect(two.changes).toHaveLength(2);
  });

  it("keeps a row whose image changed as a stop, also when the table is re-aligned", () => {
    const result = compare("| a | b |\n| - | - |\n| ![x](one.png) | 2 |\n", "| a    | b |\n| ---- | - |\n| ![x](two.png) | 2 |\n");
    expect(result.changes).toHaveLength(1);
    expect(descendants(result.root).filter((block) => block.kind === "table-row" && block.change !== null)).toHaveLength(1);
  });

  it("shows a final-newline change after a re-aligned table, a number-only list and a quote somewhere the view draws", () => {
    for (const [before, after] of [["| a | b |\n| - | - |\n| 1 | 2 |", "| a   | b   |\n| --- | --- |\n| 1   | 2   |\n"], ["1. a\n2. b", "2. a\n3. b\n"], ["> a\n> b", "> a\n> b\n"]]) {
      const result = compare(before, after);
      const ending = descendants(result.root).filter((block) => block.inlines.some((node) => /final newline/.test(node.text)));
      expect(ending.length, before).toBeGreaterThan(0);
      expect(ending.every((block) => ["paragraph", "heading", "other"].includes(block.kind)), before).toBe(true);
    }
  });

  it("explains a task's first paragraph with a note and tells a trailing tab from a trailing space, also on blank lines", () => {
    const image = compare("- [ ] ![a](x.png)\n", "- [ ] ![a](y.png)\n");
    const paragraph = descendants(image.root).find((block) => block.kind === "paragraph" && block.change !== null);
    const item = descendants(image.root).find((block) => block.kind === "list-item" && block.checked !== undefined)!;
    const owners = [item, ...descendants([item])].filter((block) => block.sourceNote !== undefined);
    expect(owners.length + inlineSources(image.root).length, "the change is explained once").toBeGreaterThan(0);
    // When the note belongs to the task's first paragraph, the view draws it there.
    if (paragraph?.sourceNote) expect(item.children[0]).toBe(paragraph);
    const trailing = compare("a \n", "a\t\n");
    const tab = notes(trailing.root).length ? lines(notes(trailing.root)[0]) : { old: inlineSources(trailing.root)[0].text, new: "" };
    expect(tab.old).not.toBe(tab.new);
    expect(tab.old + tab.new).toMatch(/→|\\t/);
    const listTab = compare("- a \n- b\n", "- a\t\n- b\n");
    const listText = [...notes(listTab.root).flatMap((note) => [...note.old.lines, ...note.new.lines]), ...inlineSources(listTab.root).map((node) => node.text)].join("\n");
    expect(listText).toMatch(/→|\\t/);
    const blank = inlineSources(compare("a\n\n  \nb\n", "a\n\n\t\t\nb\n").root).map((node) => node.text);
    expect(blank).toEqual(["(blank, 2 spaces)", "(blank, 2 tabs)"]);
  });

  it("draws the code of a code block that is added or removed with a final-newline change, and shows the ending too", () => {
    for (const [before, after] of [["# T\n\ntext", "# T\n\ntext\n\n```\nnpm i\n```\n"], ["# T\n\ntext\n\n```\nnpm i\n```\n", "# T\n\ntext"], ["```\nnpm i\n```", "```\nnpm i\n```\n"]]) {
      const all = descendants(compare(before, after).root);
      const code = all.filter((block) => block.kind === "code");
      expect(code.length, before).toBeGreaterThan(0);
      expect(code.every((block) => block.text === "npm i" && !block.inlines.some((node) => /final newline/.test(node.text))), before).toBe(true);
      expect(all.some((block) => block.inlines.some((node) => /final newline/.test(node.text))), before).toBe(true);
    }
  });

  it("puts the ending note on the paragraph before an appended or removed code block, with no stop of its own", () => {
    const plain = "# T\n\ntext", withCode = "# T\n\ntext\n\n```\nnpm i\n```\n";
    // Git reports the last line of the file as removed and added when only its final newline differs.
    const cases: [string, string, string, string[]][] = [
      ["appended", plain, withCode, ["# T", "", "text", "text", "", "```", "npm i", "```"]],
      ["removed", withCode, plain, ["# T", "", "text", "", "```", "npm i", "```", "text"]],
    ];
    const kinds = { appended: [" ", " ", "-", "+", "+", "+", "+", "+"], removed: [" ", " ", "-", "-", "-", "-", "-", "+"] };
    for (const [name, before, after, lines] of cases) {
      const result = makeMarkdownPreview(before, after, kinds[name as "appended" | "removed"], lines);
      const paragraph = descendants(result.root).find((block) => block.kind === "paragraph")!;
      expect(paragraph.change, name).toBe("changed");
      expect(paragraph.inlines.some((node) => /final newline/.test(node.text)), name).toBe(true);
      expect(result.changes, name).toHaveLength(2);
    }
  });

  it("never puts the ending note on a passage it does not explain: a last list or quote gets the note after it", () => {
    for (const [name, before, after, kinds, lines] of [
      ["list", "one\n\n- a", "two\n\n- a\n", ["-", "+", " ", "-", "+"], ["one", "two", "", "- a", "- a"]],
      ["quote", "one\n\n> a", "two\n\n> a\n", ["-", "+", " ", "-", "+"], ["one", "two", "", "> a", "> a"]],
    ] as [string, string, string, string[], string[]][]) {
      const root = makeMarkdownPreview(before, after, kinds, lines).root;
      const endings = descendants(root).filter((block) => block.inlines.some((node) => /final newline/.test(node.text)));
      expect(endings, name).toHaveLength(1);
      expect(endings[0].kind, name).toBe("other");
      expect(descendants(root).find((block) => block.kind === "paragraph" && block.change !== null)?.inlines.some((node) => /final newline/.test(node.text)), name).toBe(false);
    }
  });

  it("keeps the ending note off an edited paragraph that ends neither file, when the last block is rewritten", () => {
    const cases: [string, string, string][] = [
      ["a list with other words", "one\n\n- alpha beta", "two\n\n- gamma delta\n"],
      ["a quote with other words", "one\n\n> alpha beta", "two\n\n> gamma delta\n"],
      ["a heading with another level", "one\n\n# Title", "two\n\n## Title\n"],
      ["a paragraph that becomes a list", "one\n\nalpha beta", "two\n\n- gamma\n"],
      ["a list with only an empty task box", "one\n\n- alpha", "two\n\n- [ ]\n"],
    ];
    for (const [name, before, after] of cases) {
      const { kinds, lines } = gitLikeDiff(before, after);
      const root = makeMarkdownPreview(before, after, kinds, lines).root;
      const edited = root.find((block) => block.kind === "paragraph" && block.change === "changed")!;
      expect(edited.inlines.some((node) => /final newline/.test(node.text)), name).toBe(false);
      expect(descendants(root).filter((block) => block.inlines.some((node) => /final newline/.test(node.text))), name).toHaveLength(1);
    }
  });

  it("does not separate the two versions of a code block", () => {
    const code = descendants(compare("```\nrun\n```\n", "```\nstop\n```\n").root).find((block) => block.kind === "code")!;
    expect(code.inlines.length).toBe(2);
    expect(code.inlines.some((node) => node.separatorBefore)).toBe(false);
  });

  it("explains a code block that differs only in whitespace, and adds no note when the visible code differs", () => {
    const note = notes(compare("```\na\n  \nb\n```\n", "```\na\n\nb\n```\n").root)[0];
    expect(lines(note).old).toContain("(blank, 2 spaces)");
    expect(lines(note).new).toContain("(blank)");
    expect(notes(compare("```\na \n```\n", "```\na\n```\n").root)).toHaveLength(1);
    expect(notes(compare("```\na\n```\n", "```\nb\n```\n").root)).toHaveLength(0);
  });
});
