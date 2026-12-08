import { ChangeDetectionStrategy, Component, computed, inject } from "@angular/core";
import { AppStore } from "../state/app.store";

@Component({
  selector: "app-main-view",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1 data-testid="app-name">{{ store.name() }}</h1>
      <p data-testid="app-version">Version {{ store.version() }}</p>
      <p data-testid="git-version">{{ git() }}</p>
    </main>
  `,
  styles: `
    main {
      padding: 2rem;
    }
  `,
})
export class MainView {
  protected readonly store = inject(AppStore);
  protected readonly git = computed(() => (this.store.gitFound() ? `Git ${this.store.gitVersion()}` : "Git was not found"));
}
