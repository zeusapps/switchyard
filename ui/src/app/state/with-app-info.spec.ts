import { TestBed } from "@angular/core/testing";
import { signalStore } from "@ngrx/signals";
import { ApiClient } from "../core/api-client";
import { withAppInfo } from "./with-app-info";

const Store = signalStore({ providedIn: "root" }, withAppInfo());

function setup(info: () => Promise<{ name: string; title: string; version: string; commit?: string; development?: boolean; undoneUpdate?: string }>) {
  TestBed.configureTestingModule({ providers: [{ provide: ApiClient, useValue: { info } }] });
  return TestBed.inject(Store);
}

describe("withAppInfo", () => {
  it("loads the name and version, and titles the page as the server says", async () => {
    const store = setup(async () => ({ name: "Switchyard", title: "Switchyard (development build)", version: "1.2.3 (abc1234)" }));

    await store.loadInfo();

    expect(store.name()).toBe("Switchyard");
    expect(document.title).toBe("Switchyard (development build)");
    expect(store.version()).toBe("1.2.3 (abc1234)");
    expect(store.infoStatus()).toBe("ready");
  });

  it("keeps the commit, the development flag and an undone update", async () => {
    const store = setup(async () => ({ name: "Switchyard", title: "Switchyard", version: "0.1.0", commit: "abc1234", development: true, undoneUpdate: "0.1.1" }));

    await store.loadInfo();

    expect([store.commit(), store.development(), store.undoneUpdate()]).toEqual(["abc1234", true, "0.1.1"]);
  });

  it("shows a failure as a status instead of throwing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const store = setup(() => Promise.reject(new Error("401")));

    await store.loadInfo();

    expect(store.infoStatus()).toBe("failed");
  });
});
