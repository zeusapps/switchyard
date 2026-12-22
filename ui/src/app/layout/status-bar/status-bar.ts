import { ChangeDetectionStrategy, Component, computed, inject } from "@angular/core";
import { AppStore } from "../../state/app.store";
import { progressText, type SyncRun } from "../../state/with-sync";

const connectionText = { connecting: "Connecting", connected: "Connected", lost: "Connection lost, reconnecting" } as const;

@Component({
  selector: "app-status-bar",
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: "./status-bar.html",
  styleUrl: "./status-bar.scss",
})
export class StatusBar {
  protected readonly store = inject(AppStore);
  protected readonly quietHint = "Git may be waiting for you to sign in. Look for its sign-in window.";
  protected readonly connectionText = computed(() => connectionText[this.store.connection()]);
  protected progress(run: SyncRun): string {
    return progressText(run);
  }

  protected cancel(): void {
    const id = this.store.activeId();
    if (id) void this.store.cancelSync(id);
  }

  protected readonly versionTitle = computed(() => {
    const commit = this.store.commit();
    // The full version of a development build already holds the commit; a plain or trial-feed number does not.
    return commit && !this.store.version().includes(commit) ? `Version ${this.store.version()}, commit ${commit}` : `Version ${this.store.version()}`;
  });

  protected readonly gitText = computed(() => {
    switch (this.store.gitResult()) {
      case "found":
        return `Git ${this.store.gitVersion()}`;
      case "missing":
        return "Git not found";
      case "failed":
        return "Git check failed";
      default:
        return "";
    }
  });
}
