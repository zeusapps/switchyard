import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import { ResizeHandle } from "../../shared/resize-handle/resize-handle";
import { AppStore } from "../../state/app.store";
import { DEFAULT_DETAILS_WIDTH, DEFAULT_SIDEBAR_WIDTH } from "../../state/with-preferences";
import { DetailsPanel } from "../details-panel/details-panel";
import { MainView } from "../main-view/main-view";
import { Sidebar } from "../sidebar/sidebar";

export const SIDEBAR_LIMITS = { min: 180, max: 480 } as const;
export const DETAILS_LIMITS = { min: 260, max: 640 } as const;
/** The main view keeps at least this much room while the panels are resized. */
export const MAIN_MIN_WIDTH = 360;
const MIN_WINDOW_WIDTH = 800;

/** Sidebar, main view and details panel side by side, with a handle on each border. Keeps the main view from collapsing. */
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
  protected readonly viewport = signal(window.innerWidth);

  /**
   * The limits are made for a window of at least 800 pixels, which is the least the window asks for. The window library may not enforce
   * that while the border is dragged, so in a smaller window all the limits shrink in proportion and the layout still works.
   */
  private readonly scale = computed(() => Math.min(1, this.viewport() / MIN_WINDOW_WIDTH));
  protected readonly sidebarLimits = computed(() => scaled(SIDEBAR_LIMITS, this.scale()));
  protected readonly detailsLimits = computed(() => scaled(DETAILS_LIMITS, this.scale()));

  /** What the two panels may share. The saved sizes are kept as they are; only the sizes in use shrink in a small window. */
  private readonly room = computed(() =>
    Math.max(this.viewport() - MAIN_MIN_WIDTH * this.scale(), this.sidebarLimits().min + this.detailsLimits().min),
  );

  private readonly sizes = computed(() => {
    const { min: sidebarMin, max: sidebarMax } = this.sidebarLimits();
    const { min: detailsMin, max: detailsMax } = this.detailsLimits();
    const sidebar = clamp(this.store.sidebarWidth(), sidebarMin, sidebarMax);
    const details = clamp(this.store.detailsWidth(), detailsMin, detailsMax);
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
  protected readonly sidebarUpTo = computed(() => Math.max(this.sidebarLimits().min, Math.min(this.sidebarLimits().max, this.room() - this.detailsWidth())));
  protected readonly detailsUpTo = computed(() => Math.max(this.detailsLimits().min, Math.min(this.detailsLimits().max, this.room() - this.sidebarWidth())));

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
