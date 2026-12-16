import { Injectable, InjectionToken, inject } from "@angular/core";
import { CodeThemes, FromWorker, HighlightRequest, HighlightResult, ToWorker, WorkerThemes } from "./highlighting";

/** The way the worker is made, so that a test can use a fake. */
export const HIGHLIGHT_WORKER = new InjectionToken<() => Worker>("HIGHLIGHT_WORKER", {
  providedIn: "root",
  factory: () => () => new Worker(new URL("./highlight.worker", import.meta.url), { type: "module" }),
});

interface Waiting {
  key: string;
  done: (result: HighlightResult | null) => void;
}

/**
 * Colors a file's old and new text in a web worker, so that highlighting never stops the window. A request is made for a key (the
 * open diff of a tab); a newer request with the same key, or `cancel`, ends the older one, which then answers null. The worker is
 * made on the first request. Only the store's features use this service.
 */
@Injectable({ providedIn: "root" })
export class Highlighter {
  private readonly createWorker = inject(HIGHLIGHT_WORKER);
  private worker: Worker | undefined;
  private next = 0;
  private readonly waiting = new Map<number, Waiting>();
  private readonly latest = new Map<string, number>();
  private themes: CodeThemes = { light: null, dark: null };
  /** The IDs of the themes that the current worker has received a theme file for. */
  private readonly sentThemes = new Set<string>();

  /** The color themes that the next requests use. A request that is already running keeps the ones it was made with. */
  setThemes(themes: CodeThemes): void {
    this.themes = themes;
  }

  /** Resolves with the tokens, or null when the request was replaced, cancelled or could not be done. */
  highlight(key: string, request: HighlightRequest): Promise<HighlightResult | null> {
    this.cancel(key);
    if (tooLargeToHighlight(request)) {
      return Promise.resolve({ oldLines: [], newLines: [], skippedForSize: true });
    }
    const worker = this.start();
    const id = ++this.next;
    this.latest.set(key, id);
    return new Promise((done) => {
      this.waiting.set(id, { key, done });
      const themes = this.sendThemes(worker);
      const message: ToWorker = { type: "highlight", id, request: { ...request, themes } };
      worker.postMessage(message);
    });
  }

  /** Sends the theme files that this worker has not got yet, each in a message of its own before the request, and returns the IDs the request names. */
  private sendThemes(worker: Worker): WorkerThemes {
    for (const theme of [this.themes.light, this.themes.dark]) {
      if (!theme || this.sentThemes.has(theme.id)) continue;
      this.sentThemes.add(theme.id);
      const message: ToWorker = { type: "theme", id: theme.id, source: theme.source };
      worker.postMessage(message);
    }
    return { light: this.themes.light?.id ?? null, dark: this.themes.dark?.id ?? null };
  }

  /** Ends the running request of a key, if any. */
  cancel(key: string): void {
    const id = this.latest.get(key);
    if (id === undefined) return;
    this.latest.delete(key);
    const waiting = this.waiting.get(id);
    if (!waiting) return;
    this.waiting.delete(id);
    waiting.done(null);
    const message: ToWorker = { type: "cancel", id };
    this.worker?.postMessage(message);
  }

  private start(): Worker {
    if (this.worker) return this.worker;
    const worker = this.createWorker();
    worker.addEventListener("message", ({ data }: MessageEvent<FromWorker>) => this.answer(data));
    worker.addEventListener("error", () => this.failAll());
    this.worker = worker;
    return worker;
  }

  private answer(message: FromWorker): void {
    const waiting = this.waiting.get(message.id);
    if (!waiting) return;
    this.waiting.delete(message.id);
    if (this.latest.get(waiting.key) === message.id) this.latest.delete(waiting.key);
    if (message.type === "failed") console.error(message.message);
    waiting.done(message.type === "done" ? message.result : null);
  }

  /** The worker broke. What waits gets no tokens and the next request starts a new worker. */
  private failAll(): void {
    this.worker?.terminate();
    this.worker = undefined;
    this.sentThemes.clear();
    const waiting = [...this.waiting.values()];
    this.waiting.clear();
    this.latest.clear();
    for (const entry of waiting) entry.done(null);
  }
}

/** Keep generated and minified files readable without asking Shiki's TextMate grammars to process them. */
function tooLargeToHighlight(request: HighlightRequest): boolean {
  const encoder = new TextEncoder();
  const sides = [request.oldText, request.newText].filter((text): text is string => text !== null);
  return sides.some((text) => encoder.encode(text).byteLength > 1024 * 1024 || /[^\n]{5001}/.test(text));
}
