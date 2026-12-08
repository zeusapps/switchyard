import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import { ThemePicker } from "../../shared/theme-picker/theme-picker";
import { AppStore } from "../../state/app.store";

/** The top bar. Repository tabs will go in the empty area; for now it holds the app name and the theme choice. */
@Component({
  selector: "app-tab-bar",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ThemePicker],
  templateUrl: "./tab-bar.html",
  styleUrl: "./tab-bar.scss",
})
export class TabBar {
  protected readonly store = inject(AppStore);
}
