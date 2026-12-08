import { TestBed } from "@angular/core/testing";
import { Backend } from "../core/backend";
import { AppStore } from "./app.store";

function setup(connectLive: () => Promise<void>) {
  TestBed.configureTestingModule({
    providers: [
      {
        provide: Backend,
        useValue: {
          info: async () => ({ name: "Switchyard", version: "1.2.3" }),
          git: async () => ({ found: true, version: "2.51.0" }),
          connectLive,
        },
      },
    ],
  });
  return TestBed.inject(AppStore);
}

describe("AppStore", () => {
  it("loads the name and versions and reports ready over the live connection", async () => {
    const connectLive = vi.fn().mockResolvedValue(undefined);
    const store = setup(connectLive);

    await store.start();

    expect(store.name()).toBe("Switchyard");
    expect(store.version()).toBe("1.2.3");
    expect(store.gitVersion()).toBe("2.51.0");
    expect(store.connection()).toBe("ready");
    expect(connectLive).toHaveBeenCalledOnce();
  });

  it("marks the connection as failed when the live connection cannot be made", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const store = setup(() => Promise.reject(new Error("refused")));

    await store.start();

    expect(store.connection()).toBe("failed");
  });
});
