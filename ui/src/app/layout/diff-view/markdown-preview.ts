import MarkdownIt, { type MarkdownIt as MarkdownItParser, type Token } from "markdown-it";
import { MAX_MARKDOWN_BYTES, MAX_MARKDOWN_LINES, MAX_MARKDOWN_NODES } from "./markdown-preview-limits";

export { MAX_MARKDOWN_BYTES, MAX_MARKDOWN_LINES, MAX_MARKDOWN_NODES } from "./markdown-preview-limits";

export type MarkdownSide = "old" | "new" | "both";
export type MarkdownChangeKind = "added" | "changed" | "removed";
export type MarkdownBlockKind = "heading" | "paragraph" | "quote" | "list" | "list-item" | "table" | "table-row" | "table-cell" | "code" | "other";
export interface MarkdownInline {
  kind: "text" | "em" | "strong" | "code" | "link" | "image-placeholder" | "break" | "source-excerpt";
  text: string;
  change: MarkdownChangeKind | null;
  children?: readonly MarkdownInline[];
  /** Link destinations are deliberately text, never a URL or an href. */
  destinationExcerpt?: string;
  /** Visual separation for adjacent removed/added words without changing copied text. */
  separatorBefore?: boolean;
}
export interface MarkdownBlock {
  id: string;
  side: MarkdownSide;
  kind: MarkdownBlockKind;
  /** Zero-based, half-open source line range. */
  start: number | null;
  end: number | null;
  oldStart: number | null;
  oldEnd: number | null;
  newStart: number | null;
  newEnd: number | null;
  change: MarkdownChangeKind | null;
  changeId: string | null;
  children: readonly MarkdownBlock[];
  inlines: readonly MarkdownInline[];
  text?: string;
  level?: number;
  ordered?: boolean;
  headerCell?: boolean;
  checked?: boolean;
  previousChecked?: boolean | null;
  taskStateChanged?: boolean;
  sourceExcerpt?: string;
  /** A note under a passage marked Changed whose rendering looks the same in both versions: its old and new source lines. */
  sourceNote?: MarkdownSourceNote;
  /** The number an ordered list counts from (its first source number, as Markdown reads it), and the old list's when it differs. */
  numberStart?: number;
  /** An item of an ordered list: the number its source gives it (the list's first number plus its place), also for an old-side item. */
  number?: number;
}
export interface MarkdownSourcePart {
  /** The lines to show, with blank lines spelled out; the same text columns on both sides. */
  lines: readonly string[];
  /** How many lines before and after the shown ones were left out. */
  before: number;
  after: number;
}
export interface MarkdownSourceNote { old: MarkdownSourcePart; new: MarkdownSourcePart; }
export interface MarkdownChange {
  id: string;
  oldStart: number | null;
  oldEnd: number | null;
  newStart: number | null;
  newEnd: number | null;
  kind: string;
}
export interface MarkdownPreviewRequest { oldText: string | null; newText: string | null; kinds: readonly string[]; lines: readonly string[]; }
export interface MarkdownPreview { root: readonly MarkdownBlock[]; changes: readonly MarkdownChange[]; reason: string | null; }
export type MarkdownWorkerRequest = { type: "render"; id: number; request: MarkdownPreviewRequest } | { type: "cancel"; id: number };
export type MarkdownWorkerAnswer = { type: "done"; id: number; result: MarkdownPreview } | { type: "failed"; id: number; message: string };

const MAX_ALIGNMENT_CELLS = 1_000_000;

interface Parsed { block: MarkdownBlock; }
/**
 * A block's source lines as the reader would compare them: list numbers shown as N, indentation relative to the enclosing list item,
 * and a task box shown as [ ]. Two blocks with the same text differ only in such details, so a number never counts as a change.
 */
const blockSourceText = new WeakMap<MarkdownBlock, string>();
/** The lines of the document a block was parsed from, for the old and new source of a note. */
const blockDocument = new WeakMap<MarkdownBlock, readonly string[]>();
/** The numbers of an ordered list's own items, which are compared only when nothing else in the list changed. */
const listNumbers = new WeakMap<MarkdownBlock, string>();
/** Lists marked only for their numbers. */
const numberOnlyLists = new WeakSet<MarkdownBlock>();
/** The blocks inside a numbered list, old side, whose equal blocks pair their parts one to one. */
const inNumberedList = new WeakSet<MarkdownBlock>();
/** Old line to new line for each surviving non-blank context line, kept per span list. */
const contextAnchors = new WeakMap<readonly DiffSpan[], Map<number, number>>();
interface DiffSpan { oldStart: number; oldEnd: number; newStart: number; newEnd: number; oldLines: string[]; newLines: string[]; }

/** Parse and align two complete Markdown documents using only Git's existing line diff. */
export function makeMarkdownPreview(oldText: string | null, newText: string | null, kinds: readonly string[], lines: readonly string[]): MarkdownPreview {
  const sides = [oldText, newText].filter((side): side is string => side !== null);
  const encoder = new TextEncoder();
  if (sides.some((side) => encoder.encode(side).byteLength > MAX_MARKDOWN_BYTES)) return empty("Markdown preview exceeds the 1 MiB per side limit.");
  if (sides.some((side) => lineCount(side) > MAX_MARKDOWN_LINES)) return empty("Markdown preview exceeds the 10,000 line per side limit.");
  if (kinds.length !== lines.length) return empty("Markdown preview could not match the source diff.");
  if (!lineStreamMatches(oldText, newText, kinds, lines)) return empty("Markdown preview could not match the source diff.");

  const spans = diffSpans(kinds, lines);
  contextAnchors.set(spans, anchorLines(kinds, lines));
  const parser = new MarkdownIt({ html: false, linkify: false, typographer: false, breaks: false });
  // Keep unsafe link and image labels parseable; the model never returns a URL-bearing property to the view.
  parser.validateLink = () => true;
  let oldBlocks: Parsed[], newBlocks: Parsed[];
  try {
    oldBlocks = parseDocument(parser, oldText, "old", spans, false);
    newBlocks = parseDocument(parser, newText, "new", spans, oldText === null);
  } catch {
    return empty("Markdown preview could not parse this document.");
  }
  const matched = matchBlocks(oldBlocks, newBlocks, spans);
  const root = assemble(oldBlocks, newBlocks, matched, spans);
  addResiduals(root, oldBlocks, newBlocks, spans);
  if (oldText !== null && newText !== null && oldText.endsWith("\n") !== newText.endsWith("\n")) addEndingDifference(root, oldText, newText);
  const changes = collectChanges(root);
  applyChangeIds(root, new Set(changes.map((change) => change.id)));
  if (countNodes(root) > MAX_MARKDOWN_NODES) return empty("Markdown preview exceeds the 10,000 node limit.");
  return { root, changes, reason: null };
}

function lineStreamMatches(oldText: string | null, newText: string | null, kinds: readonly string[], lines: readonly string[]): boolean {
  const oldLines: string[] = [], newLines: string[] = [];
  for (let index = 0; index < kinds.length; index++) {
    const kind = kinds[index];
    if (kind === "-" || kind === " ") oldLines.push(lines[index]);
    if (kind === "+" || kind === " ") newLines.push(lines[index]);
    if (kind !== "-" && kind !== "+" && kind !== " " && kind !== "\\") return false;
  }
  const sourceLines = (source: string | null) => source === null || source === "" ? [] : source.split("\n").filter((_, index, all) => !(index === all.length - 1 && all[index] === ""));
  const same = (left: readonly string[], right: readonly string[]) => left.length === right.length && left.every((line, index) => line === right[index]);
  return same(oldLines, sourceLines(oldText)) && same(newLines, sourceLines(newText));
}

function empty(reason: string): MarkdownPreview { return { root: [], changes: [], reason }; }
function applyChangeIds(blocks: readonly MarkdownBlock[], stops: ReadonlySet<string>): void {
  for (const block of blocks) {
    block.changeId = stops.has(block.id) ? block.id : null;
    applyChangeIds(block.children, stops);
  }
}
function lineCount(value: string): number { return value === "" ? 0 : value.split("\n").length - (value.endsWith("\n") ? 1 : 0); }

function anchorLines(kinds: readonly string[], lines: readonly string[]): Map<number, number> {
  const anchors = new Map<number, number>();
  let oldLine = 0, newLine = 0;
  for (let i = 0; i < kinds.length; i++) {
    if (kinds[i] === " ") { if (lines[i].trim() !== "") anchors.set(oldLine, newLine); oldLine++; newLine++; }
    else if (kinds[i] === "-") oldLine++;
    else if (kinds[i] === "+") newLine++;
  }
  return anchors;
}

/** Walk the Git line-kind stream once, retaining unchanged context as anchors and changed ranges on both sides. */
function diffSpans(kinds: readonly string[], lines: readonly string[]): DiffSpan[] {
  const result: DiffSpan[] = [];
  let oldLine = 0, newLine = 0, current: DiffSpan | null = null;
  const finish = () => { if (current) { result.push(current); current = null; } };
  for (let i = 0; i < kinds.length; i++) {
    const kind = kinds[i];
    if (kind === " ") finish();
    if (kind === "-" || kind === "+") current ??= { oldStart: oldLine, oldEnd: oldLine, newStart: newLine, newEnd: newLine, oldLines: [], newLines: [] };
    if (kind === "-") { oldLine++; if (current) { current.oldEnd = oldLine; current.oldLines.push(lines[i]); } }
    else if (kind === "+") { newLine++; if (current) { current.newEnd = newLine; current.newLines.push(lines[i]); } }
    else if (kind === " ") { oldLine++; newLine++; }
    else { // Git also uses a backslash marker for the final-newline note; it is not a source line.
      void lines[i];
    }
  }
  finish();
  return result;
}

function parseDocument(parser: MarkdownItParser, source: string | null, side: "old" | "new", spans: readonly DiffSpan[], wholeFileAdded: boolean): Parsed[] {
  if (source === null) return [];
  const tokens = parser.parse(source, {});
  const sourceLines = source.split("\n");
  const lineInfo = listLineInfo(tokens, sourceLines);
  const comparable = (from: number, to: number): string => comparableLines(sourceLines, lineInfo, from, to);
  /** A block ends at its last non-blank line, so a blank separator that changes with its neighbor never touches it. */
  const trimmed = (map: [number, number] | null | undefined): [number, number] | undefined => {
    if (!map) return undefined;
    let end = map[1];
    while (end > map[0] + 1 && (sourceLines[end - 1] ?? "").trim() === "") end--;
    return [map[0], end];
  };
  const roots: Parsed[] = [];
  let serial = 0;
  const parseRange = (from: number, to: number, enclosingRange?: [number, number]): Parsed[] => {
    const output: Parsed[] = [];
    for (let i = from; i < to; i++) {
      const token = tokens[i];
      if (token.nesting === -1) continue;
      if (token.type === "thead_open" || token.type === "tbody_open") {
        const close = findClose(tokens, i, to);
        if (close >= 0) {
          output.push(...parseRange(i + 1, close, token.map ?? enclosingRange));
          i = close;
        }
        continue;
      }
      if (token.nesting === 1) {
        const close = findClose(tokens, i, to);
        if (close < 0) continue;
        const range = trimmed(token.map) ?? trimmed(childRange(tokens, i + 1, close)) ?? enclosingRange;
        const kind = blockKind(token.type);
        // Inline paragraph/heading groups are retained as inlines, with source line ranges intact.
        const inlineAt = ["paragraph", "heading", "table-cell"].includes(kind) ? findInline(tokens, i + 1, close) : -1;
        const children = inlineAt >= 0 ? [] : parseRange(i + 1, close, range);
        const childToken = inlineAt >= 0 ? tokens[inlineAt] : undefined;
        const change = changedKind(side, range ?? undefined, spans, wholeFileAdded);
        const block: MarkdownBlock = {
          id: `${side}-${range?.[0] ?? 0}-${serial++}`, side, kind,
          start: range?.[0] ?? null, end: range?.[1] ?? null,
          oldStart: side === "old" ? range?.[0] ?? null : null, oldEnd: side === "old" ? range?.[1] ?? null : null,
          newStart: side === "new" ? range?.[0] ?? null : null, newEnd: side === "new" ? range?.[1] ?? null : null, change, changeId: null,
          children: children.map((item) => item.block),
          inlines: childToken ? inlineNodes(childToken, change) : [],
          ...(kind === "heading" ? { level: Number(token.tag.slice(1)) || 1 } : {}),
          ...(kind === "list" ? { ordered: token.type === "ordered_list_open" } : {}),
          ...(kind === "list" && token.type === "ordered_list_open" ? { numberStart: listStart(token) } : {}),
          ...(kind === "table-cell" ? { headerCell: token.tag === "th" } : {}),
        };
        if (kind === "list" && block.numberStart !== undefined) block.children.forEach((item, index) => { if (item.kind === "list-item") item.number = block.numberStart! + index; });
        if (kind === "code") block.text = innerCode(tokens, i, close);
        // The separator lines after a numbered item are not part of what it says, so the last item of a quoted list reads like itself elsewhere.
        let textEnd = range?.[1] ?? 0;
        if (range && kind === "list-item" && /^[\s>]*\d+[.)]/.test(sourceLines[range[0]] ?? "")) while (textEnd > range[0] + 1 && !(sourceLines[textEnd - 1] ?? "").replace(/[\s>]/g, "")) textEnd--;
        if (range && kind !== "table-cell") { blockSourceText.set(block, comparable(range[0], textEnd)); blockDocument.set(block, sourceLines); }
        if (kind === "list" && block.ordered) listNumbers.set(block, children.map((item) => item.block.start === null ? "" : /^[\s>]*(\d+)/.exec(sourceLines[item.block.start])?.[1] ?? "").join(","));
        if (kind === "list-item") {
          const itemSource = source.split("\n").slice(range?.[0] ?? 0, range?.[1] ?? 0).join("\n");
          const task = itemSource.split("\n", 1)[0].match(/^\s*(?:[-+*]|\d+\.)\s+\[([ xX])\]\s+/) ?? firstInlineText(block.children).match(/^\[([ xX])\]\s+/);
          if (task) { block.checked = task[1].toLowerCase() === "x"; block.children = trimTaskInlines(block.children); }
        }
        output.push({ block });
        i = close;
      } else if (token.type === "fence" || token.type === "code_block" || token.type === "hr") {
        const range = trimmed(token.map);
        const kind = token.type === "hr" ? "other" : "code";
        const change = changedKind(side, range ?? undefined, spans, wholeFileAdded);
        const block: MarkdownBlock = { id: `${side}-${range?.[0] ?? 0}-${serial++}`, side, kind, start: range?.[0] ?? null, end: range?.[1] ?? null, oldStart: side === "old" ? range?.[0] ?? null : null, oldEnd: side === "old" ? range?.[1] ?? null : null, newStart: side === "new" ? range?.[0] ?? null : null, newEnd: side === "new" ? range?.[1] ?? null : null, change, changeId: null, children: [], inlines: [], ...(kind === "code" ? { text: token.content.replace(/\n$/, "") } : {}) };
        if (range) { blockSourceText.set(block, comparable(range[0], range[1])); blockDocument.set(block, sourceLines); }
        output.push({ block });
      }
    }
    return output;
  };
  roots.push(...parseRange(0, tokens.length));
  return roots;
}

interface ItemLine { parent: number; ordered: boolean; }
interface ListLineInfo { column: number[]; first: Map<number, ItemLine>; }
const ITEM_FIRST_LINE = /^(\s*(?:>\s*)*)(\d+[.)]|[-+*])( *)/;
/** For every line, the text column where its innermost list item's content starts, and for the first line of every item, the column of its parent's content. */
function listLineInfo(tokens: readonly Token[], lines: readonly string[]): ListLineInfo {
  const column = new Array<number>(lines.length).fill(0), first = new Map<number, ItemLine>();
  for (const token of tokens) {
    if (token.type !== "list_item_open" || !token.map) continue;
    const [from, to] = token.map;
    const match = ITEM_FIRST_LINE.exec(lines[from] ?? "");
    if (!match) continue;
    first.set(from, { parent: column[from] ?? 0, ordered: /^\d/.test(match[2]) });
    const width = match[1].replace(/>/g, "").length + match[2].length + (match[3].length >= 1 && match[3].length <= 4 ? match[3].length : 1);
    for (let line = from; line < to && line < lines.length; line++) column[line] = width;
  }
  return { column, first };
}
/**
 * A block's source lines in a form that ignores only what a list number explains: the number itself, the task box a task shows
 * as its state, and the indentation that moves with the item's text column. Everything else, a tab, a space that is not that
 * column, the spaces between quote signs, stays in the text, so a difference outside the numbers is still a difference.
 */
function comparableLines(lines: readonly string[], info: ListLineInfo, from: number, to: number): string {
  const result: string[] = [];
  for (let line = from; line < to; line++) {
    const raw = lines[line] ?? "";
    const lead = LEAD.exec(raw)![0];
    let rest = raw.slice(lead.length);
    const item = info.first.get(line);
    if (item) {
      if (item.ordered) rest = rest.replace(/^\d+/, "N");
      // The box is set aside only where the model shows a task state: a box followed by text.
      rest = rest.replace(/^((?:N|[-+*])[.)]?\s+)\[[ xX]\](?=\s+\S)/, "$1[ ]");
    }
    // A tab or a non-breaking space is never explained by a column.
    if (/[^ >]/.test(lead)) { result.push(`${lead}${rest}`); continue; }
    const runs = lead.split(">"), depth = runs.length - 1, spaces = lead.length - depth;
    const column = item ? item.parent : info.column[line] ?? 0;
    // A line without any space stays one form whatever the column; a line with spaces, even without text, is compared by its indentation.
    const indent = rest === "" && spaces === 0 ? "none" : spaces - column;
    // Where the spaces sit around the quote signs always counts.
    const gaps = depth > 0 ? runs.map((run) => run.length > 0 ? "1" : "0").join("") : "";
    result.push(`${">".repeat(depth)}${gaps}:${indent}:${rest}`);
  }
  return result.join("\n");
}
const LEAD = /^(?:\s*>)*\s*/;

/** The first number of an ordered list, checked to be a plain integer (Markdown allows nine digits) before it reaches the view. */
function listStart(token: Token): number {
  const value = Number(token.attrGet("start") ?? 1);
  return Number.isSafeInteger(value) && value >= 0 && value <= 999_999_999 ? value : 1;
}

function findClose(tokens: Token[], open: number, end: number): number {
  let depth = 0;
  for (let i = open; i < end; i++) {
    if (tokens[i].type === tokens[open].type) depth++;
    if (tokens[i].type === tokens[open].type.replace(/_open$/, "_close") && --depth === 0) return i;
  }
  return -1;
}
function findInline(tokens: Token[], from: number, to: number): number { for (let i = from; i < to; i++) if (tokens[i].type === "inline") return i; return -1; }
function childRange(tokens: Token[], from: number, to: number): [number, number] | undefined {
  const maps = tokens.slice(from, to).flatMap((token) => token.map ? [token.map] : []);
  return maps.length ? [Math.min(...maps.map((map) => map[0])), Math.max(...maps.map((map) => map[1]))] : undefined;
}
function innerCode(tokens: Token[], open: number, close: number): string { return tokens.slice(open + 1, close).map((token) => token.content).join("").replace(/\n$/, ""); }
function blockKind(type: string): MarkdownBlockKind {
  if (type.startsWith("heading")) return "heading";
  if (type === "paragraph_open") return "paragraph";
  if (type === "blockquote_open") return "quote";
  if (type === "bullet_list_open" || type === "ordered_list_open") return "list";
  if (type === "list_item_open") return "list-item";
  if (type === "table_open") return "table";
  if (type === "tr_open") return "table-row";
  if (type === "th_open" || type === "td_open") return "table-cell";
  if (type === "code_block" || type === "fence") return "code";
  return "other";
}
function changedKind(side: "old" | "new", range: [number, number] | undefined, spans: readonly DiffSpan[], wholeFileAdded = false): MarkdownChangeKind | null {
  if (!range) return null;
  const hit = spans.some((span) => side === "old" ? span.oldEnd > span.oldStart && span.oldStart < range[1] && span.oldEnd > range[0] : span.newEnd > span.newStart && span.newStart < range[1] && span.newEnd > range[0]);
  if (!hit) return null;
  return side === "old" ? "removed" : wholeFileAdded ? "added" : "changed";
}

function inlineNodes(token: Token, parentChange: MarkdownChangeKind | null): MarkdownInline[] {
  const result: MarkdownInline[] = [];
  const stack: { kind: MarkdownInline["kind"]; children: MarkdownInline[]; href?: string }[] = [];
  const target = () => stack.at(-1)?.children ?? result;
  const add = (node: MarkdownInline) => target().push(node);
  for (const child of token.children ?? []) {
    const type = child.type;
    if (type === "em_open" || type === "strong_open" || type === "link_open") {
      stack.push({ kind: type === "em_open" ? "em" : type === "strong_open" ? "strong" : "link", children: [], href: type === "link_open" ? String(child.attrGet("href") ?? "") : undefined });
    } else if (type === "em_close" || type === "strong_close" || type === "link_close") {
      const part = stack.pop();
      if (part) add({ kind: part.kind, text: part.children.map(inlineText).join(""), change: null, children: part.children, ...(part.href ? { destinationExcerpt: `destination: ${part.href}` } : {}) });
    } else if (type === "code_inline") add({ kind: "code", text: child.content, change: parentChange });
    else if (type === "image") add({ kind: "image-placeholder", text: child.children?.map((part) => part.content).join("") || child.content || "Image", change: parentChange });
    else if (type === "softbreak" || type === "hardbreak") add({ kind: "break", text: "\n", change: parentChange });
    else if (type === "text" || type === "html_inline") add({ kind: "text", text: child.content, change: parentChange });
  }
  return result;
}
function linkDestinations(nodes: readonly MarkdownInline[]): string { return linkNodes(nodes).map((link) => link.destinationExcerpt).join("\u0000"); }
function inlineText(node: MarkdownInline): string { return node.children ? node.children.map(inlineText).join("") : node.text; }
function markSeparators(nodes: readonly MarkdownInline[]): MarkdownInline[] {
  return nodes.map((node, index) => {
    const previous = nodes[index - 1];
    const previousText = previous ? inlineText(previous) : "";
    const currentText = inlineText(node);
    const separate = previous?.change === "removed" && node.change === "added"
      && /[\p{L}\p{N}_,.!?;:]$/u.test(previousText) && /^[\p{L}\p{N}_]/u.test(currentText);
    return { ...node, ...(separate ? { separatorBefore: true } : {}), children: node.children ? markSeparators(node.children) : undefined };
  });
}
function trimTaskMarker(nodes: readonly MarkdownInline[]): MarkdownInline[] {
  if (!nodes.length) return [];
  const first = nodes[0];
  return [{ ...first, text: first.text.replace(/^\[[ xX]\]\s+/, "") }, ...nodes.slice(1)];
}
function keepSource(from: MarkdownBlock, to: MarkdownBlock): MarkdownBlock {
  const text = blockSourceText.get(from), document = blockDocument.get(from), numbers = listNumbers.get(from);
  if (text !== undefined) blockSourceText.set(to, text);
  if (document) blockDocument.set(to, document);
  if (numbers !== undefined) listNumbers.set(to, numbers);
  return to;
}
function firstInlineText(blocks: readonly MarkdownBlock[]): string { for (const block of blocks) { if (block.inlines.length) return block.inlines.map(inlineText).join(""); const nested = firstInlineText(block.children); if (nested) return nested; } return ""; }
function trimTaskInlines(blocks: readonly MarkdownBlock[]): MarkdownBlock[] {
  let trimmed = false;
  const visit = (block: MarkdownBlock): MarkdownBlock => {
    if (!trimmed && block.inlines.length) { trimmed = true; return keepSource(block, { ...block, inlines: trimTaskMarker(block.inlines) }); }
    return keepSource(block, { ...block, children: block.children.map(visit) });
  };
  return blocks.map(visit);
}
function fingerprintOf(block: MarkdownBlock): string { return `${block.kind}:${block.level ?? ""}:${block.text ?? block.inlines.map(inlineText).join("").trim().replace(/\s+/g, " ")}`; }

/** Leaf blocks (a row counts as one) that are paired when they are the only changed block of their kind in a gap, however little text they share. */
function isLeafKind(block: MarkdownBlock): boolean { return block.kind === "paragraph" || block.kind === "heading" || block.kind === "table-cell" || block.kind === "table-row"; }

/**
 * Pair blocks that contain the same surviving non-blank context line, when each side has a unique owner for it. Blank lines never
 * anchor. A paragraph split in two, or two blocks sharing one context line, has no unique owner and falls back to gap matching.
 */
function pairByContext(oldBlocks: readonly Parsed[], newBlocks: readonly Parsed[], pairs: Map<Parsed, Parsed>, available: Set<Parsed>, anchors: Map<number, number>, numbered: boolean): void {
  const owner = new Map<number, Parsed>();
  for (const fresh of newBlocks) {
    if (!available.has(fresh) || fresh.block.start === null || fresh.block.end === null) continue;
    for (let line = fresh.block.start; line < fresh.block.end; line++) owner.set(line, fresh);
  }
  const targets = new Map<Parsed, Set<Parsed>>(), sources = new Map<Parsed, Set<Parsed>>();
  for (const old of oldBlocks) {
    if (pairs.has(old) || old.block.start === null || old.block.end === null) continue;
    for (let line = old.block.start; line < old.block.end; line++) {
      const mapped = anchors.get(line);
      // Between numbered items a separator (only `>` and spaces) and a line that only opens or closes a code fence say nothing about the item and pair nothing.
      if (numbered && /^[\s>]*(?:(?:`{3,}|~{3,})[^`]*)?$/.test(blockDocument.get(old.block)?.[line] ?? "")) continue;
      const fresh = mapped === undefined ? undefined : owner.get(mapped);
      if (!fresh) continue;
      (targets.get(old) ?? targets.set(old, new Set()).get(old)!).add(fresh);
      (sources.get(fresh) ?? sources.set(fresh, new Set()).get(fresh)!).add(old);
    }
  }
  for (const [old, fresh] of targets) {
    if (fresh.size !== 1) continue;
    const [only] = fresh;
    if (sources.get(only)?.size === 1 && compatible(old.block, only.block)) { pairs.set(old, only); available.delete(only); }
  }
}

/** The order-preserving pairing of two short lists that maximizes the total match score, for items that correspond despite unrelated neighbors. */
function monotonePairs(oldItems: readonly Parsed[], newItems: readonly Parsed[], minScore: number, scoreOf: (old: Parsed, fresh: Parsed) => number = (old, fresh) => matchScore(old.block, fresh.block)): [Parsed, Parsed][] {
  if (oldItems.length * newItems.length > 40_000) return [];
  const score = oldItems.map((old) => newItems.map((fresh) => { const value = scoreOf(old, fresh); return value >= minScore ? value : 0; }));
  const columns = newItems.length + 1;
  const best = new Float64Array((oldItems.length + 1) * columns);
  for (let i = oldItems.length - 1; i >= 0; i--) for (let j = newItems.length - 1; j >= 0; j--) {
    best[i * columns + j] = Math.max(best[(i + 1) * columns + j], best[i * columns + j + 1], score[i][j] > 0 ? score[i][j] + best[(i + 1) * columns + j + 1] : 0);
  }
  const result: [Parsed, Parsed][] = [];
  let i = 0, j = 0;
  while (i < oldItems.length && j < newItems.length) {
    if (score[i][j] > 0 && best[i * columns + j] === score[i][j] + best[(i + 1) * columns + j + 1]) { result.push([oldItems[i], newItems[j]]); i++; j++; }
    else if (best[i * columns + j] === best[(i + 1) * columns + j]) i++;
    else j++;
  }
  return result;
}

/** The pairs as places in both lists, in order, between two sentinels: what lies between two of them is one section. Pairs never cross. */
function pairBounds(oldItems: readonly Parsed[], newItems: readonly Parsed[], pairs: ReadonlyMap<Parsed, Parsed>): [number, number][] {
  const newIndex = new Map(newItems.map((item, index) => [item, index]));
  const places = oldItems.flatMap((old, index) => pairs.has(old) ? [[index, newIndex.get(pairs.get(old)!)!] as [number, number]] : []);
  return [[-1, -1], ...places, [oldItems.length, newItems.length]];
}

/**
 * For the items of two numbered lists, or the parts of two paired numbered items, pair those that read the same (numbers set aside) in order,
 * between the pairs made from context, as many as possible. Blank lines keep the old and the new item of each Git gap apart, so position
 * alone cannot tell which correspond. Returns the section of every block, counted in pairs before it: what is left over is paired only
 * inside its section, so no pairing crosses another. For items it returns null when none was paired, which leaves Git's gaps in charge.
 */
function pairEqualItems(oldItems: readonly Parsed[], newItems: readonly Parsed[], pairs: Map<Parsed, Parsed>, available: Set<Parsed>, parts: boolean): Map<Parsed, number> | null {
  const bounds = pairBounds(oldItems, newItems, pairs);
  const equal = (old: Parsed, fresh: Parsed) => blockSourceText.get(old.block) !== undefined && blockSourceText.get(old.block) === blockSourceText.get(fresh.block) ? 1 : 0;
  let added = false;
  for (let part = 1; part < bounds.length; part++) {
    const left = oldItems.slice(bounds[part - 1][0] + 1, bounds[part][0]).filter((item) => !pairs.has(item));
    const right = newItems.slice(bounds[part - 1][1] + 1, bounds[part][1]).filter((item) => available.has(item));
    // Blocks equal from both ends go first, so a long list with one change needs no table.
    let head = 0, tail = 0;
    while (head < left.length && head < right.length && equal(left[head], right[head])) head++;
    while (tail < left.length - head && tail < right.length - head && equal(left[left.length - 1 - tail], right[right.length - 1 - tail])) tail++;
    const found: [Parsed, Parsed][] = [
      ...left.slice(0, head).map((old, index) => [old, right[index]] as [Parsed, Parsed]),
      ...left.slice(left.length - tail).map((old, index) => [old, right[right.length - tail + index]] as [Parsed, Parsed]),
      ...monotonePairs(left.slice(head, left.length - tail), right.slice(head, right.length - tail), 1, equal),
    ];
    for (const [old, fresh] of found) { pairs.set(old, fresh); available.delete(fresh); added = true; }
  }
  if (!added && !parts) return null;
  const sections = new Map<Parsed, number>();
  const pairedNew = new Set(pairs.values());
  let before = 0;
  for (const item of oldItems) { sections.set(item, before); if (pairs.has(item)) before++; }
  before = 0;
  for (const item of newItems) { sections.set(item, before); if (pairedNew.has(item)) before++; }
  return sections;
}

/** Pair blocks sharing a surviving context line, then the remaining changed blocks inside each gap. The items of numbered lists are also paired by what they say. */
function matchBlocks(oldBlocks: readonly Parsed[], newBlocks: readonly Parsed[], spans: readonly DiffSpan[], numbered: "items" | "parts" | null = null): Map<Parsed, Parsed> {
  const pairs = new Map<Parsed, Parsed>();
  const available = new Set(newBlocks);
  pairByContext(oldBlocks, newBlocks, pairs, available, contextAnchors.get(spans) ?? new Map(), numbered !== null);
  const sections = numbered ? pairEqualItems(oldBlocks, newBlocks, pairs, available, numbered === "parts") : null;
  const gapOf = (item: Parsed, side: "old" | "new") => sections ? String(sections.get(item)) : overlappingGapKey(item.block, side, spans);
  const oldGaps = new Map<string, Parsed[]>(), newGaps = new Map<string, Parsed[]>();
  for (const item of oldBlocks) {
    if (!item.block.change || pairs.has(item)) continue;
    const gap = gapOf(item, "old");
    if (gap !== null) pushGroup(oldGaps, gap, item);
  }
  for (const item of newBlocks) {
    if (!item.block.change || !available.has(item)) continue;
    const gap = gapOf(item, "new");
    if (gap !== null) pushGroup(newGaps, gap, item);
  }
  const tentative: { old: Parsed; fresh: Parsed }[] = [];
  for (const [gap, oldGapItems] of oldGaps) {
    const oldByKind = groupCompatible(oldGapItems), newByKind = groupCompatible(newGaps.get(gap) ?? []);
    for (const [kind, oldItems] of oldByKind) {
      const newItems = newByKind.get(kind) ?? [];
      if (!oldItems.length || !newItems.length) continue;
      if (oldItems.length === 1 && newItems.length === 1) {
        const score = matchScore(oldItems[0].block, newItems[0].block);
        // A lone rewritten paragraph, heading or cell is one stop however little text it keeps.
        if (score >= 0.3 || isLeafKind(oldItems[0].block)) tentative.push({ old: oldItems[0], fresh: newItems[0] });
      } else if (oldItems.length === 1 || newItems.length === 1) {
        const fixed = oldItems.length === 1 ? oldItems[0] : newItems[0];
        const changing = oldItems.length === 1 ? newItems : oldItems;
        let best: Parsed | null = null, bestScore = -1, tied = false;
        for (const candidate of changing) {
          const score = oldItems.length === 1 ? matchScore(fixed.block, candidate.block) : matchScore(candidate.block, fixed.block);
          if (score > bestScore) { best = candidate; bestScore = score; tied = false; }
          else if (score === bestScore) tied = true;
        }
        if (best && !tied && bestScore >= 0.3) {
          const old = oldItems.length === 1 ? fixed : best;
          const fresh = oldItems.length === 1 ? best : fixed;
          tentative.push({ old, fresh });
        }
      } else if (oldItems[0].block.kind === "list-item" || oldItems[0].block.kind === "table-row" || numbered === "parts") {
        // Items that correspond keep their pairing next to unrelated additions or removals in the same gap.
        for (const [old, fresh] of monotonePairs(oldItems, newItems, 0.5)) tentative.push({ old, fresh });
      }
    }
  }
  for (const candidate of tentative) {
    if (pairs.has(candidate.old) || !available.has(candidate.fresh)) continue;
    pairs.set(candidate.old, candidate.fresh);
    available.delete(candidate.fresh);
  }
  if (numbered === "parts") {
    // Position decides only at the end: as many old as new parts left between two pairs correspond in order, so a rewritten paragraph stays one change.
    const bounds = pairBounds(oldBlocks, newBlocks, pairs);
    for (let part = 1; part < bounds.length; part++) {
      const left = oldBlocks.slice(bounds[part - 1][0] + 1, bounds[part][0]).filter((item) => !pairs.has(item) && item.block.change !== null);
      const right = newBlocks.slice(bounds[part - 1][1] + 1, bounds[part][1]).filter((item) => available.has(item) && item.block.change !== null);
      if (left.length === right.length && left.every((item, index) => compatible(item.block, right[index].block))) left.forEach((item, index) => { pairs.set(item, right[index]); available.delete(right[index]); });
    }
  }
  const strayOld = numbered ? oldBlocks.filter((item) => !pairs.has(item) && item.block.change === null) : [];
  const strayNew = numbered ? newBlocks.filter((item) => available.has(item) && item.block.change === null) : [];
  if (strayOld.length || strayNew.length) {
    // A block that Git did not flag, whose lines now belong to a block that went to an equal one, would vanish, so it is shown as removed or added. A block whose text is drawn elsewhere is left alone.
    const anchors = contextAnchors.get(spans) ?? new Map<number, number>();
    const lost = (item: Parsed, others: readonly Parsed[], map: ReadonlyMap<number, number>, taken: (other: Parsed) => boolean) => {
      for (let line = item.block.start ?? 0; line < (item.block.end ?? 0); line++) {
        const at = map.get(line), holder = at === undefined ? undefined : others.find((other) => other.block.start !== null && other.block.end !== null && other.block.start <= at && at < other.block.end);
        if (holder) return taken(holder);
      }
      return false;
    };
    const pairedNew = new Set(pairs.values());
    for (const item of strayOld) if (lost(item, newBlocks, anchors, (holder) => pairedNew.has(holder))) item.block = markWhole(item.block, "removed");
    const back = new Map([...anchors].map(([old, fresh]) => [fresh, old]));
    for (const item of strayNew) if (lost(item, oldBlocks, back, (holder) => pairs.has(holder))) item.block = markWhole(item.block, "added");
  }
  return pairs;
}
function markWhole(block: MarkdownBlock, change: MarkdownChangeKind): MarkdownBlock {
  const mark = (nodes: readonly MarkdownInline[]): MarkdownInline[] => nodes.map((node) => node.children ? { ...node, children: mark(node.children) } : { ...node, change });
  return keepSource(block, { ...block, change, children: block.children.map((child) => markWhole(child, change)), inlines: mark(block.inlines) });
}
function pushGroup(groups: Map<string, Parsed[]>, key: string, item: Parsed): void {
  const group = groups.get(key);
  if (group) group.push(item); else groups.set(key, [item]);
}
function overlappingGapKey(block: MarkdownBlock, side: "old" | "new", spans: readonly DiffSpan[]): string | null {
  if (block.start === null || block.end === null) return null;
  const startOf = (span: DiffSpan) => side === "old" ? span.oldStart : span.newStart;
  const endOf = (span: DiffSpan) => side === "old" ? span.oldEnd : span.newEnd;
  let low = 0, high = spans.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (endOf(spans[middle]) < block.start) low = middle + 1;
    else high = middle;
  }
  const matches: number[] = [];
  for (let index = low; index < spans.length && startOf(spans[index]) <= block.end; index++) {
    if (inRange(block, startOf(spans[index]), endOf(spans[index]))) matches.push(index);
  }
  return matches.length ? matches.join(",") : null;
}
function groupCompatible(blocks: readonly Parsed[]): Map<string, Parsed[]> {
  const groups = new Map<string, Parsed[]>();
  for (const item of blocks) {
    const key = `${item.block.kind}:${item.block.kind === "heading" ? item.block.level : ""}`;
    const group = groups.get(key);
    if (group) group.push(item); else groups.set(key, [item]);
  }
  return groups;
}
function inRange(block: MarkdownBlock, start: number, end: number): boolean { return block.start !== null && block.end !== null && (start === end ? block.start <= start && start < block.end : block.start < end && block.end > start); }
function compatible(a: MarkdownBlock, b: MarkdownBlock): boolean { return a.kind === b.kind && (a.kind !== "heading" || a.level === b.level); }
/** Share of the words two blocks have in common. Blocks are also scored without their nested lists, so editing a list item while it gains or loses children still pairs it (and the list holding it). */
function matchScore(a: MarkdownBlock, b: MarkdownBlock): number {
  const words = (block: MarkdownBlock, nested: boolean): string[] => {
    const own = (block.text ?? block.inlines.map(inlineText).join(""));
    return [...own.matchAll(/[\p{L}\p{N}_]+/gu)].map((match) => match[0].toLocaleLowerCase()).concat(block.children.filter((child) => nested || child.kind !== "list").flatMap((child) => words(child, nested)));
  };
  const overlap = (nested: boolean): number => {
    const left = words(a, nested), right = words(b, nested);
    if (!left.length || !right.length) return 0;
    const remaining = new Map<string, number>();
    for (const word of left) remaining.set(word, (remaining.get(word) ?? 0) + 1);
    let common = 0;
    for (const word of right) { const count = remaining.get(word) ?? 0; if (count) { common++; remaining.set(word, count - 1); } }
    return common / Math.max(left.length, right.length);
  };
  return Math.max(overlap(true), overlap(false));
}

/** Preserve changed source the parser cannot render, such as a removed blank line or a reference definition. */
function addResiduals(root: MarkdownBlock[], oldBlocks: readonly Parsed[], newBlocks: readonly Parsed[], spans: readonly DiffSpan[]): void {
  for (const [index, span] of spans.entries()) {
    const oldCovered = oldBlocks.some((item) => inRange(item.block, span.oldStart, span.oldEnd));
    const newCovered = newBlocks.some((item) => inRange(item.block, span.newStart, span.newEnd));
    const oldMissing = span.oldEnd > span.oldStart && !oldCovered;
    const newMissing = span.newEnd > span.newStart && !newCovered;
    if (!oldMissing && !newMissing) continue;
    // A line of only spaces or tabs is spelled out, so a reader can tell the two kinds apart.
    const visible = (lines: readonly string[]) => lines.map((line) => line !== "" && line.trim() === "" ? noteLine(line, 0) : line).join("\n");
    const oldText = visible(span.oldLines), newText = visible(span.newLines);
    const removed = span.oldEnd > span.oldStart;
    const added = span.newEnd > span.newStart;
    const start = added ? span.newStart : span.oldStart;
    const end = added ? span.newEnd : span.oldEnd;
    const block: MarkdownBlock = {
      id: `residual-${index}-${span.oldStart}-${span.newStart}`, side: removed && added ? "both" : removed ? "old" : "new", kind: "other",
      start, end, oldStart: removed ? span.oldStart : null, oldEnd: removed ? span.oldEnd : null,
      newStart: added ? span.newStart : null, newEnd: added ? span.newEnd : null,
      change: removed && added ? "changed" : removed ? "removed" : "added", children: [],
      changeId: null,
      inlines: [
        ...(removed ? [{ kind: "source-excerpt" as const, text: oldText || "(blank source line)", change: "removed" as const }] : []),
        ...(added ? [{ kind: "source-excerpt" as const, text: newText || "(blank source line)", change: "added" as const }] : []),
      ],
      sourceExcerpt: [removed && `old: ${oldText || "(blank source line)"}`, added && `new: ${newText || "(blank source line)"}`].filter(Boolean).join("; "),
    };
    let at = root.findIndex((candidate) => added ? candidate.newStart !== null && candidate.newStart >= span.newStart : candidate.oldStart !== null && candidate.oldStart >= span.oldStart);
    if (at < 0) at = root.length;
    root.splice(at, 0, block);
  }
}
/** Whether a passage is the last of the old or of the new file, the only passages whose last line can have lost or gained the final newline. */
function endsFile(block: MarkdownBlock, oldText: string, newText: string): boolean {
  return (block.oldEnd !== null && block.oldEnd >= lineCount(oldText)) || (block.newEnd !== null && block.newEnd >= lineCount(newText));
}
function addEndingDifference(root: MarkdownBlock[], oldText: string, newText: string): void {
  const excerptText = `old ending: ${oldText.endsWith("\n") ? "final newline" : "no final newline"}; new ending: ${newText.endsWith("\n") ? "final newline" : "no final newline"}`;
  let index = -1;
  for (let i = root.length - 1; i >= 0; i--) if (hasChange(root[i])) { index = i; break; }
  // When only added or removed passages come last, the paragraph before them is the one whose last line lost or gained the newline.
  if (index >= 0 && root[index].side !== "both") {
    let before = index;
    while (before >= 0 && root[before].side !== "both") before--;
    if (before >= 0 && before < index && hasChange(root[before]) && root.slice(before + 1).every((block) => block.side !== "both") && endsFile(root[before], oldText, newText)) index = before;
  }
  // The note goes with the last changed passage only where the view draws a passage's own text; a list, quote, table or code block does not, so it gets its own block.
  if (index >= 0 && ["paragraph", "heading", "other"].includes(root[index].kind)) {
    root[index] = { ...root[index], sourceExcerpt: [root[index].sourceExcerpt, excerptText].filter(Boolean).join("; "), inlines: [...root[index].inlines, { kind: "source-excerpt", text: excerptText, change: "changed" }] };
    return;
  }
  const oldLine = Math.max(0, lineCount(oldText) - 1), newLine = Math.max(0, lineCount(newText) - 1);
  root.push({ id: `ending-${oldLine}-${newLine}`, side: "both", kind: "other", start: newLine, end: newLine + 1, oldStart: oldLine, oldEnd: oldLine + 1, newStart: newLine, newEnd: newLine + 1, change: "changed", changeId: null, children: [], inlines: [{ kind: "source-excerpt", text: excerptText, change: "changed" }], sourceExcerpt: excerptText });
}

function assemble(oldBlocks: readonly Parsed[], newBlocks: readonly Parsed[], pairs: Map<Parsed, Parsed>, spans: readonly DiffSpan[] = []): MarkdownBlock[] {
  const reverse = new Map<Parsed, Parsed>();
  for (const [old, fresh] of pairs) reverse.set(fresh, old);
  const output: MarkdownBlock[] = [];
  const emitted = new Set<Parsed>();
  const insertBefore = new Map<Parsed, Parsed[]>();
  const trailing: Parsed[] = [];
  const newIndex = new Map(newBlocks.map((fresh, index) => [fresh, index]));
  const anchors = contextAnchors.get(spans) ?? new Map<number, number>();
  let slotStart = 0;
  for (let index = 0; index < oldBlocks.length; index++) {
    const old = oldBlocks[index];
    const mate = pairs.get(old);
    if (mate) { slotStart = newIndex.get(mate)! + 1; continue; }
    if (old.block.change !== "removed") continue;
    // A removal sits between its paired siblings and its surviving context lines. Inside that slot it comes before any unpaired new passage of its gap, old before new.
    const nextAnchor = oldBlocks.slice(index + 1).find((candidate) => pairs.has(candidate));
    const slotEnd = Math.max(slotStart, Math.min(nextAnchor ? newIndex.get(pairs.get(nextAnchor)!)! : newBlocks.length, contextEnd(old.block, newBlocks, anchors)));
    const gapKey = overlappingGapKey(old.block, "old", spans);
    const nextVersion = gapKey === null ? undefined : newBlocks.slice(slotStart, slotEnd).find((candidate) => candidate.block.change !== null && !reverse.has(candidate) && overlappingGapKey(candidate.block, "new", spans) === gapKey);
    const before = nextVersion ?? newBlocks[slotEnd];
    if (before) insertBefore.set(before, [...(insertBefore.get(before) ?? []), old]);
    else trailing.push(old);
  }
  for (const fresh of newBlocks) {
    for (const removed of insertBefore.get(fresh) ?? []) { output.push(removed.block); emitted.add(removed); }
    const old = reverse.get(fresh);
    if (old) {
      emitted.add(old);
      output.push(pairBlocks(old.block, fresh.block, spans));
    } else output.push(fresh.block.change === "changed" ? classifyUnmatchedNew(fresh.block) : fresh.block);
  }
  output.push(...trailing.filter((old) => !emitted.has(old)).map((old) => old.block));
  return output;
}
/**
 * The index of the new block that a removed block must stay before, found from surviving context lines: the block holding the first
 * context line inside the removed block, else the next one after it. A removal between two context lines of the same new block (a merged list or paragraph)
 * cannot sit inside it and goes after it, even when part of the removed block itself survives in that block. No context gives the end of the list.
 */
function contextEnd(removed: MarkdownBlock, newBlocks: readonly Parsed[], anchors: ReadonlyMap<number, number>): number {
  if (removed.start === null || removed.end === null || !anchors.size) return newBlocks.length;
  const lines = sortedAnchors(anchors);
  const blockAt = (line: number | undefined): number => {
    if (line === undefined) return -1;
    let low = 0, high = newBlocks.length - 1;
    while (low <= high) {
      const middle = (low + high) >>> 1, block = newBlocks[middle].block;
      if (block.start === null || block.end === null) return -1;
      if (line < block.start) high = middle - 1; else if (line >= block.end) low = middle + 1; else return middle;
    }
    return -1;
  };
  let low = 0, high = lines.length;
  while (low < high) { const middle = (low + high) >>> 1; if (lines[middle] < removed.start) low = middle + 1; else high = middle; }
  const next = low < lines.length ? blockAt(anchors.get(lines[low])) : -1;
  const previous = low > 0 ? blockAt(anchors.get(lines[low - 1])) : -1;
  if (next < 0) return newBlocks.length;
  return previous === next ? next + 1 : next;
}
const sortedAnchorLines = new WeakMap<ReadonlyMap<number, number>, number[]>();
function sortedAnchors(anchors: ReadonlyMap<number, number>): number[] {
  let lines = sortedAnchorLines.get(anchors);
  if (!lines) { lines = [...anchors.keys()].sort((a, b) => a - b); sortedAnchorLines.set(anchors, lines); }
  return lines;
}
function classifyUnmatchedNew(block: MarkdownBlock): MarkdownBlock {
  const children = block.children.map(classifyUnmatchedNew);
  if (block.change !== "changed") return { ...block, children };
  if (["list", "quote", "table"].includes(block.kind) && children.some(hasChange)) return { ...block, change: null, changeId: null, children };
  return { ...block, change: "added", changeId: null, children, inlines: mapInlineChange(block.inlines, "changed", "added") };
}
function mapInlineChange(nodes: readonly MarkdownInline[], from: MarkdownChangeKind, to: MarkdownChangeKind): MarkdownInline[] {
  return nodes.map((node) => ({ ...node, change: node.change === from ? to : node.change, children: node.children ? mapInlineChange(node.children, from, to) : undefined }));
}
function pairBlocks(old: MarkdownBlock, fresh: MarkdownBlock, spans: readonly DiffSpan[] = []): MarkdownBlock {
  const oldSource = blockSourceText.get(old), freshSource = blockSourceText.get(fresh);
  /** The same lines up to list numbers, indentation that follows them and task boxes: Git saw a change, a reader sees none. */
  const touched = old.change !== null || fresh.change !== null;
  // Identical lines that Git still flags are a change only where the final newline differs (exactly one of the two ends its file without one); the ending note reports it.
  const sameSource = touched && oldSource !== undefined && oldSource === freshSource && !(sourceLinesOf(old).join("\n") === sourceLinesOf(fresh).join("\n") && endsWithoutNewline(old) !== endsWithoutNewline(fresh));
  const numbersOnly = touched && sameSource && old.kind === "list" && old.ordered === true && fresh.ordered === true && listNumbers.get(old) !== listNumbers.get(fresh);
  const changed = old.kind === "table-cell"
    ? fingerprintOf(old) !== fingerprintOf(fresh) || linkDestinations(old.inlines) !== linkDestinations(fresh.inlines)
    : touched && !sameSource;
  const merged = !changed ? fresh.inlines.map(clearInlineChange) : old.kind === "code" && old.text !== fresh.text
    ? [...(old.text ? [excerpt(old.text, "removed")] : []), ...(fresh.text ? [{ kind: "text" as const, text: fresh.text, change: "added" as const }] : [])]
    : mergeInline(old.inlines, fresh.inlines, old.text, fresh.text, sourceLinesOf(old).join("\n"), sourceLinesOf(fresh).join("\n"));
  const oldChildren = old.children.map((block) => ({ block }));
  const newChildren = fresh.children.map((block) => ({ block }));
  // The parts of a numbered item are matched as the items of a list are, inside the item and not by Git's gaps.
  const numbered = old.kind === "list" && old.ordered === true && fresh.ordered === true ? "items" : old.kind === "list-item" && old.number !== undefined && fresh.number !== undefined ? "parts" : null;
  // Inside a numbered list, blocks that read the same have the same parts, which pair one to one.
  const inNumbered = numbered !== null || inNumberedList.has(old);
  if (inNumbered) for (const child of old.children) inNumberedList.add(child);
  const sameParts = inNumbered && oldSource !== undefined && oldSource === freshSource && oldChildren.length === newChildren.length && oldChildren.every((child, index) => compatible(child.block, newChildren[index].block));
  const childPairs = sameParts ? new Map(oldChildren.map((child, index) => [child, newChildren[index]] as [Parsed, Parsed])) : matchBlocks(oldChildren, newChildren, spans, numbered);
  if (old.kind === "table-row") {
    const pairedNew = new Set(childPairs.values());
    const oldCells = oldChildren.filter((item) => !childPairs.has(item) && item.block.change !== null);
    const newCells = newChildren.filter((item) => !pairedNew.has(item) && item.block.change !== null);
    for (let index = 0; index < Math.min(oldCells.length, newCells.length); index++) {
      if (compatible(oldCells[index].block, newCells[index].block)) childPairs.set(oldCells[index], newCells[index]);
    }
  }
  let children = assemble(oldChildren, newChildren, childPairs, spans);
  // Rows that differ only in source (a re-aligned table) are not marked one by one; the table carries one note for them.
  let tableNote: MarkdownSourceNote | undefined;
  if (old.kind === "table" && !(inNumbered && sameSource)) {
    // Only a row that differs in its cell padding is set aside; a row whose formatting, image or text moved stays its own stop.
    children = children.map((row) => isFormattingRow(row) && rowPaddingOnly(old, fresh, row) ? { ...row, change: null } : row);
    tableNote = residualSourceNote(old, fresh, children);
  }
  // A list marked only for its numbers takes over any nested list marked for the same reason.
  if (numbersOnly) children = withoutNumberOnlyMarks(children);
  const taskStateChanged = old.kind === "list-item" && old.checked !== fresh.checked;
  const changeExplainedByChildren = ["table-row", "list-item", "list", "quote", "table"].includes(old.kind) && children.some(hasChange);
  let change: MarkdownChangeKind | null = changed && !changeExplainedByChildren || taskStateChanged ? "changed" : null;
  if (tableNote !== undefined && !changeExplainedByChildren) change = "changed";
  if (numbersOnly && !children.some(hasChange)) change = "changed";
  const result: MarkdownBlock = { ...fresh, id: `both-${old.id}-${fresh.id}`, side: "both", change, changeId: null, taskStateChanged, previousChecked: taskStateChanged ? old.checked ?? null : null, inlines: old.kind === "code" ? merged : markSeparators(merged), text: fresh.text ?? old.text,
    oldStart: old.start, oldEnd: old.end, newStart: fresh.start, newEnd: fresh.end,
    children,
    sourceExcerpt: old.text !== fresh.text && old.text && fresh.text ? undefined : fresh.sourceExcerpt };
  // A passage marked Changed with nothing marked inside it says what differs in the source.
  // Two code versions that differ only in invisible whitespace look the same, so they get the note too.
  const lookAlike = old.kind === "code" && old.text !== undefined && fresh.text !== undefined && visibleCode(old.text) === visibleCode(fresh.text);
  const note = tableNote ?? (change === "changed" && !taskStateChanged && !children.some(hasChange) && (lookAlike || !hasMarkedInline(result.inlines)) && old.kind !== "table-row" ? sourceNote(sourceLinesOf(old), sourceLinesOf(fresh)) : undefined);
  if (note !== undefined) result.sourceNote = note;
  if (numbersOnly && change === "changed") numberOnlyLists.add(result);
  return result;
}

/** Code as a reader sees it: no trailing spaces or tabs, and a tab as four spaces. */
function visibleCode(text: string): string { return text.replace(/[ \t]+$/gm, "").replace(/\t/g, "    "); }

function withoutNumberOnlyMarks(blocks: readonly MarkdownBlock[]): MarkdownBlock[] {
  return blocks.map((block) => {
    const children = withoutNumberOnlyMarks(block.children);
    if (!numberOnlyLists.has(block)) return { ...block, children };
    const { sourceNote: _note, ...rest } = block;
    return { ...rest, change: null, children };
  });
}
function hasMarkedInline(nodes: readonly MarkdownInline[]): boolean { return nodes.some((node) => node.change !== null || node.kind === "source-excerpt" || hasMarkedInline(node.children ?? [])); }
/** Whether a block ends its file and the file has no final newline. */
function endsWithoutNewline(block: MarkdownBlock): boolean { const document = blockDocument.get(block); return document !== undefined && document.at(-1) !== "" && block.end === document.length; }
function sourceLinesOf(block: MarkdownBlock): string[] { return (blockDocument.get(block) ?? []).slice(block.start ?? 0, block.end ?? 0); }

/**
 * The old and new source lines side by side in meaning, centered on the first line that differs: one line of context before it, then
 * up to MAX_NOTE_LINES lines. A line longer than MAX_NOTE_COLUMNS is cut around its first difference, the same way on both sides.
 * Blank lines are spelled out, trailing spaces show as dots, and the parts say how many lines they leave out.
 */
function sourceNote(oldLines: readonly string[], newLines: readonly string[], focus?: number): MarkdownSourceNote | undefined {
  let first = 0;
  while (first < oldLines.length && first < newLines.length && oldLines[first] === newLines[first]) first++;
  if (first === oldLines.length && first === newLines.length) return undefined;
  const start = Math.max(0, (focus ?? first) - 1);
  const cuts: number[] = [];
  for (let index = start; index < start + MAX_NOTE_LINES; index++) {
    const before = oldLines[index], after = newLines[index];
    let column = 0;
    if (before !== undefined && after !== undefined && before !== after) while (column < before.length && column < after.length && before[column] === after[column]) column++;
    cuts.push(column > MAX_NOTE_COLUMNS / 3 ? column - Math.floor(MAX_NOTE_COLUMNS / 3) : 0);
  }
  const part = (lines: readonly string[]): MarkdownSourcePart => {
    const end = Math.min(lines.length, start + MAX_NOTE_LINES);
    return { lines: lines.slice(start, end).map((line, index) => noteLine(line, cuts[index])), before: Math.min(start, lines.length), after: lines.length - end };
  };
  return { old: part(oldLines), new: part(newLines) };
}
const MAX_NOTE_LINES = 8;
const MAX_NOTE_COLUMNS = 90;
function noteLine(line: string, from: number): string {
  if (line === "") return "(blank)";
  if (line.trim() === "") {
    const tabs = line.split("\t").length - 1, spaces = line.length - tabs;
    return `(blank, ${[spaces > 0 && `${spaces} space${spaces === 1 ? "" : "s"}`, tabs > 0 && `${tabs} tab${tabs === 1 ? "" : "s"}`].filter(Boolean).join(", ")})`;
  }
  const trailing = /[ \t]+$/.exec(line)?.[0] ?? "";
  const visible = line.slice(0, line.length - trailing.length) + trailing.replace(/ /g, "·").replace(/\t/g, "→");
  if (visible.length <= MAX_NOTE_COLUMNS && from === 0) return visible;
  const piece = visible.slice(from, from + MAX_NOTE_COLUMNS);
  return `${from > 0 ? "…" : ""}${piece}${from + MAX_NOTE_COLUMNS < visible.length ? "…" : ""}`;
}

/** A table's lines outside its marked rows (the header, the delimiter row and the rows that only look different), compared old to new. */
function residualSourceNote(old: MarkdownBlock, fresh: MarkdownBlock, rows: readonly MarkdownBlock[]): MarkdownSourceNote | undefined {
  const skipOld = new Set<number>(), skipNew = new Set<number>(), focusOld = new Set<number>(), focusNew = new Set<number>();
  for (const row of rows) {
    if (!hasChange(row)) continue;
    // A marked row with nothing marked inside is a stop of its own that this note explains, and the note starts at it.
    const explained = !isFormattingRow(row);
    for (let line = row.oldStart ?? 0; row.oldStart !== null && line < (row.oldEnd ?? 0); line++) (explained ? skipOld : focusOld).add(line);
    for (let line = row.newStart ?? 0; row.newStart !== null && line < (row.newEnd ?? 0); line++) (explained ? skipNew : focusNew).add(line);
  }
  const rest = (block: MarkdownBlock, skip: ReadonlySet<number>, focus: ReadonlySet<number>) => {
    const lines: string[] = [];
    let at = -1;
    (blockDocument.get(block) ?? []).slice(block.start ?? 0, block.end ?? 0).forEach((line, index) => {
      const number = (block.start ?? 0) + index;
      if (skip.has(number)) return;
      if (at < 0 && focus.has(number)) at = lines.length;
      lines.push(line);
    });
    return { lines, at };
  };
  const before = rest(old, skipOld, focusOld), after = rest(fresh, skipNew, focusNew);
  return sourceNote(before.lines, after.lines, before.at >= 0 ? before.at : undefined);
}
/** A table row marked Changed with no cell marked inside it. */
function isFormattingRow(row: MarkdownBlock): boolean { return row.kind === "table-row" && row.change === "changed" && !row.children.some(hasChange); }
/** True when the old and new source of a row are equal once the spaces around the cell bars and runs of spaces are removed. */
function rowPaddingOnly(old: MarkdownBlock, fresh: MarkdownBlock, row: MarkdownBlock): boolean {
  if (row.oldStart === null || row.newStart === null) return false;
  const key = (line: string | undefined) => (line ?? "").trim().replace(/ *\| */g, "|").replace(/ {2,}/g, " ");
  const before = (blockDocument.get(old) ?? [])[row.oldStart], after = (blockDocument.get(fresh) ?? [])[row.newStart];
  return before !== undefined && after !== undefined && key(before) === key(after);
}

/** Token alignment is capped; common prefix/suffix survive even when the middle exceeds the budget. */
function mergeInline(oldNodes: readonly MarkdownInline[], newNodes: readonly MarkdownInline[], oldText?: string, newText?: string, oldSourceText?: string, newSourceText?: string): MarkdownInline[] {
  if (!oldNodes.length || !newNodes.length) return newNodes.length ? newNodes.map((node) => markInline(node, "added")) : oldNodes.map((node) => markInline(node, "removed"));
  const before = oldNodes.map(inlineText).join(""), after = newNodes.map(inlineText).join("");
  if (before === after) {
    if (linkDestinations(oldNodes) !== linkDestinations(newNodes)) return markChangedDestinations(newNodes.map((node) => markInline(node, "changed")), oldNodes, newNodes);
    const oldShape = oldNodes.map(inlineShape), newShape = newNodes.map(inlineShape);
    const safeOldSource = oldSourceText === undefined ? undefined : safeSourceExcerpt(oldSourceText);
    const safeNewSource = newSourceText === undefined ? undefined : safeSourceExcerpt(newSourceText);
    if (JSON.stringify(oldShape) !== JSON.stringify(newShape) || safeOldSource !== undefined && safeNewSource !== undefined && safeOldSource !== safeNewSource) {
      let prefix = 0;
      while (prefix < oldShape.length && prefix < newShape.length && JSON.stringify(oldShape[prefix]) === JSON.stringify(newShape[prefix])) prefix++;
      let suffix = 0;
      while (suffix < oldShape.length - prefix && suffix < newShape.length - prefix && JSON.stringify(oldShape[oldShape.length - suffix - 1]) === JSON.stringify(newShape[newShape.length - suffix - 1])) suffix++;
      const oldChanged = oldNodes.slice(prefix, oldNodes.length - suffix);
      const newChanged = newNodes.slice(prefix, newNodes.length - suffix);
      const oldExcerpt = oldChanged.length ? inlineMarkdownSource(oldChanged) : safeOldSource ?? inlineMarkdownSource(oldNodes);
      const newExcerpt = newChanged.length ? inlineMarkdownSource(newChanged) : safeNewSource ?? inlineMarkdownSource(newNodes);
      const sourceExcerpt = { kind: "source-excerpt" as const, text: `old source: ${JSON.stringify(conciseSource(oldExcerpt))}; new source: ${JSON.stringify(conciseSource(newExcerpt))}`, change: "changed" as const };
      const visible = newNodes.map(clearInlineChange);
      const insertAt = prefix + newChanged.length;
      return [...visible.slice(0, insertAt), sourceExcerpt, ...visible.slice(insertAt)];
    }
    // Identical visible text: only a task state changed, which the checkbox shows, so no word is marked.
    return newNodes.map(clearInlineChange);
  }
  const alignment = wordAlignment(before, after);
  const result: MarkdownInline[] = [];
  let freshCursor = 0;
  for (let index = 0; index < alignment.old.length; index++) {
    const [oldStart, oldEnd] = alignment.old[index];
    const [freshStart, freshEnd] = alignment.fresh[index];
    if (freshStart > freshCursor) result.push(...sliceInlines(newNodes, [freshCursor, freshStart], null));
    if (oldEnd > oldStart) result.push(...sliceInlines(oldNodes, [oldStart, oldEnd], "removed"));
    if (freshEnd > freshStart) result.push(...sliceInlines(newNodes, [freshStart, freshEnd], "added"));
    freshCursor = freshEnd;
  }
  if (after.length > freshCursor) result.push(...sliceInlines(newNodes, [freshCursor, after.length], null));
  return markChangedDestinations(result, oldNodes, newNodes);
}
function linkNodes(nodes: readonly MarkdownInline[]): MarkdownInline[] { return nodes.flatMap((node) => [...(node.kind === "link" ? [node] : []), ...linkNodes(node.children ?? [])]); }
/** A link whose destination changed keeps an old/new excerpt even when other words around it changed too. */
function markChangedDestinations(result: MarkdownInline[], oldNodes: readonly MarkdownInline[], newNodes: readonly MarkdownInline[]): MarkdownInline[] {
  const oldLinks = linkNodes(oldNodes), newLinks = linkNodes(newNodes);
  if (oldLinks.length !== newLinks.length) return result;
  const excerpts = new Map<string, string>();
  newLinks.forEach((link, index) => {
    const before = oldLinks[index].destinationExcerpt, after = link.destinationExcerpt;
    if (before !== after && after) excerpts.set(after, [before && `old ${before}`, `new ${after}`].filter(Boolean).join("; "));
  });
  if (!excerpts.size) return result;
  const apply = (node: MarkdownInline): MarkdownInline => {
    const replacement = node.kind === "link" && node.change !== "removed" && node.destinationExcerpt ? excerpts.get(node.destinationExcerpt) : undefined;
    return { ...node, ...(replacement ? { destinationExcerpt: replacement } : {}), ...(node.children ? { children: node.children.map(apply) } : {}) };
  };
  return result.map(apply);
}
function inlineShape(node: MarkdownInline): unknown { return { kind: node.kind, text: node.text, children: node.children?.map(inlineShape) }; }
function inlineMarkdownSource(nodes: readonly MarkdownInline[]): string {
  return nodes.map((node) => {
    const children = node.children ? inlineMarkdownSource(node.children) : node.text;
    switch (node.kind) {
      case "em": return `*${children}*`;
      case "strong": return `**${children}**`;
      case "code": return `\`${node.text}\``;
      case "link": {
        const destination = node.destinationExcerpt?.replace(/^destination:\s*/, "") ?? "";
        return `[${children}](${destination})`;
      }
      case "image-placeholder": return `![${node.text}]`;
      case "break": return "\\n";
      default: return node.text;
    }
  }).join("");
}
function conciseSource(source: string): string { return source.length > 160 ? `${source.slice(0, 157)}…` : source; }
function safeSourceExcerpt(source: string): string { return source.replace(/(!\[[^\]]*\])\([^)]*\)/g, "$1(image source omitted)"); }
function sliceInlines(nodes: readonly MarkdownInline[], range: [number, number], change: MarkdownChangeKind | null): MarkdownInline[] {
  let offset = 0;
  const slice = (node: MarkdownInline): MarkdownInline[] => {
    if (node.children) {
      const children = node.children.flatMap(slice);
      return children.length ? [{ ...node, children, text: children.map(inlineText).join(""), change }] : [];
    }
    const start = offset, end = start + node.text.length;
    offset = end;
    const from = Math.max(start, range[0]), to = Math.min(end, range[1]);
    if (to <= from) return [];
    if (node.kind === "image-placeholder") return range[0] <= start && range[0] < end ? [{ ...node, change }] : [];
    return [{ ...node, text: node.text.slice(from - start, to - start), change }];
  };
  return nodes.flatMap(slice);
}
function markInline(node: MarkdownInline, change: MarkdownChangeKind): MarkdownInline { return { ...node, change, children: node.children?.map((child) => markInline(child, change)) }; }
function clearInlineChange(node: MarkdownInline): MarkdownInline { return { ...node, change: null, children: node.children?.map(clearInlineChange) }; }
function excerpt(text: string, change: MarkdownChangeKind): MarkdownInline { return { kind: "source-excerpt", text: text || "(empty)", change }; }
function tokenizeText(text: string): { value: string; start: number }[] { return Array.from(text.matchAll(/[\p{L}\p{N}_]+|\s+|[^\p{L}\p{N}_\s]/gu), (match) => ({ value: match[0], start: match.index! })); }
/**
 * Word-level alignment tuned for reading. Edits separated only by a few short unchanged words merge into one removed run followed by
 * one added run, and a long paragraph that keeps a small share of its text is replaced as a whole, unless its shorter version survives nearly whole (it only gained or lost text), which keeps inline edits: the entire old paragraph, then the
 * entire new one. A paragraph with a few separate edits keeps them inline.
 */
/** An unchanged gap of at most this many words, each at most MAX_ABSORBED_WORD_LENGTH characters, joins its neighbouring edits. */
export const MAX_ABSORBED_WORDS = 2;
export const MAX_ABSORBED_WORD_LENGTH = 4;
/** A paragraph keeping less than this share of its longer side's non-space characters is shown as a whole replacement, unless the shorter side survives nearly whole. */
export const MIN_SHARED_SHARE = 0.4;
/** The shorter side counts as surviving nearly whole when it keeps at least this share of itself; then the paragraph only gained or lost text and keeps inline edits. */
export const MIN_SHORTER_SURVIVAL = 0.65;
/** Shorter paragraphs always keep inline edits; a one-word sentence has too little text for a share to mean anything. */
export const MIN_WORDS_FOR_REWRITE = 8;
export function wordAlignment(oldText: string, newText: string): { old: [number, number][]; fresh: [number, number][] } {
  const raw = tokenAlignment(oldText, newText);
  const old: [number, number][] = [], fresh: [number, number][] = [];
  for (let index = 0; index < raw.old.length; index++) {
    const last = old.length - 1;
    if (last >= 0) {
      const gap = newText.slice(fresh[last][1], raw.fresh[index][0]);
      const gapWords = gap.match(/[\p{L}\p{N}_]+/gu) ?? [];
      if (gapWords.length <= MAX_ABSORBED_WORDS && gapWords.every((word) => word.length <= MAX_ABSORBED_WORD_LENGTH)) {
        old[last] = [old[last][0], raw.old[index][1]];
        fresh[last] = [fresh[last][0], raw.fresh[index][1]];
        continue;
      }
    }
    old.push([...raw.old[index]]);
    fresh.push([...raw.fresh[index]]);
  }
  const visible = (text: string) => text.replace(/\s+/g, "").length;
  const shorter = Math.min(visible(oldText), visible(newText)), longer = Math.max(visible(oldText), visible(newText));
  const wordCount = Math.max(oldText.match(/[\p{L}\p{N}_]+/gu)?.length ?? 0, newText.match(/[\p{L}\p{N}_]+/gu)?.length ?? 0);
  if (wordCount >= MIN_WORDS_FOR_REWRITE && longer > 0) {
    let kept = 0, cursor = 0;
    for (const [start, end] of fresh) { kept += visible(newText.slice(cursor, start)); cursor = end; }
    kept += visible(newText.slice(cursor));
    if (kept / longer < MIN_SHARED_SHARE && kept / shorter < MIN_SHORTER_SURVIVAL) return { old: [[0, oldText.length]], fresh: [[0, newText.length]] };
  }
  return { old, fresh };
}
function tokenAlignment(oldText: string, newText: string): { old: [number, number][]; fresh: [number, number][] } {
  const oldTokens = tokenizeText(oldText), newTokens = tokenizeText(newText);
  let prefix = 0;
  while (prefix < oldTokens.length && prefix < newTokens.length && oldTokens[prefix].value === newTokens[prefix].value) prefix++;
  let suffix = 0;
  while (suffix < oldTokens.length - prefix && suffix < newTokens.length - prefix && oldTokens[oldTokens.length - suffix - 1].value === newTokens[newTokens.length - suffix - 1].value) suffix++;
  if (prefix || suffix) {
    const oldStart = prefix < oldTokens.length ? oldTokens[prefix].start : oldText.length;
    const newStart = prefix < newTokens.length ? newTokens[prefix].start : newText.length;
    const oldEnd = suffix ? oldTokens[oldTokens.length - suffix].start : oldText.length;
    const newEnd = suffix ? newTokens[newTokens.length - suffix].start : newText.length;
    const middle = tokenAlignment(oldText.slice(oldStart, oldEnd), newText.slice(newStart, newEnd));
    return { old: middle.old.map(([start, end]) => [start + oldStart, end + oldStart]), fresh: middle.fresh.map(([start, end]) => [start + newStart, end + newStart]) };
  }
  if ((oldTokens.length + 1) * (newTokens.length + 1) > MAX_ALIGNMENT_CELLS) return { old: [[0, oldText.length]], fresh: [[0, newText.length]] };
  const columns = newTokens.length + 1;
  const table = new Uint32Array((oldTokens.length + 1) * columns);
  for (let i = oldTokens.length - 1; i >= 0; i--) for (let j = newTokens.length - 1; j >= 0; j--) {
    table[i * columns + j] = oldTokens[i].value === newTokens[j].value ? table[(i + 1) * columns + j + 1] + oldTokens[i].value.length : Math.max(table[(i + 1) * columns + j], table[i * columns + j + 1]);
  }
  const old: [number, number][] = [], fresh: [number, number][] = [];
  let i = 0, j = 0, oldStart = -1, oldEnd = -1, newStart = -1, newEnd = -1;
  const flush = () => { if (oldStart >= 0 || newStart >= 0) { const os = oldStart < 0 ? (i < oldTokens.length ? oldTokens[i].start : oldText.length) : oldStart; const oe = oldEnd < 0 ? os : oldEnd; const ns = newStart < 0 ? (j < newTokens.length ? newTokens[j].start : newText.length) : newStart; const ne = newEnd < 0 ? ns : newEnd; old.push([os, oe]); fresh.push([ns, ne]); } oldStart = oldEnd = newStart = newEnd = -1; };
  while (i < oldTokens.length || j < newTokens.length) {
    if (i < oldTokens.length && j < newTokens.length && oldTokens[i].value === newTokens[j].value) { flush(); i++; j++; continue; }
    if (i < oldTokens.length && (j >= newTokens.length || table[(i + 1) * columns + j] >= table[i * columns + j + 1])) { oldStart = oldStart < 0 ? oldTokens[i].start : oldStart; oldEnd = oldTokens[i].start + oldTokens[i].value.length; i++; }
    else { newStart = newStart < 0 ? newTokens[j].start : newStart; newEnd = newTokens[j].start + newTokens[j].value.length; j++; }
  }
  flush();
  return { old, fresh };
}

function collectChanges(root: readonly MarkdownBlock[]): MarkdownChange[] {
  const result: MarkdownChange[] = [];
  const visit = (block: MarkdownBlock, parentStop: boolean) => {
    const changedRow = block.kind === "table-row" && block.children.some(hasChange);
    const stop = !parentStop && (!!block.change || changedRow) && (block.kind === "list-item" || block.kind === "table-row" || !block.children.some((child) => hasChange(child)));
    if (stop) result.push({ id: block.id, oldStart: block.oldStart, oldEnd: block.oldEnd, newStart: block.newStart, newEnd: block.newEnd, kind: block.change ?? "changed" });
    for (const child of block.children) visit(child, parentStop || stop);
  };
  for (const block of root) visit(block, false);
  return result;
}
function hasChange(block: MarkdownBlock): boolean { return block.change !== null || block.children.some(hasChange); }
function countNodes(blocks: readonly MarkdownBlock[]): number { return blocks.reduce((count, block) => count + 1 + block.children.reduce((sum, child) => sum + countNodes([child]), 0) + countInline(block.inlines), 0); }
function countInline(nodes: readonly MarkdownInline[]): number { return nodes.reduce((count, node) => count + 1 + countInline(node.children ?? []), 0); }
