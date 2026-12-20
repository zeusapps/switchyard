import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from "@angular/core";
import { RefActions } from "../overlays/ref-actions";
import { edgeScroll, movedFarEnough } from "./drag-geometry";

/**
 * The drag of a branch onto a branch (step 10, decision 1). It watches the pointer on the whole window: a branch of the sidebar or a label
 * of the graph that carries `data-drag-branch` starts a drag after the pointer has moved a few pixels, the local branches that carry
 * `data-drop-branch` are marked while it lasts and the one under the pointer is highlighted, and a list with `data-drag-scroll` scrolls near
 * its edges. Pointer events, not HTML drag and drop: the window host uses that for folders from the file manager, and pointer events behave
 * the same in WebView2 and WKWebView. A drop never runs anything: it asks the actions for the menu. Escape, a drop anywhere else, and a lost
 * pointer cancel the drag.
 */
@Component({
  selector: "app-branch-drag",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (ghost(); as drag) {
    <div class="ghost" data-testid="drag-ghost" aria-hidden="true" [style.left.px]="drag.x + 14" [style.top.px]="drag.y + 14">{{ drag.name }}</div>
  }`,
  styleUrl: "./branch-drag.scss",
})
export class BranchDrag {
  private readonly actions = inject(RefActions);
  /** The label that follows the pointer while a drag lasts. */
  protected readonly ghost = signal<{ name: string; x: number; y: number } | null>(null);

  private pending: { pointerId: number; name: string; x: number; y: number } | null = null;
  private dragging: { pointerId: number; name: string } | null = null;
  private pointer = { x: 0, y: 0 };
  private hover: Element | null = null;
  private frame = 0;

  constructor() {
    const listen = <K extends keyof DocumentEventMap>(type: K, handler: (event: DocumentEventMap[K]) => void) => {
      document.addEventListener(type, handler, true);
      inject(DestroyRef).onDestroy(() => document.removeEventListener(type, handler, true));
    };
    listen("pointerdown", (event) => this.down(event));
    listen("pointermove", (event) => this.move(event));
    listen("pointerup", (event) => this.up(event));
    listen("pointercancel", () => this.cancel());
    listen("lostpointercapture", () => this.cancel());
    listen("keydown", (event) => this.key(event));
    listen("selectstart", (event) => (this.pending || this.dragging) && event.preventDefault());
    const onBlur = () => this.cancel();
    window.addEventListener("blur", onBlur);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener("blur", onBlur);
      this.cancel();
    });
  }

  private down(event: PointerEvent): void {
    this.cancel();
    // A Ctrl or Cmd click compares, and only the main button of a mouse or a pen drags.
    if (event.button !== 0 || event.pointerType === "touch" || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const name = (event.target as Element | null)?.closest?.("[data-drag-branch]")?.getAttribute("data-drag-branch");
    if (!name) return;
    this.pending = { pointerId: event.pointerId, name, x: event.clientX, y: event.clientY };
  }

  private move(event: PointerEvent): void {
    this.pointer = { x: event.clientX, y: event.clientY };
    if (this.pending && event.pointerId === this.pending.pointerId) {
      if ((event.buttons & 1) === 0) {
        this.pending = null;
        return;
      }
      if (!movedFarEnough(event.clientX - this.pending.x, event.clientY - this.pending.y)) return;
      this.begin(this.pending);
    }
    if (!this.dragging) return;
    event.preventDefault();
    this.ghost.set({ name: this.dragging.name, x: event.clientX, y: event.clientY });
  }

  private begin(pending: { pointerId: number; name: string }): void {
    this.pending = null;
    this.dragging = { pointerId: pending.pointerId, name: pending.name };
    document.body.setAttribute("data-branch-drag", pending.name);
    try {
      document.documentElement.setPointerCapture(pending.pointerId);
    } catch {
      // The pointer is already gone: the next event ends the drag.
    }
    this.frame = requestAnimationFrame(() => this.tick());
  }

  /** Marks the branches that accept the drop (every local branch but the dragged one), and highlights the one under the pointer. */
  private mark(): void {
    const drag = this.dragging;
    if (!drag) return;
    for (const element of Array.from(document.querySelectorAll("[data-drop-branch]"))) {
      element.toggleAttribute("data-drop-accept", element.getAttribute("data-drop-branch") !== drag.name);
    }
    const under = document.elementFromPoint(this.pointer.x, this.pointer.y)?.closest("[data-drop-branch]") ?? null;
    const target = under && under.getAttribute("data-drop-branch") !== drag.name ? under : null;
    if (target !== this.hover) {
      this.hover?.removeAttribute("data-drop-hover");
      target?.setAttribute("data-drop-hover", "");
      this.hover = target;
    }
  }

  /** Each frame: the lists near the pointer's edge scroll, and the marks follow the rows that scrolling brings in. */
  private tick(): void {
    if (!this.dragging) return;
    for (const list of Array.from(document.querySelectorAll<HTMLElement>("[data-drag-scroll]"))) {
      const box = list.getBoundingClientRect();
      if (this.pointer.x < box.left || this.pointer.x > box.right || box.height <= 0) continue;
      const step = edgeScroll(this.pointer.y, box.top, box.bottom);
      if (step !== 0) list.scrollTop += step;
    }
    this.mark();
    this.frame = requestAnimationFrame(() => this.tick());
  }

  private up(event: PointerEvent): void {
    this.pending = null;
    const drag = this.dragging;
    if (!drag) return;
    this.pointer = { x: event.clientX, y: event.clientY };
    this.mark();
    const target = this.hover?.getAttribute("data-drop-branch") ?? null;
    this.finish();
    // The click that follows a drag must not select the row the pointer was released on.
    const swallow = (click: Event) => (click.stopPropagation(), click.preventDefault());
    document.addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => document.removeEventListener("click", swallow, true));
    if (target) void this.actions.drop(drag.name, target, event.clientX, event.clientY);
  }

  private key(event: KeyboardEvent): void {
    if (event.key !== "Escape" || !this.dragging) return;
    event.preventDefault();
    event.stopPropagation();
    this.cancel();
  }

  private cancel(): void {
    this.pending = null;
    if (this.dragging) this.finish();
  }

  private finish(): void {
    const drag = this.dragging;
    this.dragging = null;
    cancelAnimationFrame(this.frame);
    this.hover?.removeAttribute("data-drop-hover");
    this.hover = null;
    for (const element of Array.from(document.querySelectorAll("[data-drop-accept]"))) element.removeAttribute("data-drop-accept");
    document.body.removeAttribute("data-branch-drag");
    this.ghost.set(null);
    if (drag) {
      try {
        document.documentElement.releasePointerCapture(drag.pointerId);
      } catch {
        // Already released.
      }
    }
  }
}
