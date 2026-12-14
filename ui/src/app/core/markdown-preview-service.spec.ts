import { TestBed } from "@angular/core/testing";
import { MARKDOWN_PREVIEW_WORKER, MarkdownPreviewService } from "./markdown-preview-service";
import { MarkdownWorkerAnswer, MarkdownWorkerRequest } from "../layout/diff-view/markdown-preview";

class TestWorker {
  readonly messages: MarkdownWorkerRequest[] = [];
  terminated = false;
  private readonly handlers = new Map<string, EventListener>();

  addEventListener(type: string, listener: EventListenerOrEventListenerObject): void {
    this.handlers.set(type, typeof listener === "function" ? listener : (event) => listener.handleEvent(event));
  }

  postMessage(message: MarkdownWorkerRequest): void { this.messages.push(message); }
  terminate(): void { this.terminated = true; }
  answer(data: MarkdownWorkerAnswer): void { this.handlers.get("message")?.({ data } as MessageEvent); }
  fail(): void { this.handlers.get("error")?.(new ErrorEvent("error")); }
}

const request = { oldText: "old", newText: "new", kinds: ["-", "+"], lines: ["old", "new"] };
const result = { root: [], changes: [], reason: null } as const;

describe("MarkdownPreviewService", () => {
  it("keeps one worker, correlates results and cancels superseded requests", async () => {
    const worker = new TestWorker();
    TestBed.configureTestingModule({ providers: [{ provide: MARKDOWN_PREVIEW_WORKER, useValue: () => worker }] });
    const service = TestBed.inject(MarkdownPreviewService);
    const first = service.render("tab|file.md", request);
    const second = service.render("tab|file.md", request);
    expect(worker.messages.map((message) => message.type)).toEqual(["render", "cancel", "render"]);
    worker.answer({ type: "done", id: 2, result });
    expect(await second).toEqual(result);
    expect(await first).toMatchObject({ root: [], changes: [], reason: null });
  });

  it("terminates a timed-out worker and uses a fresh one for the next document", async () => {
    vi.useFakeTimers();
    const firstWorker = new TestWorker(), secondWorker = new TestWorker();
    const workers = [firstWorker, secondWorker];
    TestBed.configureTestingModule({ providers: [{ provide: MARKDOWN_PREVIEW_WORKER, useValue: () => workers.shift()! }] });
    const service = TestBed.inject(MarkdownPreviewService);
    const first = service.render("one", request);
    await vi.advanceTimersByTimeAsync(5000);
    expect(firstWorker.terminated).toBe(true);
    expect((await first).reason).toContain("five second");
    const second = service.render("two", request);
    secondWorker.answer({ type: "done", id: 2, result });
    expect(await second).toEqual(result);
    vi.useRealTimers();
  });

  it("recovers after a worker error and rejects no later file", async () => {
    const firstWorker = new TestWorker(), nextWorker = new TestWorker();
    const workers = [firstWorker, nextWorker];
    TestBed.configureTestingModule({ providers: [{ provide: MARKDOWN_PREVIEW_WORKER, useValue: () => workers.shift()! }] });
    const service = TestBed.inject(MarkdownPreviewService);
    const first = service.render("one", request);
    firstWorker.fail();
    expect((await first).reason).toContain("could not be rendered");
    const next = service.render("two", request);
    nextWorker.answer({ type: "done", id: 2, result });
    expect(await next).toEqual(result);
  });

  it("reports worker creation failure to the caller for a source fallback", async () => {
    TestBed.configureTestingModule({ providers: [{ provide: MARKDOWN_PREVIEW_WORKER, useValue: () => { throw new Error("Worker unavailable"); } }] });
    const service = TestBed.inject(MarkdownPreviewService);
    await expect(service.render("tab|file.md", request)).rejects.toThrow("Worker unavailable");
  });
});
