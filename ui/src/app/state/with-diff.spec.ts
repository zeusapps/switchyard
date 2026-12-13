import { TestBed } from "@angular/core/testing";
import { signalStore } from "@ngrx/signals";
import { Highlighter } from "../core/highlighter";
import { HighlightResult } from "../core/highlighting";
import { RepositoryService } from "../core/repository-service";
import { ChangeTarget, FileDiff } from "../core/repository-types";
import { FakeService, fakeService } from "./fake-repository-service";
import { withDiff } from "./with-diff";

const Store = signalStore({ providedIn: "root" }, withDiff());

const target: ChangeTarget = { kind: "commit", hash: "a".repeat(40) };
const file = { path: "src/a.ts", oldPath: null };

function textDiff(overrides: Partial<FileDiff> = {}): FileDiff {
  return {
    kind: "text",
    status: "modified",
    path: "src/a.ts",
    oldPath: null,
    oldMode: "100644",
    newMode: "100644",
    kinds: " -+",
    lines: ["same", "old", "new"],
    oldNoFinalNewline: false,
    newNoFinalNewline: false,
    oldSize: null,
    newSize: null,
    oldImage: null,
    newImage: null,
    oldTarget: null,
    newTarget: null,
    oldEndings: "LF",
    newEndings: "LF",
    conflicted: false,
    untracked: false,
    ...overrides,
  };
}

function setup(overrides: Partial<FakeService> = {}, highlight: Partial<Highlighter> = {}) {
  const highlighter = { highlight: vi.fn(async () => null), cancel: vi.fn(), ...highlight };
  TestBed.configureTestingModule({
    providers: [
      { provide: RepositoryService, useValue: fakeService({ fileDiff: async () => textDiff(), ...overrides }) },
      { provide: Highlighter, useValue: highlighter },
    ],
  });
  return { store: TestBed.inject(Store), highlighter };
}

describe("withDiff", () => {
  it("opens a diff, reads it with the whitespace setting and asks the highlighter for both versions", async () => {
    const fileDiff = vi.fn(async () => textDiff());
    const tokens: HighlightResult = { oldLines: [], newLines: [[{ text: "new", light: "#111", dark: "#eee" }]] };
    const { store, highlighter } = setup({ fileDiff }, { highlight: vi.fn(async () => tokens) });

    await store.openDiff("a", target, file, true);
    await vi.waitFor(() => expect(store.diffs()["a"].tokens).toEqual(tokens));

    expect(fileDiff).toHaveBeenCalledWith("a", target, file, { ignoreWhitespace: true, force: false }, expect.any(AbortSignal));
    expect(highlighter.highlight).toHaveBeenCalledWith("a", { path: "src/a.ts", oldText: "same\nold", newText: "same\nnew" });
    expect(store.diffs()["a"]).toMatchObject({ status: "ready", wholeFile: false });
  });

  it("does not highlight a file that is not text or has no lines", async () => {
    const { store, highlighter } = setup({ fileDiff: async () => textDiff({ kind: "binary", kinds: "", lines: [] }) });

    await store.openDiff("a", target, file, false);

    expect(store.diffs()["a"].diff?.kind).toBe("binary");
    expect(highlighter.highlight).not.toHaveBeenCalled();
  });

  it("keeps git's message when the read fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { store } = setup({ fileDiff: () => Promise.reject(new Error("fatal: bad revision")) });

    await store.openDiff("a", target, file, false);

    expect(store.diffs()["a"]).toMatchObject({ status: "failed", error: "fatal: bad revision", diff: null });
  });

  it("reads a file over the size limit only when asked, and reads again when the whitespace setting changes", async () => {
    const fileDiff = vi.fn(async (_id: string, _target: ChangeTarget, _file: unknown, options: { force: boolean }) =>
      options.force ? textDiff() : textDiff({ kind: "tooLarge", kinds: "", lines: [], oldSize: 6_000_000, newSize: 6_100_000 }),
    );
    const { store } = setup({ fileDiff });

    await store.openDiff("a", target, file, false);
    expect(store.diffs()["a"].diff?.kind).toBe("tooLarge");
    await store.showAnyway("a", false);
    expect(store.diffs()["a"].diff?.kind).toBe("text");
    await store.rereadDiff("a", true);

    expect(fileDiff.mock.calls.map((call) => call[3])).toEqual([
      { ignoreWhitespace: false, force: false },
      { ignoreWhitespace: false, force: true },
      { ignoreWhitespace: true, force: true },
    ]);
  });

  it("stops the older read and the highlighting when another file opens, and closing stops them too", async () => {
    const signals: AbortSignal[] = [];
    const fileDiff = vi.fn((_id: string, _target: ChangeTarget, _file: unknown, _options: unknown, signal?: AbortSignal) => {
      signals.push(signal!);
      return new Promise<FileDiff>(() => undefined);
    });
    const { store, highlighter } = setup({ fileDiff });

    void store.openDiff("a", target, file, false);
    void store.openDiff("a", target, { path: "b.ts", oldPath: null }, false);
    store.closeDiff("a");

    expect(signals.map((signal) => signal.aborted)).toEqual([true, true]);
    expect(highlighter.cancel).toHaveBeenCalledWith("a");
    expect(store.diffs()["a"]).toBeUndefined();
  });

  it("keeps the whole-file switch and the opened folds with the diff", async () => {
    const { store } = setup();
    await store.openDiff("a", target, file, false);

    store.setWholeFile("a", true);
    store.expandFold("a", 4, "above");
    store.expandFold("a", 4, "above");
    store.expandFold("a", 9, "all");

    expect(store.diffs()["a"].wholeFile).toBe(true);
    expect(store.diffs()["a"].folds).toEqual({ 4: { above: 40, below: 0, all: false }, 9: { above: 0, below: 0, all: true } });
  });
});
