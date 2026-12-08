import { ChangeDetectionStrategy, Component, computed, inject } from "@angular/core";
import { AppStore } from "../../state/app.store";

const connectionText = { connecting: "Connecting", connected: "Connected", lost: "Connection lost, reconnecting" } as const;

@Component({
  selector: "app-status-bar",
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: "./status-bar.html",
  styleUrl: "./status-bar.scss",
})
export class StatusBar {
  protected readonly store = inject(AppStore);
  protected readonly connectionText = computed(() => connectionText[this.store.connection()]);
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
