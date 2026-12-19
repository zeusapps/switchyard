import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { AppStore } from "../../state/app.store";
import { Actions } from "../overlays/actions";
import { DiffView } from "./diff-view";

const diffOf = (hash: string) => ({ path: "f.txt", hash, kind: "text", lines: [], kinds: "" });
const openOf = (hash: string) => ({ target: { kind: "unstaged" }, file: { path: "f.txt", oldPath: null }, diff: diffOf(hash) });

describe("DiffView writes", () => {
  it("sends the hash of the read that the lines were chosen in, even when a newer read has landed but not been drawn", async () => {
    const activeDiff = signal<unknown>(openOf("old"));
    const writeLines = vi.fn(async () => null);
    const store = {
      activeDiff,
      activeId: () => "tab",
      activeChosen: () => null,
      activeChanges: () => null,
      codeThemes: () => null,
      overlay: () => null,
      writes: () => ({}),
      diffLayout: () => "unified",
      ignoreWhitespace: () => false,
      writeLines,
      loadFileIcons: vi.fn(),
      fileIconFor: () => () => null,
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: AppStore, useValue: store },
        { provide: Actions, useValue: { registerDiff: () => () => undefined } },
      ],
    });
    TestBed.overrideTemplate(DiffView, "");
    const fixture = TestBed.createComponent(DiffView);
    fixture.detectChanges();
    activeDiff.set(openOf("new"));

    (fixture.componentInstance as unknown as { actOnHunk(action: string, hunk: { changed: number[] }): void }).actOnHunk("stage", { changed: [3] });
    await Promise.resolve();

    expect(writeLines).toHaveBeenCalledWith("tab", "stage", expect.objectContaining({ hash: "old", lines: [3] }));
  });
});
