import { DOCUMENT } from "@angular/common";
import { ApplicationRef, Injectable, inject } from "@angular/core";
import { AppStore } from "../../state/app.store";
import { Panels } from "./panels";

/** The two panels that can be collapsed, with what holds each. */
const ROOTS = { sidebar: "app-sidebar", details: "app-details-panel" } as const;
export type Side = keyof typeof ROOTS;
const SIDES = Object.keys(ROOTS) as Side[];

/**
 * Collapses and opens the side panels. A collapsed panel does not keep the focus: one that is inside goes to the main view. The
 * state is a saved preference, one for all tabs.
 */
@Injectable({ providedIn: "root" })
export class SidePanels {
  private readonly store = inject(AppStore);
  private readonly panels = inject(Panels);
  private readonly document = inject(DOCUMENT);
  private readonly app = inject(ApplicationRef);
  /** The panels that the command for both collapsed, which it brings back; null once a panel was collapsed or opened otherwise. */
  private together: readonly Side[] | null = null;

  collapsed(side: Side): boolean {
    return side === "sidebar" ? !!this.store.sidebarCollapsed?.() : !!this.store.detailsCollapsed?.();
  }

  set(side: Side, collapsed: boolean): void {
    this.together = null;
    this.apply(side, collapsed);
  }

  toggle(side: Side): void {
    this.set(side, !this.collapsed(side));
  }

  /** Opens a collapsed panel for what is about to put the focus into it: the panel is drawn at once, so that it can take it. */
  open(side: Side): void {
    if (!this.collapsed(side)) return;
    this.set(side, false);
    this.app.tick();
  }

  /** Collapses every open panel. With both collapsed, opens what it collapsed, or both when they were collapsed one by one. */
  toggleBoth(): void {
    const open = SIDES.filter((side) => !this.collapsed(side));
    const back = open.length === 0 ? (this.together ?? SIDES) : null;
    for (const side of back ?? open) this.apply(side, !back);
    this.together = back ? null : open;
  }

  private apply(side: Side, collapsed: boolean): void {
    if (this.collapsed(side) === collapsed) return;
    if (collapsed) this.leave(side);
    if (side === "sidebar") this.store.setSidebarCollapsed(collapsed);
    else this.store.setDetailsCollapsed(collapsed);
  }

  private leave(side: Side): void {
    const active = this.document.activeElement;
    if (!(active instanceof HTMLElement) || !active.closest(ROOTS[side])) return;
    if (!this.panels.focus("main")) active.blur();
  }
}
