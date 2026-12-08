import { TestBed } from "@angular/core/testing";
import { signalStore } from "@ngrx/signals";
import { LiveConnection, LiveHandlers } from "../core/live-connection";
import { withConnection } from "./with-connection";

const Store = signalStore({ providedIn: "root" }, withConnection());

function setup() {
  let handlers!: LiveHandlers;
  TestBed.configureTestingModule({ providers: [{ provide: LiveConnection, useValue: { open: (given: LiveHandlers) => (handlers = given) } }] });
  return { store: TestBed.inject(Store), live: () => handlers };
}

describe("withConnection", () => {
  it("is connecting until the first connection, and connected after it", () => {
    const { store, live } = setup();
    const restored = vi.fn();

    store.connect(restored);
    expect(store.connection()).toBe("connecting");
    live().connected();

    expect(store.connection()).toBe("connected");
    expect(restored).not.toHaveBeenCalled();
  });

  it("shows a loss and tells when the connection is back", () => {
    const { store, live } = setup();
    const restored = vi.fn();
    store.connect(restored);
    live().connected();

    live().lost();
    expect(store.connection()).toBe("lost");
    live().connected();

    expect(store.connection()).toBe("connected");
    expect(restored).toHaveBeenCalledOnce();
  });
});
