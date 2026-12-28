import { TestBed } from "@angular/core/testing";
import { signalStore } from "@ngrx/signals";
import { Highlighter } from "../core/highlighter";
import { HighlightResult } from "../core/highlighting";
import { MarkdownPreviewService } from "../core/markdown-preview-service";
import { MarkdownPreview } from "../layout/diff-view/markdown-preview";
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

function setup(overrides: Partial<FakeService> = {}, highlight: Partial<Highlighter> = {}, markdownOverride?: { render: ReturnType<typeof vi.fn>; cancel: ReturnType<typeof vi.fn> }) {
  const highlighter = { highlight: vi.fn(async () => null), cancel: vi.fn(), ...highlight };
  const markdown = markdownOverride ?? { render: vi.fn(async (): Promise<MarkdownPreview> => ({ root: [], changes: [], reason: null })), cancel: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      { provide: RepositoryService, useValue: fakeService({ fileDiff: async () => textDiff(), ...overrides }) },
      { provide: Highlighter, useValue: highlighter },
      { provide: MarkdownPreviewService, useValue: markdown },
    ],
  });
  return { store: TestBed.inject(Store), highlighter, markdown };
}

describe("withDiff", () => {
  it("reads an unchanged file from its content and highlights only its one version", async () => {
    const fileContent = vi.fn(async () => textDiff({ status: "unchanged", kinds: "  ", lines: ["one", "two"] }));
    const fileDiff = vi.fn(async () => textDiff());
    const { store, highlighter } = setup({ fileContent, fileDiff });

    await store.openDiff("a", target, { ...file, unchanged: true, status: "unchanged" }, true);
    await vi.waitFor(() => expect(highlighter.highlight).toHaveBeenCalled());

    expect(fileContent).toHaveBeenCalledWith("a", target, expect.objectContaining({ path: "src/a.ts" }), { force: false }, expect.any(AbortSignal));
    expect(fileDiff).not.toHaveBeenCalled();
    expect(highlighter.highlight).toHaveBeenCalledWith("a", { path: "src/a.ts", oldText: "", newText: "one\ntwo" });
  });

  it("reads an unchanged file above the size limit only after the user asks, and keeps git's message for a file that is gone", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const fileContent = vi.fn(async (_id: string, _target: ChangeTarget, _file: unknown, options: { force: boolean }) =>
      options.force ? textDiff({ status: "unchanged" }) : textDiff({ kind: "tooLarge", status: "unchanged", kinds: "", lines: [] }),
    );
    const { store } = setup({ fileContent });

    await store.openDiff("a", target, { ...file, unchanged: true }, false);
    expect(store.diffs()["a"].diff?.kind).toBe("tooLarge");
    await store.showAnyway("a", false);
    expect(store.diffs()["a"].diff?.kind).toBe("text");
    expect(fileContent).toHaveBeenLastCalledWith("a", target, expect.anything(), { force: true }, expect.any(AbortSignal));

    fileContent.mockRejectedValueOnce(new Error("The file is not in this version."));
    await store.rereadDiff("a", false);
    expect(store.diffs()["a"]).toMatchObject({ status: "failed", error: "The file is not in this version." });
  });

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

  it("colors an open diff again with new themes and keeps the rows, the folds and the whole-file switch", async () => {
    const before: HighlightResult = { oldLines: [], newLines: [[{ text: "new", light: "#111111", dark: "#eeeeee" }]] };
    const after: HighlightResult = { oldLines: [], newLines: [[{ text: "new", light: "#222222", dark: "#dddddd" }]] };
    const highlight = vi.fn<Highlighter["highlight"]>(async () => before);
    const { store } = setup({}, { highlight });
    await store.openDiff("a", target, file, false);
    await vi.waitFor(() => expect(store.diffs()["a"].tokens).toEqual(before));
    store.setWholeFile("a", true);
    store.expandFold("a", 3, "below");
    const open = store.diffs()["a"];

    highlight.mockImplementation(async () => after);
    store.recolorDiffs();

    // The colors are replaced only when the new ones arrive; nothing else of the diff changes.
    expect(store.diffs()["a"].tokens).toEqual(before);
    await vi.waitFor(() => expect(store.diffs()["a"].tokens).toEqual(after));
    expect(store.diffs()["a"]).toEqual({ ...open, tokens: after });
    expect(highlight).toHaveBeenCalledTimes(2);
  });

  it("does not color again a diff that is still loading, is not text or is shown as rendered Markdown", async () => {
    const highlight = vi.fn<Highlighter["highlight"]>(async () => null);
    const { store } = setup({ fileDiff: async () => textDiff({ kind: "binary", kinds: "", lines: [] }) }, { highlight });
    await store.openDiff("a", target, file, false);
    store.recolorDiffs();
    expect(highlight).not.toHaveBeenCalled();
  });

  it("does not highlight a file that is not text or has no lines", async () => {
    const { store, highlighter } = setup({ fileDiff: async () => textDiff({ kind: "binary", kinds: "", lines: [] }) });

    await store.openDiff("a", target, file, false);

    expect(store.diffs()["a"].diff?.kind).toBe("binary");
    expect(highlighter.highlight).not.toHaveBeenCalled();
  });

  it("keeps conflicted and special Markdown files on the source path", async () => {
    let reads = 0;
    const fileDiff = vi.fn(async (_id: string, _target: ChangeTarget, _file: unknown, _options: { ignoreWhitespace: boolean }) => reads++ === 0
      ? textDiff({ path: "guide.md", conflicted: true, kinds: "-+", lines: ["old", "new"] })
      : textDiff({ path: "guide.md", kind: "binary", kinds: "", lines: [] }));
    const { store, markdown } = setup({ fileDiff });
    await store.openDiff("a", target, { path: "guide.md", oldPath: null, conflicted: true }, true, "rendered");
    expect(store.diffs()["a"].diff).toMatchObject({ kind: "text", conflicted: true });
    expect(markdown.render).not.toHaveBeenCalled();
    expect(fileDiff.mock.calls[0][3]).toMatchObject({ ignoreWhitespace: true });

    await store.openDiff("a", target, { path: "guide.md", oldPath: null }, false, "rendered");
    expect(store.diffs()["a"].diff?.kind).toBe("binary");
    expect(markdown.render).not.toHaveBeenCalled();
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

  it("keeps Whole file for the next files until it is switched back", async () => {
    const { store } = setup();
    await store.openDiff("a", target, file, false);
    store.setWholeFile("a", true);
    await store.openDiff("a", target, file, false);
    expect(store.diffs()["a"].wholeFile).toBe(true);
    store.setWholeFile("a", false);
    await store.openDiff("a", target, file, false);
    expect(store.diffs()["a"].wholeFile).toBe(false);
  });

  it("uses an unfiltered Markdown diff, retains Git newline metadata, and does not highlight while rendered", async () => {
    const fileDiff = vi.fn(async () => textDiff({ path: "README.MD", kinds: "-+", lines: ["old", "new"], oldNoFinalNewline: true, newNoFinalNewline: true }));
    const { store, highlighter, markdown } = setup({ fileDiff });
    await store.openDiff("a", target, { path: "README.MD", oldPath: null }, true, "rendered");

    expect(fileDiff).toHaveBeenCalledWith("a", target, { path: "README.MD", oldPath: null }, { ignoreWhitespace: false, force: false }, expect.any(AbortSignal));
    expect(markdown.render).toHaveBeenCalledWith("a|README.MD", { oldText: "old", newText: "new", kinds: ["-", "+"], lines: ["old", "new"] });
    expect(highlighter.highlight).not.toHaveBeenCalled();
    expect(store.diffs()["a"].diff).toMatchObject({ oldNoFinalNewline: true, newNoFinalNewline: true });
  });

  it("uses the resulting path when a rename changes a file to Markdown", async () => {
    const { store, markdown } = setup({ fileDiff: async () => textDiff({ path: "guide.MARKDOWN", oldPath: "guide.txt", kinds: "-+", lines: ["old", "new"] }) });
    await store.openDiff("a", target, { path: "guide.MARKDOWN", oldPath: "guide.txt" }, false, "rendered");
    expect(markdown.render).toHaveBeenCalledTimes(1);
  });

  it("keeps each tab's Markdown view independent", async () => {
    const { store } = setup({ fileDiff: async (_id: string, _target: ChangeTarget, file: { path: string }) => textDiff({ path: file.path }) });
    await store.openDiff("source-tab", target, { path: "guide.md", oldPath: null }, false, "source");
    await store.openDiff("rendered-tab", target, { path: "guide.md", oldPath: null }, false, "rendered");

    expect(store.diffs()["source-tab"].markdownView).toBe("source");
    expect(store.diffs()["rendered-tab"].markdownView).toBe("rendered");
  });

  it("includes the original final newline on each rendered side", async () => {
    const markdown = { render: vi.fn(async (_key: string, _request: unknown): Promise<MarkdownPreview> => ({ root: [], changes: [], reason: null })), cancel: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: RepositoryService, useValue: fakeService({ fileDiff: async () => textDiff({ path: "guide.md", kinds: "-+", lines: ["old", "new"], oldNoFinalNewline: false, newNoFinalNewline: false }) }) },
        { provide: Highlighter, useValue: { highlight: vi.fn(async () => null), cancel: vi.fn() } },
        { provide: MarkdownPreviewService, useValue: markdown },
      ],
    });
    const store = TestBed.inject(Store);
    await store.openDiff("a", target, { path: "guide.md", oldPath: null }, false, "rendered");
    expect(markdown.render.mock.calls[0][1]).toMatchObject({ oldText: "old\n", newText: "new\n" });
  });

  it("preserves absent sides, a one-line blank file, and final blank lines when reconstructing Markdown text", async () => {
    const markdownService = { render: vi.fn(async (_key: string, _request: unknown): Promise<MarkdownPreview> => ({ root: [], changes: [], reason: null })), cancel: vi.fn() };
    let response = textDiff({ status: "added", path: "guide.md", kinds: "+", lines: [""], newNoFinalNewline: false });
    const { store } = setup({ fileDiff: async () => response }, {}, markdownService);
    await store.openDiff("a", target, { path: "guide.md", oldPath: null }, false, "rendered");
    expect(markdownService.render.mock.calls[0][1]).toMatchObject({ oldText: null, newText: "\n" });

    response = textDiff({ status: "deleted", path: "guide.md", kinds: "-", lines: ["old"], oldNoFinalNewline: false });
    await store.openDiff("a", target, { path: "guide.md", oldPath: null }, false, "rendered");
    expect(markdownService.render.mock.calls[1][1]).toMatchObject({ oldText: "old\n", newText: null });

    response = textDiff({ path: "guide.md", kinds: "--++", lines: ["old", "", "new", ""], oldNoFinalNewline: false, newNoFinalNewline: false });
    await store.openDiff("a", target, { path: "guide.md", oldPath: null }, false, "rendered");
    expect(markdownService.render.mock.calls[2][1]).toMatchObject({ oldText: "old\n\n", newText: "new\n\n" });
  });

  it("does not start the renderer for an over-budget Markdown file after Show anyway", async () => {
    const huge = "x".repeat(1_048_577);
    const fileDiff = vi.fn(async (_id: string, _target: ChangeTarget, _file: unknown, options: { force: boolean }) =>
      options.force ? textDiff({ path: "large.md", kinds: "-+", lines: [huge, huge] }) : textDiff({ path: "large.md", kind: "tooLarge", kinds: "", lines: [] }),
    );
    const { store, markdown } = setup({ fileDiff });
    await store.openDiff("a", target, { path: "large.md", oldPath: null }, false, "source");
    expect(store.diffs()["a"].diff?.kind).toBe("tooLarge");
    await store.showAnyway("a", false);
    expect(fileDiff.mock.calls.map((call) => call[3].force)).toEqual([false, true]);

    await store.setOpenMarkdownView("a", "rendered", false);

    expect(markdown.render).not.toHaveBeenCalled();
    expect(store.diffs()["a"]).toMatchObject({ markdownView: "source", markdownPreview: { reason: expect.stringContaining("1 MiB") } });
  });

  it("reuses a matching text diff when switching from Source to Rendered and restores the source filter", async () => {
    const fileDiff = vi.fn(async (_id: string, _target: ChangeTarget, _file: unknown, _options: { ignoreWhitespace: boolean; force: boolean }) => textDiff({ path: "guide.markdown", kinds: "-+", lines: ["old", "new"] }));
    const { store, highlighter, markdown } = setup({ fileDiff });
    await store.openDiff("a", target, { path: "guide.markdown", oldPath: null }, false, "source");
    expect(highlighter.highlight).toHaveBeenCalled();
    await store.setOpenMarkdownView("a", "rendered", true);
    expect(fileDiff).toHaveBeenCalledTimes(1);
    expect(fileDiff.mock.calls[0][3]).toMatchObject({ ignoreWhitespace: false });
    expect(highlighter.highlight).toHaveBeenCalledTimes(1);
    expect(markdown.render).toHaveBeenCalledTimes(1);
    await store.setOpenMarkdownView("a", "source", true);
    expect(fileDiff).toHaveBeenCalledTimes(2);
    expect(fileDiff.mock.calls[1][3]).toMatchObject({ ignoreWhitespace: true });
  });

  it("rereads filtered whitespace-only Markdown without the filter when switching to Rendered", async () => {
    const fileDiff = vi.fn(async (_id: string, _target: ChangeTarget, _file: unknown, options: { ignoreWhitespace: boolean }) =>
      options.ignoreWhitespace
        ? textDiff({ kind: "whitespaceOnly", path: "guide.md", kinds: "", lines: [] })
        : textDiff({ path: "guide.md", kinds: "-+", lines: ["- item", "  - nested"] }),
    );
    const { store, markdown } = setup({ fileDiff });
    await store.openDiff("a", target, { path: "guide.md", oldPath: null }, true, "source");
    expect(store.diffs()["a"].diff?.kind).toBe("whitespaceOnly");

    await store.setOpenMarkdownView("a", "rendered", true);

    expect(fileDiff.mock.calls.map((call) => call[3].ignoreWhitespace)).toEqual([true, false]);
    expect(markdown.render).toHaveBeenCalledTimes(1);
    expect(store.diffs()["a"]).toMatchObject({ markdownView: "rendered", diff: { kind: "text" } });
  });

  it("restores the user's whitespace filter after a failed explicit Rendered retry", async () => {
    const fileDiff = vi.fn(async (_id: string, _target: ChangeTarget, _file: unknown, _options: { ignoreWhitespace: boolean }) => textDiff({ path: "guide.md", kinds: "-+", lines: ["old", "new"] }));
    const { store, markdown } = setup({ fileDiff });
    markdown.render.mockResolvedValue({ root: [], changes: [], reason: "The preview could not be built." });
    await store.openDiff("a", target, { path: "guide.md", oldPath: null }, true, "source");

    await store.setOpenMarkdownView("a", "rendered", true);

    expect(fileDiff.mock.calls.map((call) => call[3].ignoreWhitespace)).toEqual([true, false, true]);
    expect(store.diffs()["a"]).toMatchObject({ markdownView: "source", diffIgnoreWhitespace: true, markdownPreview: { reason: "The preview could not be built." } });
  });

  it("cancels a stale preview when the selected path changes and does not preview renamed non-Markdown files", async () => {
    const pending = new Promise<{ root: []; changes: []; reason: null }>(() => undefined);
    const markdown = { render: vi.fn((_key: string, _request: unknown): Promise<MarkdownPreview> => pending), cancel: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: RepositoryService, useValue: fakeService({ fileDiff: async (_id: string, _target: ChangeTarget, file: { path: string }) => textDiff({ path: file.path }) }) },
        { provide: Highlighter, useValue: { highlight: vi.fn(async () => null), cancel: vi.fn() } },
        { provide: MarkdownPreviewService, useValue: markdown },
      ],
    });
    const store = TestBed.inject(Store);
    void store.openDiff("a", target, { path: "guide.md", oldPath: null }, false, "rendered");
    await vi.waitFor(() => expect(markdown.render).toHaveBeenCalledTimes(1));
    void store.openDiff("a", target, { path: "guide.txt", oldPath: "guide.md" }, false, "rendered");
    expect(markdown.cancel).toHaveBeenCalledWith("a|guide.md");
    await vi.waitFor(() => expect(store.diffs()["a"].file.path).toBe("guide.txt"));
    expect(markdown.render).toHaveBeenCalledTimes(1);
  });

  it("falls back to Source on an over-budget preview without retrying the renderer", async () => {
    const fileDiff = vi.fn(async (_id: string, _target: ChangeTarget, _file: unknown, _options: { ignoreWhitespace: boolean; force: boolean }) => textDiff({ path: "readme.md" }));
    const { store, markdown } = setup({ fileDiff });
    markdown.render.mockResolvedValue({ root: [], changes: [], reason: "Markdown preview exceeds the 1 MiB per side limit." });
    await store.openDiff("a", target, { path: "readme.md", oldPath: null }, true, "rendered");
    expect(store.diffs()["a"].markdownView).toBe("source");
    expect(store.diffs()["a"].markdownPreview?.reason).toContain("1 MiB");
    expect(markdown.render).toHaveBeenCalledTimes(1);
    await store.setOpenMarkdownView("a", "source", true);
    expect(store.diffs()["a"].markdownView).toBe("source");
    expect(fileDiff.mock.calls.at(-1)?.[3]).toMatchObject({ ignoreWhitespace: true });
    expect(markdown.render).toHaveBeenCalledTimes(1);
  });

  it("keeps the source diff when preview worker creation fails", async () => {
    const fileDiff = vi.fn(async (_id: string, _target: ChangeTarget, _file: unknown, _options: { ignoreWhitespace: boolean; force: boolean }) => textDiff({ path: "guide.md" }));
    const { store, markdown } = setup({ fileDiff });
    markdown.render.mockRejectedValue(new Error("Worker unavailable"));
    await store.openDiff("a", target, { path: "guide.md", oldPath: null }, false, "rendered");
    expect(store.diffs()["a"]).toMatchObject({ status: "ready", markdownView: "source", diff: { kind: "text" } });
    expect(store.diffs()["a"].markdownPreview?.reason).toContain("Worker unavailable");
  });
});
