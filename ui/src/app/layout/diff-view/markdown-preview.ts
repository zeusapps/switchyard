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
}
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

interface Parsed { block: MarkdownBlock; fingerprint: string; }
const blockSourceText = new WeakMap<MarkdownBlock, string>();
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
        const range = token.map ?? childRange(tokens, i + 1, close) ?? enclosingRange;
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
          ...(kind === "table-cell" ? { headerCell: token.tag === "th" } : {}),
        };
        if (kind === "code") block.text = innerCode(tokens, i, close);
        if (inlineAt >= 0 && (kind === "paragraph" || kind === "heading")) blockSourceText.set(block, source.split("\n").slice(range?.[0] ?? 0, range?.[1] ?? 0).join("\n"));
        if (kind === "list-item") {
          const itemSource = source.split("\n").slice(range?.[0] ?? 0, range?.[1] ?? 0).join("\n");
          const task = itemSource.split("\n", 1)[0].match(/^\s*(?:[-+*]|\d+\.)\s+\[([ xX])\]\s+/) ?? firstInlineText(block.children).match(/^\[([ xX])\]\s+/);
          if (task) { block.checked = task[1].toLowerCase() === "x"; block.children = trimTaskInlines(block.children); }
        }
        const fingerprint = fingerprintOf(block);
        output.push({ block, fingerprint });
        i = close;
      } else if (token.type === "fence" || token.type === "code_block" || token.type === "hr") {
        const range = token.map;
        const kind = token.type === "hr" ? "other" : "code";
        const change = changedKind(side, range ?? undefined, spans, wholeFileAdded);
        const block: MarkdownBlock = { id: `${side}-${range?.[0] ?? 0}-${serial++}`, side, kind, start: range?.[0] ?? null, end: range?.[1] ?? null, oldStart: side === "old" ? range?.[0] ?? null : null, oldEnd: side === "old" ? range?.[1] ?? null : null, newStart: side === "new" ? range?.[0] ?? null : null, newEnd: side === "new" ? range?.[1] ?? null : null, change, changeId: null, children: [], inlines: [], ...(kind === "code" ? { text: token.content.replace(/\n$/, "") } : {}) };
        output.push({ block, fingerprint: fingerprintOf(block) });
      }
    }
    return output;
  };
  roots.push(...parseRange(0, tokens.length));
  return roots;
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
function firstInlineText(blocks: readonly MarkdownBlock[]): string { for (const block of blocks) { if (block.inlines.length) return block.inlines.map(inlineText).join(""); const nested = firstInlineText(block.children); if (nested) return nested; } return ""; }
function trimTaskInlines(blocks: readonly MarkdownBlock[]): MarkdownBlock[] {
  let trimmed = false;
  const visit = (block: MarkdownBlock): MarkdownBlock => {
    if (!trimmed && block.inlines.length) { trimmed = true; return { ...block, inlines: trimTaskMarker(block.inlines) }; }
    return { ...block, children: block.children.map(visit) };
  };
  return blocks.map(visit);
}
function fingerprintOf(block: MarkdownBlock): string { return `${block.kind}:${block.level ?? ""}:${block.text ?? block.inlines.map(inlineText).join("").trim().replace(/\s+/g, " ")}`; }

/** Use unchanged line context as anchors, then match compatible changed blocks in-order inside each gap. */
function matchBlocks(oldBlocks: readonly Parsed[], newBlocks: readonly Parsed[], spans: readonly DiffSpan[]): Map<Parsed, Parsed> {
  const pairs = new Map<Parsed, Parsed>();
  const available = new Set(newBlocks);
  // Exact surviving content anchors repeated passages to their occurrence in document order.
  let cursor = 0;
  for (const old of oldBlocks) {
    if (old.block.change) continue;
    const at = newBlocks.findIndex((candidate, index) => index >= cursor && !candidate.block.change && candidate.fingerprint === old.fingerprint);
    if (at >= 0) { pairs.set(old, newBlocks[at]); available.delete(newBlocks[at]); cursor = at + 1; }
  }
  const oldGaps = new Map<string, Parsed[]>(), newGaps = new Map<string, Parsed[]>();
  for (const item of oldBlocks) {
    if (!item.block.change) continue;
    const gap = overlappingGapKey(item.block, "old", spans);
    if (gap !== null) pushGroup(oldGaps, gap, item);
  }
  for (const item of newBlocks) {
    if (!item.block.change || !available.has(item)) continue;
    const gap = overlappingGapKey(item.block, "new", spans);
    if (gap !== null) pushGroup(newGaps, gap, item);
  }
  const tentative: { old: Parsed; fresh: Parsed; score: number; signature: string }[] = [];
  for (const [gap, oldGapItems] of oldGaps) {
    const oldByKind = groupCompatible(oldGapItems), newByKind = groupCompatible(newGaps.get(gap) ?? []);
    for (const [kind, oldItems] of oldByKind) {
      const newItems = newByKind.get(kind) ?? [];
      if (!oldItems.length || !newItems.length) continue;
      if (oldItems.length === 1 && newItems.length === 1) {
        const score = matchScore(oldItems[0].block, newItems[0].block);
        if (score >= 0.3) tentative.push({ old: oldItems[0], fresh: newItems[0], score, signature: sharedWords(oldItems[0].block, newItems[0].block) });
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
          tentative.push({ old, fresh, score: bestScore, signature: sharedWords(old.block, fresh.block) });
        }
      }
    }
  }
  const signatureCounts = new Map<string, number>();
  for (const candidate of tentative) if (candidate.score < 0.65 && candidate.signature) signatureCounts.set(candidate.signature, (signatureCounts.get(candidate.signature) ?? 0) + 1);
  for (const candidate of tentative) {
    if (candidate.score < 0.65 && candidate.signature && signatureCounts.get(candidate.signature)! > 1) continue;
    if (pairs.has(candidate.old) || !available.has(candidate.fresh)) continue;
    pairs.set(candidate.old, candidate.fresh);
    available.delete(candidate.fresh);
  }
  return pairs;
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
function matchScore(a: MarkdownBlock, b: MarkdownBlock): number {
  const words = (block: MarkdownBlock): string[] => {
    const own = (block.text ?? block.inlines.map(inlineText).join(""));
    return [...own.matchAll(/[\p{L}\p{N}_]+/gu)].map((match) => match[0].toLocaleLowerCase()).concat(block.children.flatMap(words));
  };
  const left = words(a), right = words(b);
  if (!left.length || !right.length) return 0;
  const remaining = new Map<string, number>();
  for (const word of left) remaining.set(word, (remaining.get(word) ?? 0) + 1);
  let common = 0;
  for (const word of right) { const count = remaining.get(word) ?? 0; if (count) { common++; remaining.set(word, count - 1); } }
  return common / Math.max(left.length, right.length);
}
function sharedWords(a: MarkdownBlock, b: MarkdownBlock): string {
  const words = (block: MarkdownBlock): string[] => {
    const own = block.text ?? block.inlines.map(inlineText).join("");
    return [...own.matchAll(/[\p{L}\p{N}_]+/gu)].map((match) => match[0].toLocaleLowerCase()).concat(block.children.flatMap(words));
  };
  const counts = new Map<string, number>();
  for (const word of words(a)) counts.set(word, (counts.get(word) ?? 0) + 1);
  return [...new Set(words(b).filter((word) => counts.has(word)))].sort().join("\u0000");
}

/** Preserve changed source the parser cannot render, such as a removed blank line or a reference definition. */
function addResiduals(root: MarkdownBlock[], oldBlocks: readonly Parsed[], newBlocks: readonly Parsed[], spans: readonly DiffSpan[]): void {
  for (const [index, span] of spans.entries()) {
    const oldCovered = oldBlocks.some((item) => inRange(item.block, span.oldStart, span.oldEnd));
    const newCovered = newBlocks.some((item) => inRange(item.block, span.newStart, span.newEnd));
    const oldMissing = span.oldEnd > span.oldStart && !oldCovered;
    const newMissing = span.newEnd > span.newStart && !newCovered;
    if (!oldMissing && !newMissing) continue;
    const oldText = span.oldLines.join("\n"), newText = span.newLines.join("\n");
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
function addEndingDifference(root: MarkdownBlock[], oldText: string, newText: string): void {
  const excerptText = `old ending: ${oldText.endsWith("\n") ? "final newline" : "no final newline"}; new ending: ${newText.endsWith("\n") ? "final newline" : "no final newline"}`;
  let index = -1;
  for (let i = root.length - 1; i >= 0; i--) if (root[i].change) { index = i; break; }
  if (index >= 0) {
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
  for (let index = 0; index < oldBlocks.length; index++) {
    const old = oldBlocks[index];
    if (pairs.has(old) || old.block.change !== "removed") continue;
    const nextAnchor = oldBlocks.slice(index + 1).find((candidate) => pairs.has(candidate));
    const gapKey = overlappingGapKey(old.block, "old", spans);
    const nextVersion = gapKey === null ? undefined : newBlocks.find((candidate) => candidate.block.change !== null && !reverse.has(candidate) && overlappingGapKey(candidate.block, "new", spans) === gapKey);
    const before = nextVersion ?? (nextAnchor ? pairs.get(nextAnchor)! : undefined);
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
  const changed = old.kind === "table-cell"
    ? fingerprintOf(old) !== fingerprintOf(fresh)
    : old.change !== null || fresh.change !== null;
  const merged = !changed ? fresh.inlines.map(clearInlineChange) : old.kind === "code" && old.text !== fresh.text
    ? [...(old.text ? [excerpt(old.text, "removed")] : []), ...(fresh.text ? [{ kind: "text" as const, text: fresh.text, change: "added" as const }] : [])]
    : mergeInline(old.inlines, fresh.inlines, old.text, fresh.text, blockSourceText.get(old), blockSourceText.get(fresh));
  const oldChildren = old.children.map((block) => ({ block, fingerprint: fingerprintOf(block) }));
  const newChildren = fresh.children.map((block) => ({ block, fingerprint: fingerprintOf(block) }));
  const childPairs = matchBlocks(oldChildren, newChildren, spans);
  if (old.kind === "table-row") {
    const pairedNew = new Set(childPairs.values());
    const oldCells = oldChildren.filter((item) => !childPairs.has(item) && item.block.change !== null);
    const newCells = newChildren.filter((item) => !pairedNew.has(item) && item.block.change !== null);
    for (let index = 0; index < Math.min(oldCells.length, newCells.length); index++) {
      if (compatible(oldCells[index].block, newCells[index].block)) childPairs.set(oldCells[index], newCells[index]);
    }
  }
  const children = assemble(oldChildren, newChildren, childPairs, spans);
  const taskStateChanged = old.kind === "list-item" && old.checked !== fresh.checked;
  const changeExplainedByChildren = ["table-row", "list-item", "list", "quote", "table"].includes(old.kind) && children.some(hasChange);
  return { ...fresh, id: `both-${old.id}-${fresh.id}`, side: "both", change: changed && !changeExplainedByChildren || taskStateChanged ? "changed" : null, changeId: null, taskStateChanged, previousChecked: taskStateChanged ? old.checked ?? null : null, inlines: markSeparators(merged), text: fresh.text ?? old.text,
    oldStart: old.start, oldEnd: old.end, newStart: fresh.start, newEnd: fresh.end,
    children,
    sourceExcerpt: old.text !== fresh.text && old.text && fresh.text ? undefined : fresh.sourceExcerpt };
}

/** Token alignment is capped; common prefix/suffix survive even when the middle exceeds the budget. */
function mergeInline(oldNodes: readonly MarkdownInline[], newNodes: readonly MarkdownInline[], oldText?: string, newText?: string, oldSourceText?: string, newSourceText?: string): MarkdownInline[] {
  if (!oldNodes.length || !newNodes.length) return newNodes.length ? newNodes.map((node) => markInline(node, "added")) : oldNodes.map((node) => markInline(node, "removed"));
  const before = oldNodes.map(inlineText).join(""), after = newNodes.map(inlineText).join("");
  if (before === after) {
    const destinations = oldNodes.map((node) => node.destinationExcerpt).filter(Boolean).join(" ");
    const freshDestinations = newNodes.map((node) => node.destinationExcerpt).filter(Boolean).join(" ");
    if (destinations !== freshDestinations) return newNodes.map((node) => ({ ...node, change: "changed", destinationExcerpt: [destinations && `old ${destinations}`, freshDestinations && `new ${freshDestinations}`].filter(Boolean).join("; ") }));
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
    return [...newNodes];
  }
  const alignment = tokenAlignment(before, after);
  if (!alignment) return [excerpt(before, "removed"), excerpt(after, "added")];
  const result: MarkdownInline[] = [];
  let oldCursor = 0, freshCursor = 0;
  for (let index = 0; index < alignment.old.length; index++) {
    const [oldStart, oldEnd] = alignment.old[index];
    const [freshStart, freshEnd] = alignment.fresh[index];
    if (freshStart > freshCursor) result.push(...sliceInlines(newNodes, [freshCursor, freshStart], null));
    if (oldEnd > oldStart) result.push(...sliceInlines(oldNodes, [oldStart, oldEnd], "removed"));
    if (freshEnd > freshStart) result.push(...sliceInlines(newNodes, [freshStart, freshEnd], "added"));
    oldCursor = oldEnd;
    freshCursor = freshEnd;
  }
  if (after.length > freshCursor) result.push(...sliceInlines(newNodes, [freshCursor, after.length], null));
  // For a pure deletion the new-side cursor does not advance; preserve all surviving new text once.
  if (!result.length && before.length) return [excerpt(before, "removed")];
  void oldCursor;
  return result;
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
      const wrapperChange = children.length && change !== null && children.every((child) => child.change === change) ? change : change;
      return children.length ? [{ ...node, children, text: children.map(inlineText).join(""), change: wrapperChange }] : [];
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
function changedTextSpans(oldText: string, newText: string): { old: [number, number][]; fresh: [number, number][] } | null {
  const alignment = tokenAlignment(oldText, newText);
  return alignment ? { old: alignment.old, fresh: alignment.fresh } : null;
}

function alignPlainText(oldText: string, newText: string): MarkdownInline[] | null {
  const alignment = tokenAlignment(oldText, newText);
  if (!alignment) return null;
  const result: MarkdownInline[] = [];
  let newCursor = 0;
  const add = (kind: MarkdownChangeKind | null, text: string) => {
    if (!text) return;
    const last = result.at(-1);
    if (last?.kind === "text" && last.change === kind) last.text += text;
    else result.push({ kind: "text", text, change: kind });
  };
  for (let index = 0; index < alignment.old.length; index++) {
    const [oldStart, oldEnd] = alignment.old[index];
    const [newStart, newEnd] = alignment.fresh[index];
    add(null, newText.slice(newCursor, newStart));
    add("removed", oldText.slice(oldStart, oldEnd));
    add("added", newText.slice(newStart, newEnd));
    newCursor = newEnd;
  }
  add(null, newText.slice(newCursor));
  return result;
}
function tokenizeText(text: string): { value: string; start: number }[] { return Array.from(text.matchAll(/[\p{L}\p{N}_]+|\s+|[^\p{L}\p{N}_\s]/gu), (match) => ({ value: match[0], start: match.index! })); }
function tokenAlignment(oldText: string, newText: string): { old: [number, number][]; fresh: [number, number][] } | null {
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
    return middle && { old: middle.old.map(([start, end]) => [start + oldStart, end + oldStart]), fresh: middle.fresh.map(([start, end]) => [start + newStart, end + newStart]) };
  }
  if ((oldTokens.length + 1) * (newTokens.length + 1) > MAX_ALIGNMENT_CELLS) return { old: [[0, oldText.length]], fresh: [[0, newText.length]] };
  if ((oldTokens.length + 1) * (newTokens.length + 1) > MAX_ALIGNMENT_CELLS) return null;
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
