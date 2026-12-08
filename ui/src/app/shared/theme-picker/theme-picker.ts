import { ChangeDetectionStrategy, Component, input, output } from "@angular/core";
import { Theme } from "../../core/api-client";

interface Choice {
  value: Theme;
  label: string;
}

/** Three choices in one group: follow the system, light, dark. */
@Component({
  selector: "app-theme-picker",
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: "./theme-picker.html",
  styleUrl: "./theme-picker.scss",
})
export class ThemePicker {
  readonly theme = input.required<Theme>();
  readonly themeChange = output<Theme>();

  protected readonly choices: Choice[] = [
    { value: "system", label: "System" },
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" },
  ];
}
