import { TestBed } from "@angular/core/testing";
import { ApiClient, MarkdownView } from "../../core/api-client";
import { Highlighter } from "../../core/highlighter";
import { MarkdownPreviewService } from "../../core/markdown-preview-service";
import { RepositoryService } from "../../core/repository-service";
import { FileDiff } from "../../core/repository-types";
import { AppStore } from "../../state/app.store";
import { fakeService, tabs } from "../../state/fake-repository-service";
import { Actions } from "../overlays/actions";
import { openSpecChange, openSpecEntry, openSpecFolderOf } from "../openspec-list/openspec-fixtures";
import { DiffView } from "./diff-view";

function content(path: string, overrides: Partial<FileDiff> = {}): FileDiff {
  return {
    kind: "text", status: "unchanged", path: `openspec/${path}`, oldPath: null, oldMode: "100644", newMode: "100644", kinds: "  ", lines: ["# Plan", "text"],
    oldNoFinalNewline: false, newNoFinalNewline: false, oldSize: 12, newSize: 12, oldImage: null, newImage: null, oldTarget: null, newTarget: null,
    oldEndings: "LF", newEndings: "LF", conflicted: false, untracked: false, ...overrides,
  };
}

/** Opens a file of the OpenSpec folder as the list does, and draws the diff view. */
async function show(path: string, answer: Partial<FileDiff> = {}, markdownView: MarkdownView = "rendered", service: Parameters<typeof fakeService>[0] = {}) {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  const openSpecContent = vi.fn(async (_id: string, below: string, _options: { force: boolean }) => content(below, answer));
  const render = vi.fn(async () => ({ root: [], changes: [], reason: null }));
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiClient, useValue: { savePreferences: async () => ({}) } },
      { provide: RepositoryService, useValue: fakeService({ openSpec: async () => ({ setting: null, folder: openSpecFolderOf() }), openSpecContent, ...service }) },
      { provide: Highlighter, useValue: { highlight: async () => null, cancel: () => undefined } },
      { provide: MarkdownPreviewService, useValue: { render, cancel: () => undefined } },
      { provide: Actions, useValue: { registerDiff: () => () => undefined, say: () => undefined, keyOf: () => null } },
    ],
  });
  const store = TestBed.inject(AppStore);
  store.setMarkdownView(markdownView);
  store.applyTabs(tabs("a"));
  await store.loadOpenSpec("a");
  await store.openOpenSpecFile("a", path);
  const fixture = TestBed.createComponent(DiffView);
  fixture.detectChanges();
  await fixture.whenStable();
  const find = (testId: string) => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  return { fixture, find, openSpecContent, render, store };
}

describe("DiffView for a file of the OpenSpec folder", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shows a Markdown file rendered, without change marks, and says that it comes from the disk", async () => {
    const { find, openSpecContent, render } = await show("changes/dep-123/proposal.md");

    expect(openSpecContent.mock.calls[0][1]).toBe("changes/dep-123/proposal.md");
    expect(find("diff-path")!.textContent).toBe("openspec/changes/dep-123/proposal.md");
    expect(find("diff-target")!.textContent).toBe("On disk now");
    expect(find("diff-status")).toBeNull();
    expect(find("markdown-document")).not.toBeNull();
    expect(find("markdown-next-change")).toBeNull();
    expect(render).toHaveBeenCalledOnce();
  });

  it("shows a Markdown file as source when Source is the remembered view", async () => {
    const { find, render } = await show("changes/dep-123/tasks.md", {}, "source");

    expect(find("diff-viewport")).not.toBeNull();
    expect(find("markdown-document")).toBeNull();
    expect(render).not.toHaveBeenCalled();
  });

  it("shows a picture in the image preview", async () => {
    const { fixture } = await show("changes/dep-123/screenshots/a.png", { kind: "binary", kinds: "", lines: [], newImage: { mediaType: "image/png", data: "iVBORw0KGgo=" } });

    expect((fixture.nativeElement as HTMLElement).querySelector("app-raster-view")).not.toBeNull();
  });

  it("shows another text file as an unchanged file, with no diff layout and no write", async () => {
    const { find } = await show("changes/dep-123/notes.txt");

    expect(find("diff-viewport")).not.toBeNull();
    expect(find("layout-unified")).toBeNull();
    expect(find("choice-bar")).toBeNull();
  });

  it("describes a file over the size limit and reads it when the user asks", async () => {
    const { find, openSpecContent } = await show("changes/dep-123/log.txt", { kind: "tooLarge", kinds: "", lines: [], newSize: 9_000_000 });

    expect(find("diff-special")!.dataset["kind"]).toBe("tooLarge");
    find("show-anyway")!.click();

    expect(openSpecContent.mock.calls.at(-1)![2]).toEqual({ force: true });
  });

  it("goes to the next and the previous file of the folder by its buttons, past folders and links, and to none while the folder is folded", async () => {
    const inChange = (name: string) => `changes/dep-123/${name}`;
    const entries = [
      openSpecEntry(inChange("proposal.md")), openSpecEntry(inChange("design.md")), openSpecEntry(inChange("specs"), "folder"),
      openSpecEntry(inChange("shared"), "symbolicLink", "elsewhere"), openSpecEntry(inChange("tasks.md")),
    ];
    const { fixture, find, store } = await show(inChange("design.md"), {}, "source", {
      openSpec: async () => ({ setting: null, folder: openSpecFolderOf({ changes: [openSpecChange("dep-123")] }) }),
      openSpecFolder: async () => entries,
    });
    const button = (id: "previous-file" | "next-file") => find(id) as HTMLButtonElement;
    const go = async (id: "previous-file" | "next-file") => {
      button(id).click();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    // Not read yet: the rows do not show the file.
    expect([button("previous-file").disabled, button("next-file").disabled]).toEqual([true, true]);

    store.setFileListMode("openspec");
    await store.setOpenSpecFold("a", "changes/dep-123", true);
    fixture.detectChanges();
    await go("next-file");
    expect(find("diff-path")!.textContent).toBe(`openspec/${inChange("tasks.md")}`);
    expect([button("previous-file").disabled, button("next-file").disabled]).toEqual([false, true]);
    await go("previous-file");
    await go("previous-file");
    expect(find("diff-path")!.textContent).toBe(`openspec/${inChange("proposal.md")}`);
    expect([button("previous-file").disabled, button("next-file").disabled]).toEqual([true, false]);

    await store.setOpenSpecFold("a", "changes/dep-123", false);
    fixture.detectChanges();
    expect([button("previous-file").disabled, button("next-file").disabled]).toEqual([true, true]);
  });
});
