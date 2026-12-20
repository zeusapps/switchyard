import { ChangeDetectionStrategy, Component } from "@angular/core";
import { BranchDrag } from "./layout/branch-drag/branch-drag";
import { ContextMenus } from "./layout/overlays/context-menus";
import { Overlays } from "./layout/overlays/overlays";
import { StatusBar } from "./layout/status-bar/status-bar";
import { TabBar } from "./layout/tab-bar/tab-bar";
import { Workspace } from "./layout/workspace/workspace";

/** Arranges the areas of the window and does nothing else. */
@Component({
  selector: "app-root",
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [ContextMenus],
  imports: [TabBar, Workspace, StatusBar, Overlays, BranchDrag],
  templateUrl: "./app.html",
  styleUrl: "./app.scss",
})
export class App {}
