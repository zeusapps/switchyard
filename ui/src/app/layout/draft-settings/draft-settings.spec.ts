import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { DraftService } from "../../core/draft-service";
import type { DraftClients } from "../../core/repository-types";
import { AppStore } from "../../state/app.store";
import { DraftSettings } from "./draft-settings";

const found: DraftClients = {
  chosen: "codex",
  selected: "codex",
  clients: [
    { id: "claude", name: "Claude Code", installed: true, signedIn: true, version: "2.1.0", message: null },
    { id: "codex", name: "Codex", installed: true, signedIn: false, version: "0.9.0", message: "Sign in to Codex by running codex in a terminal." },
  ],
};

function setup(tab: { id: string; name: string } | null = { id: "t", name: "demo" }, instructions: () => Promise<string> = async () => "Be brief.") {
  const clients = signal<DraftClients | null>(found);
  const store = {
    keyHints: () => false,
    draftClients: clients,
    activeTab: signal(tab),
    loadDraftClients: vi.fn(async () => undefined),
    chooseDraftClient: vi.fn(async () => undefined),
    dismissOverlay: vi.fn(),
  };
  const service = {
    instructions: vi.fn(instructions),
    repositoryInstructions: vi.fn(async () => "Use the ticket number."),
    saveInstructions: vi.fn(async () => undefined),
    saveRepositoryInstructions: vi.fn(async () => undefined),
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }, { provide: DraftService, useValue: service }] });
  const fixture = TestBed.createComponent(DraftSettings);
  fixture.componentRef.setInput("focus", "client");
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const settle = async () => {
    await new Promise((done) => setTimeout(done, 0));
    fixture.detectChanges();
  };
  const query = <T extends HTMLElement>(testId: string) => host.querySelector<T>(`[data-testid="${testId}"]`)!;
  return { fixture, store, service, host, settle, query };
}

describe("DraftSettings", () => {
  it("shows the clients with what to do for each, the chosen one checked, and no account details", async () => {
    const { settle, query } = setup();
    await settle();

    expect(query<HTMLInputElement>("draft-client-codex").checked).toBe(true);
    expect(query<HTMLInputElement>("draft-client-automatic").checked).toBe(false);
    expect(query("draft-client-note-claude").textContent).toBe("Version 2.1.0, signed in");
    expect(query("draft-client-note-codex").textContent).toBe("Sign in to Codex by running codex in a terminal.");
  });

  it("reads the clients again and fills both instruction texts, the repository's only with a tab open", async () => {
    const { settle, store, query, host } = setup();
    await settle();

    expect(store.loadDraftClients).toHaveBeenCalledWith(true);
    expect(query<HTMLTextAreaElement>("draft-instructions-all").value).toBe("Be brief.");
    expect(query<HTMLTextAreaElement>("draft-instructions-repository").value).toBe("Use the ticket number.");
    expect(host.textContent).toContain("(demo)");

    TestBed.resetTestingModule();
    const without = setup(null);
    await without.settle();
    expect(without.host.querySelector('[data-testid="draft-instructions-repository"]')).toBeNull();
  });

  it("saves only what changed and closes", async () => {
    const { settle, store, service, query } = setup();
    await settle();
    query<HTMLInputElement>("draft-client-automatic").click();
    const text = query<HTMLTextAreaElement>("draft-instructions-repository");
    text.value = "Start with the ticket number.";
    text.dispatchEvent(new Event("input"));

    query<HTMLButtonElement>("draft-settings-save").click();
    await settle();

    expect(store.chooseDraftClient).toHaveBeenCalledWith(null);
    expect(service.saveInstructions).not.toHaveBeenCalled();
    expect(service.saveRepositoryInstructions).toHaveBeenCalledWith("t", "Start with the ticket number.");
    expect(store.dismissOverlay).toHaveBeenCalled();
  });

  it("stays open with the message when saving fails, and Cancel closes without saving", async () => {
    const { settle, store, service, query } = setup();
    service.saveInstructions.mockRejectedValueOnce(new Error("Instructions can have at most 4000 characters."));
    await settle();
    const text = query<HTMLTextAreaElement>("draft-instructions-all");
    text.value = "Changed";
    text.dispatchEvent(new Event("input"));

    query<HTMLButtonElement>("draft-settings-save").click();
    await settle();

    expect(query("draft-settings-error").textContent).toContain("at most 4000");
    expect(store.dismissOverlay).not.toHaveBeenCalled();
    query<HTMLButtonElement>("draft-settings-cancel").click();
    expect(store.dismissOverlay).toHaveBeenCalled();
  });

  it("keeps a client that was chosen while the dialog was still reading", async () => {
    let release!: (text: string) => void;
    const { settle, query } = setup({ id: "t", name: "demo" }, () => new Promise<string>((done) => (release = done)));

    query<HTMLInputElement>("draft-client-automatic").click();
    release("Be brief.");
    await settle();

    expect(query<HTMLInputElement>("draft-client-automatic").checked).toBe(true);
    expect(query<HTMLInputElement>("draft-client-codex").checked).toBe(false);
  });
});
