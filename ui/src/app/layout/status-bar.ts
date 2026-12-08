import { ChangeDetectionStrategy, Component, computed, inject } from "@angular/core";
import { AppStore } from "../state/app.store";

const text = { connecting: "Connecting", ready: "Ready", failed: "Cannot connect to the backend" } as const;

@Component({
  selector: "app-status-bar",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<footer data-testid="status">{{ message() }}</footer>`,
  styles: `
    footer {
      padding: 0.25rem 2rem;
    }
  `,
})
export class StatusBar {
  private readonly store = inject(AppStore);
  protected readonly message = computed(() => text[this.store.connection()]);
}
