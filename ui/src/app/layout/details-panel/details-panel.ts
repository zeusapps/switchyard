import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import { AppStore } from "../../state/app.store";

const DATE_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "medium" });

/** The summary of the selected commit or stash. */
@Component({
  selector: "app-details-panel",
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: "./details-panel.html",
  styleUrl: "./details-panel.scss",
})
export class DetailsPanel {
  protected readonly store = inject(AppStore);
  protected readonly copied = signal(false);
  private copyTimer: ReturnType<typeof setTimeout> | undefined;

  protected readonly selected = computed(() => this.store.activeSelection());
  protected readonly summary = computed(() => {
    const state = this.store.activeSummary();
    return state && state.hash === this.selected()?.hash ? state.summary : null;
  });
  protected readonly isStash = computed(() => this.summary()?.kind === "stash");
  /** The first line of the message, and the rest. */
  protected readonly subject = computed(() => (this.summary()?.message ?? "").split("\n", 1)[0].trimEnd());
  protected readonly body = computed(() => {
    const message = this.summary()?.message ?? "";
    const lineEnd = message.indexOf("\n");
    return lineEnd < 0 ? "" : message.slice(lineEnd).trim();
  });

  protected formatDate(value: string): string {
    return DATE_FORMAT.format(new Date(value));
  }

  protected short(hash: string): string {
    return hash.slice(0, 7);
  }

  protected goToParent(hash: string): void {
    const id = this.store.activeId();
    if (id) void this.store.selectHash(id, hash);
  }

  protected async copyHash(hash: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(hash);
    } catch (error) {
      console.error(error);
      return;
    }
    this.copied.set(true);
    clearTimeout(this.copyTimer);
    this.copyTimer = setTimeout(() => this.copied.set(false), 1500);
  }
}
