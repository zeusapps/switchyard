import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import type { UpdateState } from "../../core/api-client";
import type { RepositoryTab } from "../../core/repository-types";
import { AppStore } from "../../state/app.store";
import { UpdatePanel } from "./update-panel";

const state = (change: Partial<UpdateState> = {}): UpdateState => ({
  installed: true,
  current: "0.1.0",
  automatic: true,
  lastChecked: null,
  checking: false,
  offer: { version: "0.1.1", notesUrl: "https://github.com/zeusapps/switchyard/releases/tag/v0.1.1" },
  phase: "idle",
  percent: 0,
  message: null,
  checkKind: null,
  checkMessage: null,
  ...change,
});

const tab = (id: string, name: string): RepositoryTab => ({ id, name, path: `/x/${name}`, parentName: "x", state: "ready", message: null, refreshError: null, group: null, groupName: null, shortName: name, isMain: true, changedFiles: null, filesLeft: false, canOpenMain: false, groupColor: null, mainPath: null, renamed: false });

function setup(initial: UpdateState | null, extra: { drafts?: Record<string, { summary: string; description: string }>; syncRuns?: Record<string, { kind: string }> } = {}) {
  const store = {
    keyHints: () => false,
    updates: signal(initial),
    updateChecking: signal(false),
    updateRefusal: signal<string | null>(null),
    automaticUpdateChecks: signal(true),
    tabs: signal([tab("a", "alpha")]),
    drafts: signal(extra.drafts ?? {}),
    syncRuns: signal(extra.syncRuns ?? {}),
    writes: signal({}),
    refWrites: signal({}),
    checkForUpdates: vi.fn(),
    installUpdate: vi.fn(),
    cancelUpdate: vi.fn(),
    restartNow: vi.fn(),
    openReleaseNotes: vi.fn(),
    setAutomaticUpdateChecks: vi.fn(),
    dismissOverlay: vi.fn(),
    askConfirmation: vi.fn(),
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
  const fixture = TestBed.createComponent(UpdatePanel);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const query = (testId: string) => host.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  return { store, fixture, host, query };
}

describe("UpdatePanel", () => {
  it("shows the offered version, its release notes link and Install update", () => {
    const { query, store } = setup(state());

    expect(query("update-offer")?.textContent).toContain("Version 0.1.1");
    expect(query("update-notes")?.getAttribute("title")).toBe("https://github.com/zeusapps/switchyard/releases/tag/v0.1.1");
    query("update-install")!.click();
    expect(store.installUpdate).toHaveBeenCalled();
  });

  it("opens the release notes through the backend and does not navigate the window", () => {
    const { query, store } = setup(state());
    const event = new MouseEvent("click", { bubbles: true, cancelable: true });

    query("update-notes")!.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(store.openReleaseNotes).toHaveBeenCalled();
  });

  it("shows the progress and a Cancel button while downloading", () => {
    const { query, store } = setup(state({ phase: "downloading", percent: 42 }));

    expect(query("update-progress")?.textContent).toContain("42%");
    expect(query("update-install")).toBeNull();
    query("update-cancel")!.click();
    expect(store.cancelUpdate).toHaveBeenCalled();
  });

  it("offers Restart now or the next start once the update is installed", () => {
    const { query, store } = setup(state({ phase: "ready" }));

    expect(query("update-ready")?.textContent).toContain("next start");
    query("update-restart")!.click();
    expect(store.restartNow).toHaveBeenCalled();
    query("update-later")!.click();
    expect(store.dismissOverlay).toHaveBeenCalled();
  });

  it("disables Restart now and says to wait while a push runs", () => {
    const { query, store } = setup(state({ phase: "ready" }), { syncRuns: { a: { kind: "push" } } });

    expect((query("update-restart") as HTMLButtonElement).disabled).toBe(true);
    expect(query("update-restart-block")?.textContent).toContain("Wait for the push to finish");
    expect(store.restartNow).not.toHaveBeenCalled();
  });

  it("asks first when a commit message is typed, names the repository and says it will be lost", () => {
    const { query, store } = setup(state({ phase: "ready" }), { drafts: { a: { summary: "Fix the thing", description: "" } } });

    query("update-restart")!.click();

    expect(store.restartNow).not.toHaveBeenCalled();
    const question = store.askConfirmation.mock.calls[0][0];
    expect(question.title).toContain("alpha");
    expect(question.lines.join(" ")).toContain("will be lost");
    question.run();
    expect(store.restartNow).toHaveBeenCalled();
  });

  it("shows the failure of an install and keeps Install update available", () => {
    const { query } = setup(state({ phase: "failed", message: "The download was damaged and was removed." }));

    expect(query("update-failure")?.textContent).toContain("damaged");
    expect(query("update-install")).not.toBeNull();
  });

  it("says that a development build does not update", () => {
    const { query } = setup(state({ installed: false, offer: null }));

    expect(query("update-development")?.textContent).toContain("do not update");
    expect(query("update-automatic")).toBeNull();
  });

  it("changes the automatic-check setting", () => {
    const { query, store } = setup(state());
    const box = query("update-automatic") as HTMLInputElement;

    box.checked = false;
    box.dispatchEvent(new Event("change"));

    expect(store.setAutomaticUpdateChecks).toHaveBeenCalledWith(false);
  });
});
