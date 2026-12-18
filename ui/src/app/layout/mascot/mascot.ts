import { ChangeDetectionStrategy, Component, inject, input } from "@angular/core";
import { MenuItem } from "../../shared/menu-target";
import { MascotArt } from "../../shared/mascot/mascot-art";
import { AppStore } from "../../state/app.store";
import type { MascotPlace } from "../../state/with-mascot";

/**
 * One place for the raccoon switchman. The store says where he is; this component shows him, his steam, or at home only his lantern
 * while he is in the main view, so there is never more than one of him.
 */
@Component({
  selector: "sy-mascot",
  imports: [MenuItem, MascotArt],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: "./mascot.html",
  styleUrl: "./mascot.scss",
  host: { "[class.at-home]": "place() === 'home'", "[class.in-main]": "place() === 'main'", "[class.in-question]": "place() === 'question'" },
})
export class Mascot {
  readonly place = input.required<MascotPlace>();
  protected readonly store = inject(AppStore);

  protected retainFocus(event: MouseEvent): void {
    if (event.button === 0) event.preventDefault();
  }
}
