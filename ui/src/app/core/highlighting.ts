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

/**
 * The color theme that code is colored with for one mode, as the interface mapped it: the theme's ID, the backgrounds that code is
 * drawn on (context, added, removed, and the marks of changed words in added and removed lines) and the theme file itself, which the
 * interface has already read. Switchyard's own colors are null.
 */
export interface CodeTheme {
  id: string;
  backgrounds: readonly string[];
  source: unknown;
}

export interface CodeThemes {
  light: CodeTheme | null;
  dark: CodeTheme | null;
}

/** What a request names: the IDs of the themes, whose files the worker has been sent before. Null is Switchyard's own colors. */
export interface WorkerThemes {
  light: string | null;
  dark: string | null;
}

/** What the worker is sent: the request and the themes in use when it was made. */
export type WorkerRequest = HighlightRequest & { themes: WorkerThemes };

export type ToWorker =
  /** A theme file. The worker keeps it when the message arrives, even while it is busy, so a later request can name the theme. */
  | { type: "theme"; id: string; source: unknown }
  | { type: "highlight"; id: number; request: WorkerRequest }
  | { type: "cancel"; id: number };

export type FromWorker = { type: "done"; id: number; result: HighlightResult } | { type: "failed"; id: number; message: string };
