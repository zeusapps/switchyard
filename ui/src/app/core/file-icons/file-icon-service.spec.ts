import { TestBed } from "@angular/core/testing";
import { FileIconService } from "./file-icon-service";

describe("FileIconService", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("requests nothing until asked, then fetches the rules file", async () => {
    const rules = { file: "file" };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => rules });
    vi.stubGlobal("fetch", fetchMock);
    const service = TestBed.inject(FileIconService);
    expect(fetchMock).not.toHaveBeenCalled();

    await expect(service.load()).resolves.toEqual(rules);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("file-icons/rules.json");
  });

  it("fails when the rules cannot be fetched", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 404 }));
    await expect(TestBed.inject(FileIconService).load()).rejects.toThrow("404");
  });
});
