import { ChangeDetectionStrategy, Component } from "@angular/core";

@Component({
  selector: "app-details-panel",
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: "./details-panel.html",
  styleUrl: "./details-panel.scss",
})
export class DetailsPanel {}
