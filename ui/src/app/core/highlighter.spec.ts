import { TestBed } from "@angular/core/testing";
import { HIGHLIGHT_WORKER, Highlighter } from "./highlighter";
import { FromWorker, HighlightRequest, ToWorker } from "./highlighting";

class FakeWorker {
  readonly sent: ToWorker[] = [];
  private readonly listeners: Record<string, ((event: unknown) => void)[]> = {};
  terminated = false;

  postMessage(message: ToWorker): void {
    this.sent.push(message);
  }

  addEventListener(type: string, listener: (event: unknown) => void): void {
    (this.listeners[type] ??= []).push(listener);
  }

  terminate(): void {
    this.terminated = true;
  }

  reply(message: FromWorker): void {
    for (const listener of this.listeners["message"] ?? []) listener({ data: message });
  }

  fail(): void {
    for (const listener of this.listeners["error"] ?? []) listener({});
  }
}

const request: HighlightRequest = { path: "a.ts", oldText: "a", newText: "b" };
const result = { oldLines: [[{ text: "a", light: null, dark: null }]], newLines: [] };

function setup() {
  const workers: FakeWorker[] = [];
  TestBed.configureTestingModule({
    providers: [{ provide: HIGHLIGHT_WORKER, useValue: () => workers[workers.push(new FakeWorker()) - 1] }],
  });
  return { highlighter: TestBed.inject(Highlighter), workers };
}

describe("Highlighter", () => {
  it("makes the worker on the first request and returns what it answers", async () => {
    const { highlighter, workers } = setup();
    expect(workers).toHaveLength(0);

    const pending = highlighter.highlight("tab", request);
    const [sent] = workers[0].sent;
    workers[0].reply({ type: "done", id: (sent as { id: number }).id, result });

    expect(await pending).toEqual(result);
    expect(sent).toMatchObject({ type: "highlight", request });
  });

  it("sends a theme file to the worker once, in a message before the first request that names it", () => {
    const { highlighter, workers } = setup();
    const nord = { id: "nord", backgrounds: ["#2e3440"], source: { type: "dark" } };

    void highlighter.highlight("tab", request);
    highlighter.setThemes({ light: null, dark: nord });
    void highlighter.highlight("other", request);
    void highlighter.highlight("third", request);

    const sent = workers[0].sent;
    expect(sent.map((message) => (message as { type: string }).type)).toEqual(["highlight", "theme", "highlight", "highlight"]);
    expect(sent[0]).toMatchObject({ request: { themes: { light: null, dark: null } } });
    expect(sent[1]).toEqual({ type: "theme", id: "nord", source: { type: "dark" } });
    expect(sent[2]).toMatchObject({ request: { ...request, themes: { light: null, dark: "nord" } } });
    expect(sent[3]).toMatchObject({ request: { themes: { light: null, dark: "nord" } } });
  });

  it("sends the theme files again to a worker that replaces a broken one", () => {
    const { highlighter, workers } = setup();
    highlighter.setThemes({ light: null, dark: { id: "nord", backgrounds: ["#2e3440"], source: { type: "dark" } } });

    void highlighter.highlight("tab", request);
    workers[0].fail();
    void highlighter.highlight("tab", request);

    expect(workers).toHaveLength(2);
    expect(workers[1].sent[0]).toMatchObject({ type: "theme", id: "nord" });
  });

  it("skips files over the size or line limit without creating a worker", async () => {
    const { highlighter, workers } = setup();
    const tooManyBytes = await highlighter.highlight("large", { ...request, newText: "x".repeat(1024 * 1024 + 1) });
    const tooLongLine = await highlighter.highlight("minified", { ...request, newText: "x".repeat(5001) });

    expect(tooManyBytes).toEqual({ oldLines: [], newLines: [], skippedForSize: true });
    expect(tooLongLine).toEqual({ oldLines: [], newLines: [], skippedForSize: true });
    expect(workers).toHaveLength(0);
  });

  it("ends an older request of the same key when a newer one comes, and tells the worker", async () => {
    const { highlighter, workers } = setup();

    const older = highlighter.highlight("tab", request);
    const newer = highlighter.highlight("tab", { ...request, path: "b.ts" });
    const [first, cancel, second] = workers[0].sent as { type: string; id: number }[];
    workers[0].reply({ type: "done", id: second.id, result });

    expect(await older).toBeNull();
    expect(await newer).toEqual(result);
    expect(cancel).toEqual({ type: "cancel", id: first.id });
  });

  it("keeps the requests of other keys, and cancel ends only its own", async () => {
    const { highlighter, workers } = setup();

    const one = highlighter.highlight("one", request);
    const two = highlighter.highlight("two", request);
    highlighter.cancel("one");
    const [, second] = workers[0].sent as { id: number }[];
    workers[0].reply({ type: "done", id: second.id, result });

    expect(await one).toBeNull();
    expect(await two).toEqual(result);
  });

  it("answers null for a failure, and starts a new worker after the worker broke", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { highlighter, workers } = setup();

    const failed = highlighter.highlight("tab", request);
    workers[0].reply({ type: "failed", id: (workers[0].sent[0] as { id: number }).id, message: "no grammar" });
    expect(await failed).toBeNull();

    const broken = highlighter.highlight("tab", request);
    workers[0].fail();
    expect(await broken).toBeNull();
    expect(workers[0].terminated).toBe(true);

    void highlighter.highlight("tab", request);
    expect(workers).toHaveLength(2);
  });
});
