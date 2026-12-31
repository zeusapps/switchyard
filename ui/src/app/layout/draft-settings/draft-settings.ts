import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from "@angular/core";
import { DraftService } from "../../core/draft-service";
import { AppStore } from "../../state/app.store";
import { DialogKeys } from "../keyboard/dialog-keys";

/** The longest instructions that the backend takes. */
const MAXIMUM_LENGTH = 4000;

/**
 * The small dialog for commit message drafts: which AI client drafts (or the first one installed), and the instructions that every
 * draft gets, for all repositories and for the repository of the active tab. Nothing is written into the repository.
 */
@Component({
  selector: "app-draft-settings",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogKeys],
  templateUrl: "./draft-settings.html",
  styleUrl: "./draft-settings.scss",
})
export class DraftSettings {
  /** The part that the command asked for: it gets the focus. */
  readonly focus = input.required<"client" | "instructions">();
  protected readonly store = inject(AppStore);
  private readonly service = inject(DraftService);
  protected readonly maximum = MAXIMUM_LENGTH;
  protected readonly tab = computed(() => this.store.activeTab());
  protected readonly clients = computed(() => this.store.draftClients()?.clients ?? []);
  /** The client that is chosen in the dialog; null is the first one installed. */
  protected readonly choice = signal<string | null>(this.store.draftClients()?.chosen ?? null);
  protected readonly general = signal("");
  protected readonly repository = signal("");
  protected readonly loaded = signal(false);
  protected readonly saving = signal(false);
  protected readonly failure = signal<string | null>(null);
  private original = { choice: this.choice(), general: "", repository: "" };
  private chosenByUser = false;

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      // The user may have installed or signed in to a client since the last look.
      const [, general, repository] = await Promise.all([
        this.store.loadDraftClients(true),
        this.service.instructions(),
        this.tab() ? this.service.repositoryInstructions(this.tab()!.id) : Promise.resolve(""),
      ]);
      const chosen = this.store.draftClients()?.chosen ?? null;
      // A choice that was made while the dialog was still reading stays.
      if (!this.chosenByUser) this.choice.set(chosen);
      this.general.set(general);
      this.repository.set(repository);
      this.original = { choice: chosen, general, repository };
      this.loaded.set(true);
    } catch (error) {
      console.error(error);
      this.failure.set("The settings could not be read. Close the dialog and try again.");
    }
  }

  /** What a client's line says: its version, or what to do when it cannot be used. No account details. */
  protected describe(id: string): string {
    const status = this.clients().find((client) => client.id === id);
    if (!status) return "";
    if (!status.installed || !status.signedIn) return status.message ?? "";
    return status.version ? `Version ${status.version}, signed in` : "Signed in";
  }

  protected choose(client: string | null): void {
    this.chosenByUser = true;
    this.choice.set(client);
  }

  protected type(target: "general" | "repository", event: Event): void {
    (target === "general" ? this.general : this.repository).set((event.target as HTMLTextAreaElement).value);
  }

  protected async save(): Promise<void> {
    if (!this.loaded() || this.saving()) return;
    this.saving.set(true);
    this.failure.set(null);
    try {
      if (this.choice() !== this.original.choice) await this.store.chooseDraftClient(this.choice());
      if (this.general() !== this.original.general) await this.service.saveInstructions(this.general());
      const tab = this.tab();
      if (tab && this.repository() !== this.original.repository) await this.service.saveRepositoryInstructions(tab.id, this.repository());
      this.store.dismissOverlay();
    } catch (error) {
      console.error(error);
      this.failure.set(error instanceof Error ? error.message : "The settings could not be saved.");
    } finally {
      this.saving.set(false);
    }
  }

  protected cancel(): void {
    this.store.dismissOverlay();
  }
}
