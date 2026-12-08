import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import { MainView } from "./layout/main-view";
import { StatusBar } from "./layout/status-bar";
import { AppStore } from "./state/app.store";

@Component({
  selector: "app-root",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MainView, StatusBar],
  template: `
    <app-main-view />
    <app-status-bar />
  `,
})
export class App {
  constructor() {
    void inject(AppStore).start();
  }
}
