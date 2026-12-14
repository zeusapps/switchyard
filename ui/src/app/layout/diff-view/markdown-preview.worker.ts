/// <reference lib="webworker" />
import { makeMarkdownPreview, type MarkdownWorkerAnswer, type MarkdownWorkerRequest } from "./markdown-preview";

const cancelled = new Set<number>();
addEventListener("message", ({ data }: MessageEvent<MarkdownWorkerRequest>) => {
  if (data.type === "cancel") { cancelled.add(data.id); return; }
  try {
    const result = makeMarkdownPreview(data.request.oldText, data.request.newText, data.request.kinds, data.request.lines);
    if (!cancelled.delete(data.id)) postMessage({ type: "done", id: data.id, result } satisfies MarkdownWorkerAnswer);
  } catch (error) {
    if (!cancelled.delete(data.id)) postMessage({ type: "failed", id: data.id, message: error instanceof Error ? error.message : String(error) } satisfies MarkdownWorkerAnswer);
  }
});
