import { ChangeDetectionStrategy, Component, computed, inject } from "@angular/core";
import { AppStore } from "../../state/app.store";
import { tabName } from "../../core/tab-name";
import { restartBlock, tabsWithTypedMessage } from "../../state/update-restart";
import { DialogKeys } from "../keyboard/dialog-keys";

/**
 * The update panel: the running version, the answer to the last check, and for an offer its release notes, Install update with progress
 * and Cancel, then Restart now or the next start. Restart now is unavailable while a write runs, and asks first when a commit message is
 * typed. A development build only says that it does not update.
 */
@Component({
  selector: "app-update-panel",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogKeys],
  templateUrl: "./update-panel.html",
  styleUrl: "./update-panel.scss",
})
export class UpdatePanel {
  protected readonly store = inject(AppStore);
  protected readonly state = computed(() => this.store.updates());
  protected readonly restartBlock = computed(() =>
    restartBlock({ tabs: this.store.tabs(), syncRuns: this.store.syncRuns(), writes: this.store.writes(), refWrites: this.store.refWrites() }),
  );

  protected openNotes(event: Event): void {
    event.preventDefault();
    void this.store.openReleaseNotes();
  }

  protected setAutomatic(event: Event): void {
    this.store.setAutomaticUpdateChecks((event.target as HTMLInputElement).checked);
  }

  /** Restarts at once, or asks first when a commit message is typed: the question names the repository and says that the message is lost. */
  protected restart(): void {
    const typed = tabsWithTypedMessage(this.store.tabs(), this.store.drafts());
    if (typed.length === 0) {
      void this.store.restartNow();
      return;
    }
    const names = typed.map(tabName);
    this.store.dismissOverlay();
    this.store.askConfirmation({
      title: names.length === 1 ? `Restart and lose the commit message in ${names[0]}?` : "Restart and lose the typed commit messages?",
      lines: [names.length === 1 ? `The commit message typed in ${names[0]} will be lost.` : "The commit messages typed in these repositories will be lost.", "The repository itself will not change."],
      items: names.length === 1 ? [] : names,
      confirm: "Restart now",
      run: () => void this.store.restartNow(),
    });
  }

  protected later(): void {
    this.store.dismissOverlay();
  }
}
