import { DiffLine } from "./diff-rows";

/** A part of a line, as character offsets: `start` included, `end` excluded. */
export interface Span {
  start: number;
  end: number;
}

/** The parts of a removed line and of the added line that replaced it which differ. */
export interface WordMarks {
  removed: Span[];
  added: Span[];
}

/** Lines longer than this keep the whole-line mark only. */
export const MAX_WORD_LINE = 1000;
/** A pair whose lines share less than this part of their characters keeps the whole-line mark only. */
export const MIN_COMMON_SHARE = 1 / 3;

interface Token {
  text: string;
  start: number;
}

// A word is letters, digits and underscores; a space is a run of white space; punctuation is one character, so `a.b` is three tokens.
const TOKEN = /[\p{L}\p{N}_]+|\s+|[^\p{L}\p{N}_\s]/gu;

function tokenize(text: string): Token[] {
  return Array.from(text.matchAll(TOKEN), (match) => ({ text: match[0], start: match.index }));
}

/**
 * Marks the words that differ between a removed line and the line that replaced it: both lines are split into words, spaces and
 * punctuation, and a longest common subsequence of the tokens decides which stay. Returns null, which leaves the whole-line mark,
 * when a line is over 1,000 characters or the two share less than a third of their characters.
 */
export function changedWords(removed: string, added: string): WordMarks | null {
  if (removed.length > MAX_WORD_LINE || added.length > MAX_WORD_LINE) return null;
  const before = tokenize(removed);
  const after = tokenize(added);
  const columns = after.length + 1;
  // lengths[i * columns + j]: the common subsequence of before[i..] and after[j..], counted in characters.
  const lengths = new Uint16Array((before.length + 1) * columns);
  for (let i = before.length - 1; i >= 0; i--) {
    for (let j = after.length - 1; j >= 0; j--) {
      lengths[i * columns + j] =
        before[i].text === after[j].text
          ? lengths[(i + 1) * columns + j + 1] + before[i].text.length
          : Math.max(lengths[(i + 1) * columns + j], lengths[i * columns + j + 1]);
    }
  }
  const longest = Math.max(removed.length, added.length);
  if (longest === 0 || lengths[0] / longest < MIN_COMMON_SHARE) return null;

  const marks: WordMarks = { removed: [], added: [] };
  let i = 0;
  let j = 0;
  while (i < before.length || j < after.length) {
    if (i < before.length && j < after.length && before[i].text === after[j].text) {
      i++;
      j++;
    } else if (j >= after.length || (i < before.length && lengths[(i + 1) * columns + j] >= lengths[i * columns + j + 1])) {
      addSpan(marks.removed, before[i]);
      i++;
    } else {
      addSpan(marks.added, after[j]);
      j++;
    }
  }
  return { removed: joinAcrossSpaces(marks.removed, removed), added: joinAcrossSpaces(marks.added, added) };
}

/** Two marked parts with only spaces between them read as one changed phrase. */
function joinAcrossSpaces(spans: Span[], text: string): Span[] {
  const joined: Span[] = [];
  for (const span of spans) {
    const last = joined[joined.length - 1];
    if (last && text.slice(last.end, span.start).trim() === "") last.end = span.end;
    else joined.push({ ...span });
  }
  // A phrase does not start or end with a space, unless the spaces are all that changed.
  return joined.map((span) => {
    const shown = text.slice(span.start, span.end);
    const trimmed = shown.trim();
    if (trimmed === "") return span;
    const start = span.start + (shown.length - shown.trimStart().length);
    return { start, end: start + trimmed.length };
  });
}

/** Adds a token's span, joined with the one before it when they touch. */
function addSpan(spans: Span[], token: Token): void {
  const end = token.start + token.text.length;
  const last = spans[spans.length - 1];
  if (last && last.end === token.start) last.end = end;
  else spans.push({ start: token.start, end });
}

/**
 * The changed words of every paired line. Within a run of changed lines the n-th removed line is paired with the n-th added line
 * (as in the side-by-side layout). The result is by the index of the line, for the lines that have marks.
 */
export function wordMarksByLine(lines: readonly DiffLine[]): Map<number, Span[]> {
  const marks = new Map<number, Span[]>();
  let index = 0;
  while (index < lines.length) {
    if (lines[index].kind === "context") {
      index++;
      continue;
    }
    const removed: number[] = [];
    const added: number[] = [];
    for (; index < lines.length && lines[index].kind !== "context"; index++) (lines[index].kind === "removed" ? removed : added).push(index);
    for (let pair = 0; pair < Math.min(removed.length, added.length); pair++) {
      const found = changedWords(lines[removed[pair]].text, lines[added[pair]].text);
      if (!found) continue;
      marks.set(removed[pair], found.removed);
      marks.set(added[pair], found.added);
    }
  }
  return marks;
}
