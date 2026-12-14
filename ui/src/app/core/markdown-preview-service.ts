import { Injectable, InjectionToken, inject } from "@angular/core";
import type { MarkdownPreview, MarkdownPreviewRequest, MarkdownWorkerAnswer, MarkdownWorkerRequest } from "../layout/diff-view/markdown-preview";

export const MARKDOWN_PREVIEW_WORKER = new InjectionToken<() => Worker>("MARKDOWN_PREVIEW_WORKER", {
  providedIn: "root",
  factory: () => () => new Worker(new URL("../layout/diff-view/markdown-preview.worker", import.meta.url), { type: "module" }),
});

@Injectable({ providedIn: "root" })
export class MarkdownPreviewService {
  private readonly createWorker = inject(MARKDOWN_PREVIEW_WORKER);
  private worker: Worker | null = null;
  private nextId = 0;
  private readonly pending = new Map<number, { key: string; resolve: (value: MarkdownPreview) => void; timer: ReturnType<typeof setTimeout> }>();
  private readonly latest = new Map<string, number>();

  async render(key: string, request: MarkdownPreviewRequest): Promise<MarkdownPreview> {
    this.cancel(key);
    const worker = this.getWorker();
    const id = ++this.nextId;
    this.latest.set(key, id);
    return new Promise((resolve) => {
      const timer = setTimeout(() => this.fail(id, "Markdown preview exceeded the five second processing limit."), 5000);
      this.pending.set(id, { key, resolve, timer });
      worker.postMessage({ type: "render", id, request } satisfies MarkdownWorkerRequest);
    });
  }

  cancel(key: string): void {
    const id = this.latest.get(key);
    if (id === undefined) return;
    this.latest.delete(key);
    this.worker?.postMessage({ type: "cancel", id } satisfies MarkdownWorkerRequest);
    this.fail(id, "");
  }

  private getWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = this.createWorker();
    worker.addEventListener("message", ({ data }: MessageEvent<MarkdownWorkerAnswer>) => {
      const item = this.pending.get(data.id);
      if (!item) return;
      this.pending.delete(data.id);
      clearTimeout(item.timer);
      if (this.latest.get(item.key) === data.id) this.latest.delete(item.key);
      item.resolve(data.type === "done" ? data.result : { root: [], changes: [], reason: data.message });
      if (data.type === "failed") {
        worker.terminate();
        if (this.worker === worker) this.worker = null;
      }
    });
    worker.addEventListener("error", () => {
      worker.terminate();
      this.worker = null;
      for (const id of this.pending.keys()) this.fail(id, "Markdown preview could not be rendered.");
    });
    this.worker = worker;
    return worker;
  }

  private fail(id: number, reason: string): void {
    const item = this.pending.get(id);
    if (!item) return;
    this.pending.delete(id);
    clearTimeout(item.timer);
    if (this.latest.get(item.key) === id) this.latest.delete(item.key);
    item.resolve({ root: [], changes: [], reason: reason || null });
    if (reason.includes("five second")) { this.worker?.terminate(); this.worker = null; }
  }
}
