import { TestBed } from "@angular/core/testing";
import { signalStore, withMethods, withState } from "@ngrx/signals";
import { ApiClient } from "../../core/api-client";
import { AppStore } from "../../state/app.store";
import { withGitStatus } from "../../state/with-git-status";
import { keysIn } from "../keyboard/keys-in";
import { MainView } from "./main-view";

const GitStore = signalStore(
  { providedIn: "root" },
  withGitStatus(),
  withState({ tabsKnown: true, openMessage: null, keyHints: true, keyLayout: "default", mascotMove: { place: "main", phase: "idle" }, mascotPose: "problem", mascotStill: true, mascotActive: true, mascotGesture: 0, connection: "connected", activeTab: null }),
  withMethods(() => ({ tipMascot: () => undefined })),
);

function setup(found = false, keyHints = true) {
  const git = async () => ({ found, version: null, problem: found ? null : "not installed" });
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiClient, useValue: { git } },
      { provide: AppStore, useFactory: () => (keyHints ? TestBed.inject(GitStore) : { ...TestBed.inject(GitStore), keyHints: () => false }) },
    ],
  });
  const fixture = TestBed.createComponent(MainView);
  return { fixture, store: TestBed.inject(GitStore), text: () => (fixture.nativeElement as HTMLElement).textContent ?? "" };
}

afterEach(() => vi.restoreAllMocks());

/** The button of the view with no repository open. */
async function openButton(keyHints = true) {
  const { fixture, store } = setup(true, keyHints);
  await store.checkGit();
  fixture.detectChanges();
  const empty = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="no-repository"]')!;
  return { title: empty.querySelector<HTMLButtonElement>('[data-testid="open-repository"]')!.title, badge: keysIn(empty) };
}

describe("MainView", () => {
  it.each([["Windows", "Win32", "Ctrl+O"], ["macOS", "MacIntel", "Command+O"]])("names the key of Open repository in its tooltip and shows its badge on %s", async (_, platform, key) => {
    vi.spyOn(navigator, "platform", "get").mockReturnValue(platform);

    expect(await openButton()).toEqual({ title: `Open repository (${key})`, badge: key });
  });

  it("shows no badge with the key hints turned off", async () => {
    expect((await openButton(false)).badge).toBe("");
  });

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
