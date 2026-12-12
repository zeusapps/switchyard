/** The messages and results shared by the `Highlighter` service and its worker. */

/** A run of text of one line with its colors for the light and the dark theme. A null color is the theme's text color. */
export interface HighlightToken {
  text: string;
  light: string | null;
  dark: string | null;
}

/** The tokens of each line of both versions of a file. An empty list for a side means that it has no colors (plain text). */
export interface HighlightResult {
  oldLines: HighlightToken[][];
  newLines: HighlightToken[][];
  /** True when highlighting was skipped because a side is over 1 MiB or has a line over 5,000 characters. */
  skippedForSize?: boolean;
}

export interface HighlightRequest {
  /** The file's path, which decides the language. */
  path: string;
  /** The whole text of the old version, or null when the file did not exist. */
  oldText: string | null;
  newText: string | null;
}

export type ToWorker = { type: "highlight"; id: number; request: HighlightRequest } | { type: "cancel"; id: number };

export type FromWorker = { type: "done"; id: number; result: HighlightResult } | { type: "failed"; id: number; message: string };
