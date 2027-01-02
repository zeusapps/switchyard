import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { AppStore } from "../../state/app.store";
import { Keys } from "../keyboard/keys";
import { keysIn } from "../keyboard/keys-in";
import { Navigation } from "../keyboard/navigation";
import { emptyDraft } from "../../state/with-writes";
import { commitReason, CommitBox } from "./commit-box";

describe("commitReason", () => {
  const ready = { summary: "Fix", staged: 1, amend: false, inProgress: null };

  it("is available with a summary and something staged", () => {
    expect(commitReason(ready)).toBeNull();
  });

  it("needs a summary, and something staged unless amending", () => {
    expect(commitReason({ ...ready, summary: "  " })).toBe("Write a summary to commit.");
    expect(commitReason({ ...ready, staged: 0 })).toBe("Stage changes to commit.");
    expect(commitReason({ ...ready, staged: 0, amend: true })).toBeNull();
  });

  it("points a merge and a rebase to Continue in the bar, before any other reason", () => {
    expect(commitReason({ ...ready, summary: "", inProgress: "merge" })).toBe("Finish the merge with Continue in the bar at the top.");
    expect(commitReason({ ...ready, inProgress: "rebase" })).toBe("Finish the rebase with Continue in the bar at the top.");
    expect(commitReason({ ...ready, inProgress: "cherry-pick" })).toBe("Finishing a cherry-pick comes in a later version.");
  });
});

describe("CommitBox drafting", () => {
  let stop = () => {};
  afterEach(() => stop());

  function setup(options: { staged?: number; reason?: string | null; run?: object | null; message?: string | null; amend?: boolean; clients?: object | null; summary?: string; working?: boolean } = {}) {
    const staged = options.staged ?? 1;
    const files = Array.from({ length: staged }, (_, index) => ({ path: `f${index}` }));
    const store = {
      activeId: signal("a"),
      drafts: signal({ a: { ...emptyDraft, amend: options.amend ?? false, summary: options.summary ?? "" } }),
      commitStates: signal({}),
      writes: signal(options.working ? { a: { pending: ["commit"], message: null } } : {}),
      activeChanges: signal({ parts: [{ target: { kind: "staged" }, list: { files } }] }),
      activeDraftReason: signal(options.reason ?? null),
      keyHints: signal(true),
      draftRuns: signal(options.run ? { a: options.run } : {}),
      draftMessages: signal(options.message ? { a: options.message } : {}),
      draftClients: signal(options.clients === undefined ? {} : options.clients),
      draftClientName: signal("Claude Code"),
      loadCommitState: vi.fn(async () => undefined),
      loadDraftClients: vi.fn(async () => undefined),
      requestDraft: vi.fn(),
      commitStaged: vi.fn(async () => true),
      setDraft: vi.fn(),
      cancelDraft: vi.fn(async () => undefined),
      dismissDraftMessage: vi.fn(),
      showDraftSettings: vi.fn(),
      // What the commit and what follows it read besides.
      activeWorkingTreeSelected: () => true,
      activeStatus: () => null,
      chooseFile: vi.fn(),
      closeDiff: vi.fn(),
    };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: { ...store, overlay: () => null, keyLayout: () => "default", activeDraftRunning: () => false } }] });
    // A test that sets up twice must not leave the first handler on the document, which other specs share.
    stop();
    stop = TestBed.inject(Keys).listen();
    const fixture = TestBed.createComponent(CommitBox);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const query = <T extends HTMLElement>(id: string) => host.querySelector<T>(`[data-testid="${id}"]`);
    return { store, host, query, fixture };
  }

  it("offers Draft when it can start, and asks the store to draft", () => {
    const { store, query } = setup();
    const button = query<HTMLButtonElement>("draft-button")!;

    expect(button.disabled).toBe(false);
    expect(query("draft-cancel")).toBeNull();
    button.click();
    expect(store.requestDraft).toHaveBeenCalledWith("a");
  });

  it("disables Draft and says why, with the reason as its title", () => {
    const { query } = setup({ reason: "Sign in to Claude Code by running claude in a terminal." });

    expect(query<HTMLButtonElement>("draft-button")!.disabled).toBe(true);
    expect(query<HTMLButtonElement>("draft-button")!.title).toBe("Sign in to Claude Code by running claude in a terminal.");
    expect(query("draft-reason")!.hidden).toBe(false);
    expect(query("draft-reason")!.textContent).toBe("Sign in to Claude Code by running claude in a terminal.");
  });

  it("does not repeat the nothing-staged reason as a line of its own, but keeps it on the button", () => {
    const { query } = setup({ staged: 0, reason: "Stage changes to draft a message." });

    expect(query<HTMLButtonElement>("draft-button")!.title).toBe("Stage changes to draft a message.");
    expect(query("draft-reason")!.hidden).toBe(true);
  });

  it("shows the reason with Amend ticked and nothing staged only when a client problem remains", () => {
    expect(setup({ staged: 0, amend: true, reason: "Looking for the AI clients." }).query("draft-reason")!.hidden).toBe(false);
  });

  it("shows Cancel in place of Draft while a draft runs, keeps the fields editable and cancels on a click", () => {
    const { store, query, host } = setup({ run: { draftId: "d", cancelling: false, kind: "commit" } });

    expect(query("draft-button")).toBeNull();
    expect(query("draft-working")!.textContent).toContain("Claude Code is drafting a message");
    expect(host.querySelector<HTMLInputElement>('[data-testid="commit-summary"]')!.readOnly).toBe(false);
    query<HTMLButtonElement>("draft-cancel")!.click();
    expect(store.cancelDraft).toHaveBeenCalledWith("a");
  });

  it("keeps Draft while only a stash message draft runs: that draft belongs to the stash prompt", () => {
    const { query } = setup({ run: { draftId: "d", cancelling: false, kind: "stash" } });

    expect(query("draft-button")).not.toBeNull();
    expect(query("draft-cancel")).toBeNull();
    expect(query("draft-working")).toBeNull();
  });

  it("shows a failure as a short alert that can be dismissed, and opens the settings", () => {
    const { store, query } = setup({ message: "Claude Code took longer than 2 minutes. Try again." });

    expect(query("draft-error")!.textContent).toContain("took longer than 2 minutes");
    query<HTMLButtonElement>("draft-error-dismiss")!.click();
    expect(store.dismissDraftMessage).toHaveBeenCalledWith("a");
    query<HTMLButtonElement>("draft-settings-open")!.click();
    expect(store.showDraftSettings).toHaveBeenCalledWith("client");
  });

  it("reads which clients there are when the box first appears, and not again once they are known", () => {
    expect(setup({ clients: null }).store.loadDraftClients).toHaveBeenCalledOnce();
    TestBed.resetTestingModule();
    expect(setup().store.loadDraftClients).not.toHaveBeenCalled();
  });

  const press = (host: HTMLElement, init: KeyboardEventInit) =>
    host.querySelector('[data-testid="commit-summary"]')!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, ...init }));

  it("shows the keys: Ctrl+Enter commits and Ctrl+Shift+Enter drafts once something is written", () => {
    const { query } = setup({ summary: "Fix" });

    expect(keysIn(query("commit-key")!)).toBe("Ctrl+Enter");
    expect(keysIn(query("draft-key")!)).toBe("Ctrl+Shift+Enter");
  });

  it("says that Ctrl+Enter drafts while the box is empty and Draft is available", () => {
    const { query } = setup();

    expect(keysIn(query("draft-key")!)).toBe("Ctrl+Enter");
    expect(query("commit-key")).toBeNull();
  });

  it("shows no badge with the key hints turned off", () => {
    const { store, host, fixture } = setup({ summary: "Fix" });
    store.keyHints.set(false);
    fixture.detectChanges();

    expect(keysIn(host)).toBe("");
  });

  it("drafts on Ctrl+Enter in an empty box and never commits in the same press", () => {
    const { store, host } = setup();

    press(host, { ctrlKey: true });

    expect(store.requestDraft).toHaveBeenCalledWith("a");
    expect(store.commitStaged).not.toHaveBeenCalled();
  });

  it("does nothing on Ctrl+Enter in an empty box when Draft is unavailable", () => {
    const { store, host } = setup({ reason: "Looking for the AI clients." });

    press(host, { ctrlKey: true });

    expect(store.requestDraft).not.toHaveBeenCalled();
    expect(store.commitStaged).not.toHaveBeenCalled();
  });

  it("commits on Ctrl+Enter when there is text, and drafts on Ctrl+Shift+Enter", async () => {
    const { store, host } = setup({ summary: "Fix" });

    press(host, { ctrlKey: true });
    await vi.waitFor(() => expect(store.commitStaged).toHaveBeenCalledOnce());
    expect(store.requestDraft).not.toHaveBeenCalled();

    press(host, { ctrlKey: true, shiftKey: true });
    expect(store.requestDraft).toHaveBeenCalledWith("a");
  });

  it("does not draft on Ctrl+Shift+Enter while a commit is being made or Draft is unavailable", () => {
    const busy = setup({ summary: "Fix", working: true });
    press(busy.host, { ctrlKey: true, shiftKey: true });
    expect(busy.store.requestDraft).not.toHaveBeenCalled();
    TestBed.resetTestingModule();

    const off = setup({ summary: "Fix", reason: "Looking for the AI clients." });
    press(off.host, { ctrlKey: true, shiftKey: true });
    expect(off.store.requestDraft).not.toHaveBeenCalled();
  });

  it("ignores a held key: the repeats of Ctrl+Enter and Ctrl+Shift+Enter do nothing", () => {
    const empty = setup();
    press(empty.host, { ctrlKey: true, repeat: true });
    press(empty.host, { ctrlKey: true, shiftKey: true, repeat: true });
    expect(empty.store.requestDraft).not.toHaveBeenCalled();
    TestBed.resetTestingModule();

    const written = setup({ summary: "Fix" });
    press(written.host, { ctrlKey: true, repeat: true });
    expect(written.store.commitStaged).not.toHaveBeenCalled();
  });
});

describe("CommitBox after a commit", () => {
  function setup(committed: boolean, after_?: { summary: string; prepared: string | null }) {
    const store = {
      keyLayout: () => "default",
      activeId: signal("a"), drafts: signal({ a: { ...emptyDraft, summary: "Fix" } }), commitStates: signal({}), writes: signal({}),
      activeChanges: signal({ parts: [{ target: { kind: "staged" }, list: { files: [{ path: "f" }] } }] }), activeDraftReason: signal(null), keyHints: signal(true),
      draftRuns: signal({}), draftMessages: signal({}), draftClients: signal({}), draftClientName: signal("Claude Code"),
      loadCommitState: vi.fn(async () => undefined), loadDraftClients: vi.fn(async () => undefined), setDraft: vi.fn(),
      // What the box holds when the commit and the reads after it have ended.
      commitStaged: vi.fn(async () => {
        if (committed) store.drafts.set({ a: { ...emptyDraft, ...after_ } });
        return committed;
      }),
    };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
    const after = vi.spyOn(TestBed.inject(Navigation), "afterCommit").mockImplementation(() => {});
    const fixture = TestBed.createComponent(CommitBox);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    host.querySelector<HTMLButtonElement>('[data-testid="commit-button"]')!.click();
    return { after, host };
  }

  it("goes on to what is next after a commit, and back to the summary after a refusal", async () => {
    const made = setup(true);
    await vi.waitFor(() => expect(made.after).toHaveBeenCalledWith("a"));
    TestBed.resetTestingModule();
    const refused = setup(false);
    document.body.append(refused.host);
    await vi.waitFor(() => expect(document.activeElement?.getAttribute("data-testid")).toBe("commit-summary"));
    expect(refused.after).not.toHaveBeenCalled();
    refused.host.remove();
  });

  it("stays in the message that the user has begun while the commit ended, and not for a prepared one", async () => {
    const begun = setup(true, { summary: "N", prepared: null });
    await new Promise((done) => setTimeout(done));
    expect(begun.after).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    const prepared = setup(true, { summary: "Merge branch 'x'", prepared: "Merge branch 'x'" });
    await vi.waitFor(() => expect(prepared.after).toHaveBeenCalledWith("a"));
  });
});
