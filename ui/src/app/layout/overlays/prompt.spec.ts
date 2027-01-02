import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { AppStore } from "../../state/app.store";
import type { Prompt as PromptSpec } from "../../state/with-overlay";
import { dialogKeysOf } from "../keyboard/keys-in";
import { Prompt } from "./prompt";

interface Inside {
  name: ReturnType<typeof signal<string>>;
  replacing: ReturnType<typeof signal<boolean>>;
  drafting(): boolean;
  draftFailure(): string | null;
  canConfirm(): boolean;
  draft(): void;
  replace(): void;
  cancelDraft(): void;
}

function setup(reason: string | null = null) {
  const runs = signal<Record<string, { kind: string; cancelling: boolean }>>({});
  const drafts = signal<Record<string, string>>({});
  const message = signal<string | null>(null);
  const store = {
    keyHints: () => false,
    draftRuns: runs,
    stashDrafts: drafts,
    activeStashDraftReason: signal(reason),
    draftClientName: signal("Claude Code"),
    draftClients: signal({}),
    loadDraftClients: vi.fn(),
    startStashDraft: vi.fn(async (id: string) => runs.update((all) => ({ ...all, [id]: { kind: "stash", cancelling: false } }))),
    takeStashDraft: vi.fn((id: string) => {
      const text = drafts()[id] ?? null;
      drafts.set({});
      return text;
    }),
    endStashDraft: vi.fn(),
    cancelDraft: vi.fn(),
    stashDraftMessage: () => message(),
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
  TestBed.overrideTemplate(Prompt, "");
  const fixture = TestBed.createComponent(Prompt);
  const spec: PromptSpec = { title: "Stash with a message", name: { label: "Message", value: "", optional: true }, draft: { id: "tab" }, confirm: "Stash", run: () => undefined };
  fixture.componentRef.setInput("prompt", spec);
  fixture.detectChanges();
  return { store, runs, drafts, message, fixture, inside: fixture.componentInstance as unknown as Inside };
}

describe("the key hints of a prompt", () => {
  afterEach(() => document.body.replaceChildren());

  it("show Enter on the button that confirms while the focus is in the name field, and not while that button is off", async () => {
    const store = { activeStashDraftReason: signal(null), draftClientName: signal("Claude Code"), keyHints: () => true };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
    const fixture = TestBed.createComponent(Prompt);
    fixture.componentRef.setInput("prompt", { title: "OpenSpec folder", name: { label: "Path", value: "openspec" }, confirm: "Set", run: () => undefined } satisfies PromptSpec);
    const element = fixture.nativeElement as HTMLElement;
    document.body.append(element);
    await fixture.whenStable();
    const input = element.querySelector("input")!;
    input.focus();
    await fixture.whenStable();
    expect(dialogKeysOf(element)).toEqual(["Cancel: Esc", "Set: Enter"]);
    input.value = "";
    input.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    expect(dialogKeysOf(element)).toEqual(["Cancel: Esc"]);
  });
});

describe("a prompt whose text can be refused", () => {
  it("stays open with the reason until the typing changes, and closes once the text is accepted", async () => {
    const store = { keyHints: () => false, activeStashDraftReason: signal(null), draftClientName: signal("Claude Code") };
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }] });
    const fixture = TestBed.createComponent(Prompt);
    const accept = vi.fn(async ({ name }: { name: string }) => (name === "../plans" ? "The folder must be inside the checkout." : null));
    const confirmed = vi.fn();
    fixture.componentRef.setInput("prompt", { title: "OpenSpec folder", name: { label: "Path", value: "", optional: true }, confirm: "Set", accept, run: () => undefined } satisfies PromptSpec);
    fixture.componentInstance.confirmed.subscribe(confirmed);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const input = element.querySelector("input")!;
    const problem = () => element.querySelector('[data-testid="prompt-problem"]')!.textContent!.trim();
    const enter = async (text: string) => {
      input.value = text;
      input.dispatchEvent(new Event("input"));
      fixture.detectChanges();
      element.querySelector("form")!.dispatchEvent(new Event("submit", { cancelable: true }));
      await fixture.whenStable();
      fixture.detectChanges();
    };

    await enter("../plans");
    expect([problem(), confirmed.mock.calls.length]).toEqual(["The folder must be inside the checkout.", 0]);
    input.value = "plans";
    input.dispatchEvent(new Event("input"));
    fixture.detectChanges();
    expect(problem()).toBe("");
    await enter("plans");
    await vi.waitFor(() => expect(confirmed).toHaveBeenCalledWith(expect.objectContaining({ name: "plans" })));
  });
});

describe("the draft of a stash message in the prompt", () => {
  it("starts at once when the field is empty, and cannot be confirmed while it runs", () => {
    const { store, inside } = setup();

    inside.draft();
    TestBed.tick();

    expect(store.startStashDraft).toHaveBeenCalledWith("tab");
    expect(inside.drafting()).toBe(true);
    expect(inside.canConfirm()).toBe(false);
  });

  it("asks before replacing typed text: Keep leaves it, Replace drafts", () => {
    const { store, inside } = setup();
    inside.name.set("My own note");

    inside.draft();
    expect(inside.replacing()).toBe(true);
    expect(store.startStashDraft).not.toHaveBeenCalled();
    inside.replacing.set(false);
    expect(inside.name()).toBe("My own note");

    inside.draft();
    inside.replace();
    expect(inside.replacing()).toBe(false);
    expect(store.startStashDraft).toHaveBeenCalledTimes(1);
    expect(inside.name()).toBe("My own note");
  });

  it("does nothing while Draft is unavailable", () => {
    const { store, inside } = setup("Sign in to Claude Code by running claude in a terminal.");

    inside.draft();
    inside.replace();

    expect(store.startStashDraft).not.toHaveBeenCalled();
  });

  it("puts the line of a ready draft in the field and takes it from the store", () => {
    const { store, drafts, fixture, inside } = setup();

    drafts.set({ tab: "Half-done login" });
    fixture.detectChanges();
    TestBed.tick();

    expect(inside.name()).toBe("Half-done login");
    expect(store.takeStashDraft).toHaveBeenCalledWith("tab");
  });

  it("cancels the draft of the tab, shows a failure and ends the draft when the prompt goes away", () => {
    const { store, message, fixture, inside } = setup();

    inside.cancelDraft();
    message.set("Claude Code could not draft a message.");
    expect(store.cancelDraft).toHaveBeenCalledWith("tab");
    expect(inside.draftFailure()).toBe("Claude Code could not draft a message.");

    store.endStashDraft.mockClear();
    fixture.destroy();
    expect(store.endStashDraft).toHaveBeenCalledWith("tab");
  });

  it("starts from a clean state: anything left from an earlier prompt is dropped", () => {
    const { store } = setup();

    expect(store.endStashDraft).toHaveBeenCalledWith("tab");
  });
});
