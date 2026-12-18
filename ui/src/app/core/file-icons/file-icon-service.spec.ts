import { TestBed } from "@angular/core/testing";
import { FileIconService } from "./file-icon-service";
import { IconRules } from "./file-icon-rules";

const rules = { file: "file", folder: "folder", folderOpen: "folder-open", fileNames: {}, fileExtensions: { ts: "typescript" }, languageIds: {}, folderNames: {}, folderNamesOpen: {}, languages: {}, light: { fileNames: {}, fileExtensions: {}, languageIds: {}, folderNames: {}, folderNamesOpen: {} } } satisfies IconRules;

describe("FileIconService", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("requests nothing until first use, then fetches the rules once and answers from them", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => rules });
    vi.stubGlobal("fetch", fetchMock);
    const service = TestBed.inject(FileIconService);
    expect(fetchMock).not.toHaveBeenCalled();

    expect(service.iconFor("a.ts", "file", "dark")).toBeNull();
    await vi.waitFor(() => expect(service.iconFor("a.ts", "file", "dark")).toBe("typescript"));
    service.iconFor("b.ts", "file", "light");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("file-icons/rules.json");
  });

  it("keeps answering no icon, without a second request, when the rules cannot be loaded", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 404 });
    vi.stubGlobal("fetch", fetchMock);
    const service = TestBed.inject(FileIconService);

    expect(service.iconFor("a.ts", "file", "dark")).toBeNull();
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve));
    expect(service.iconFor("a.ts", "file", "dark")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
