import { signalStore } from "@ngrx/signals";
import { TestBed } from "@angular/core/testing";
import { withOverlay } from "./with-overlay";

it("keeps a single overlay and the original question until dismissed", () => {
  const Store = signalStore({ providedIn: "root" }, withOverlay());
  const store = TestBed.inject(Store);
  store.askClose("first");
  store.showCommands();
  store.askClose("second");
  expect(store.overlay()).toEqual({ kind: "question", id: "first" });
  store.dismissOverlay();
  store.showCommands("light");
  store.askClose("first");
  expect(store.overlay()).toEqual({ kind: "commands", page: "light" });
});
