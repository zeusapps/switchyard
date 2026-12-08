import { ApiClient } from "./api-client";

describe("ApiClient", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("saves preferences as a PUT with only the changed fields", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ theme: "dark", sidebarWidth: 300, detailsWidth: 360 }) });
    vi.stubGlobal("fetch", fetchMock);

    await new ApiClient().savePreferences({ sidebarWidth: 300 });

    const [path, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(path).toBe("/api/preferences");
    expect(init.method).toBe("PUT");
    expect(init.body).toBe('{"sidebarWidth":300}');
  });

  it("rejects when the backend answers with an error status", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 401 }));

    await expect(new ApiClient().info()).rejects.toThrow("GET /api/info returned 401");
  });
});
