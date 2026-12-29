import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import { ResizeHandle } from "../../shared/resize-handle/resize-handle";
import { AppStore } from "../../state/app.store";
import { DEFAULT_DETAILS_WIDTH, DEFAULT_SIDEBAR_WIDTH } from "../../state/with-preferences";
import { DetailsPanel } from "../details-panel/details-panel";
import { SidePanels } from "../keyboard/side-panels";
import { MainView } from "../main-view/main-view";
import { Sidebar } from "../sidebar/sidebar";

export const SIDEBAR_LIMITS = { min: 180, max: 480 } as const;
export const DETAILS_LIMITS = { min: 260, max: 640 } as const;
/** The main view keeps at least this much room while the panels are resized. */
export const MAIN_MIN_WIDTH = 360;
/** The room of a collapsed panel: its handle, as an edge at the window's side. */
export const EDGE_WIDTH = 6;
const MIN_WINDOW_WIDTH = 800;

/**
 * Sidebar, main view and details panel side by side, with a handle on each border. Keeps the main view from collapsing. Each side
 * panel can be collapsed: it takes no room then but its handle.
 */
@Component({
  selector: "app-workspace",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Sidebar, MainView, DetailsPanel, ResizeHandle],
  templateUrl: "./workspace.html",
  styleUrl: "./workspace.scss",
  host: { "(window:resize)": "measure()" },
})
export class Workspace {
  protected readonly store = inject(AppStore);
  protected readonly sides = inject(SidePanels);
  protected readonly sidebarCollapsed = computed(() => this.sides.collapsed("sidebar"));
  protected readonly detailsCollapsed = computed(() => this.sides.collapsed("details"));
  protected readonly viewport = signal(window.innerWidth);

  /**
   * The limits are made for a window of at least 800 pixels, which is the least the window asks for. The window library may not enforce
   * that while the border is dragged, so in a smaller window all the limits shrink in proportion and the layout still works.
   */
  private readonly scale = computed(() => Math.min(1, this.viewport() / MIN_WINDOW_WIDTH));
  protected readonly sidebarLimits = computed(() => scaled(SIDEBAR_LIMITS, this.scale()));
  protected readonly detailsLimits = computed(() => scaled(DETAILS_LIMITS, this.scale()));

  /** What the two panels may share. The saved sizes are kept as they are; only the sizes in use shrink in a small window. */
  private readonly room = computed(() => {
    const edges = (this.sidebarCollapsed() ? EDGE_WIDTH : 0) + (this.detailsCollapsed() ? EDGE_WIDTH : 0);
    const least = (this.sidebarCollapsed() ? 0 : this.sidebarLimits().min) + (this.detailsCollapsed() ? 0 : this.detailsLimits().min);
    return Math.max(this.viewport() - MAIN_MIN_WIDTH * this.scale() - edges, least);
  });

  /** The width of each panel. A collapsed one has the width at which its content stays laid out, unseen. */
  private readonly sizes = computed(() => {
    const { min: sidebarMin, max: sidebarMax } = this.sidebarLimits();
    const { min: detailsMin, max: detailsMax } = this.detailsLimits();
    const sidebar = clamp(this.store.sidebarWidth(), sidebarMin, sidebarMax);
    const details = clamp(this.store.detailsWidth(), detailsMin, detailsMax);
    if (this.sidebarCollapsed() || this.detailsCollapsed()) {
      // One panel at most takes room, and it has all of it.
      return {
        sidebar: this.sidebarCollapsed() ? sidebar : Math.min(sidebar, this.room()),
        details: this.detailsCollapsed() ? details : Math.min(details, this.room()),
      };
    }
    const overflow = sidebar + details - this.room();
    if (overflow <= 0) return { sidebar, details };
    // Both panels give up room in proportion to how far they are above their minimum.
    const sidebarSlack = sidebar - sidebarMin;
    const detailsSlack = details - detailsMin;
    const share = overflow / (sidebarSlack + detailsSlack);
    return { sidebar: sidebar - sidebarSlack * share, details: details - detailsSlack * share };
  });

  protected readonly sidebarWidth = computed(() => Math.round(this.sizes().sidebar));
  protected readonly detailsWidth = computed(() => Math.round(this.sizes().details));
  protected readonly sidebarUpTo = computed(() => this.upTo(this.sidebarLimits(), this.detailsCollapsed() ? 0 : this.detailsWidth()));
  protected readonly detailsUpTo = computed(() => this.upTo(this.detailsLimits(), this.sidebarCollapsed() ? 0 : this.sidebarWidth()));

  protected readonly columns = computed(() => {
    const sidebar = this.sidebarCollapsed() ? `0px ${EDGE_WIDTH}px` : `${this.sidebarWidth()}px 0px`;
    const details = this.detailsCollapsed() ? `${EDGE_WIDTH}px 0px` : `0px ${this.detailsWidth()}px`;
    return `${sidebar} minmax(0, 1fr) ${details}`;
  });

  private upTo(limits: { min: number; max: number }, other: number): number {
    return Math.max(limits.min, Math.min(limits.max, this.room() - other));
  }

  protected measure(): void {
    this.viewport.set(window.innerWidth);
  }

  protected resetSidebar(): void {
    this.store.setSidebarWidth(DEFAULT_SIDEBAR_WIDTH);
  }

  protected resetDetails(): void {
    this.store.setDetailsWidth(DEFAULT_DETAILS_WIDTH);
  }
}

function scaled(limits: { min: number; max: number }, scale: number): { min: number; max: number } {
  return { min: Math.round(limits.min * scale), max: limits.max };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
