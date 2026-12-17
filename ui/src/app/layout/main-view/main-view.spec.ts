import { TestBed } from "@angular/core/testing";
import { signalStore, withMethods, withState } from "@ngrx/signals";
import { ApiClient } from "../../core/api-client";
import { AppStore } from "../../state/app.store";
import { withGitStatus } from "../../state/with-git-status";
import { MainView } from "./main-view";

const GitStore = signalStore(
  { providedIn: "root" },
  withGitStatus(),
  withState({ mascotMove: { place: "main", phase: "idle" }, mascotPose: "problem", mascotStill: true, mascotActive: true, mascotGesture: 0, connection: "connected", activeTab: null }),
  withMethods(() => ({ tipMascot: () => undefined })),
);

function setup() {
  const git = async () => ({ found: false, version: null, problem: "not installed" });
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiClient, useValue: { git } },
      { provide: AppStore, useFactory: () => TestBed.inject(GitStore) },
    ],
  });
  const fixture = TestBed.createComponent(MainView);
  return { fixture, store: TestBed.inject(GitStore), text: () => (fixture.nativeElement as HTMLElement).textContent ?? "" };
}

describe("MainView", () => {
  it("does not say git was still not found when the check ran again by itself after a reconnect", async () => {
    const { fixture, store, text } = setup();

    await store.checkGit();
    await store.checkGit();
    fixture.detectChanges();

    expect(text()).toContain("Git is required");
    expect(text()).not.toContain("Git was still not found.");
  });

  it("says it after the user chooses Check again", async () => {
    const { fixture, store, text } = setup();
    await store.checkGit();
    fixture.detectChanges();

    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-testid="check-again"]')!.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(text()).toContain("Git was still not found.");
  });
});
