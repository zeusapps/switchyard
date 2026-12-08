import { ChangeDetectionStrategy, Component } from "@angular/core";
import { StatusBar } from "./layout/status-bar/status-bar";
import { TabBar } from "./layout/tab-bar/tab-bar";
import { Workspace } from "./layout/workspace/workspace";

/** Arranges the areas of the window and does nothing else. */
@Component({
  selector: "app-root",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TabBar, Workspace, StatusBar],
  templateUrl: "./app.html",
  styleUrl: "./app.scss",
})
export class App {}
