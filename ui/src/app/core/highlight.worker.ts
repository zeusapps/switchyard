/// <reference lib="webworker" />
import { FromWorker, ToWorker } from "./highlighting";

// The worker of the `Highlighter` service. Shiki arrives with task 3.5; until then every file is plain text.
const cancelled = new Set<number>();

addEventListener("message", ({ data }: MessageEvent<ToWorker>) => {
  if (data.type === "cancel") {
    cancelled.add(data.id);
    return;
  }
  if (cancelled.delete(data.id)) return;
  const answer: FromWorker = { type: "done", id: data.id, result: { oldLines: [], newLines: [] } };
  postMessage(answer);
});
