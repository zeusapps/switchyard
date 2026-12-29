import { ChangeDetectionStrategy, Component, input, output, signal } from "@angular/core";

const ARROW_STEP = 16;
const SHIFT_ARROW_STEP = 64;
/** How far the pointer goes inward from the edge of a collapsed area before the drag opens it. */
const OPEN_DRAG = 4;

/**
 * The border between two areas. It works with the pointer, with the arrow keys and by double-click.
 * It holds no state of the area: the parent gives the current size and the limits, and receives the new size.
 *
 * With `collapsible`, a drag of more than half of the smallest size past it, or the key that makes the area smaller at that size,
 * asks to collapse the area. The handle of a collapsed area opens it: by a click, a drag inward, or the key that makes it larger.
 */
@Component({
  selector: "app-resize-handle",
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: "./resize-handle.html",
  styleUrl: "./resize-handle.scss",
  host: {
    role: "separator",
    "aria-orientation": "vertical",
    tabindex: "0",
    "[attr.aria-label]": "label()",
    "[attr.aria-valuenow]": "collapsed() ? 0 : value()",
    "[attr.aria-valuemin]": "collapsed() ? 0 : min()",
    "[attr.aria-valuemax]": "max()",
    "[attr.aria-valuetext]": "collapsed() ? 'Collapsed' : null",
    "[attr.title]": "collapsed() ? 'Click or drag to show the panel' : null",
    "[class.dragging]": "dragging()",
    "[class.collapsed]": "collapsed()",
    "[class.will-collapse]": "willCollapse()",
    "[class.right]": "direction() === -1",
    "(pointerdown)": "start($event)",
    "(pointermove)": "move($event)",
    "(pointerup)": "release($event)",
    "(pointercancel)": "end()",
    "(lostpointercapture)": "end()",
    "(keydown)": "key($event)",
    "(dblclick)": "collapsed() || reset.emit()",
  },
})
export class ResizeHandle {
  readonly label = input.required<string>();
  readonly value = input.required<number>();
  readonly min = input.required<number>();
  readonly max = input.required<number>();
  /** 1 when moving the border to the right makes the area wider (a sidebar), -1 when it makes it narrower (a panel on the right). */
  readonly direction = input<1 | -1>(1);
  readonly collapsible = input(false);
  readonly collapsed = input(false);

  readonly valueChange = output<number>();
  /** Double-click or Enter: go back to the default size. */
  readonly reset = output<void>();
  readonly collapsedChange = output<boolean>();

  protected readonly dragging = signal(false);
  /** Letting go now collapses the area. */
  protected readonly willCollapse = signal(false);
  private origin = { x: 0, value: 0 };

  protected start(event: PointerEvent): void {
    if (event.button !== 0) return;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.origin = { x: event.clientX, value: this.value() };
    this.dragging.set(true);
    event.preventDefault();
  }

  protected move(event: PointerEvent): void {
    if (!this.dragging()) return;
    const inward = this.direction() * (event.clientX - this.origin.x);
    if (this.collapsed()) {
      if (inward < OPEN_DRAG) return;
      // Opened at its earlier size; the drag ends with that.
      this.end();
      this.collapsedChange.emit(false);
      return;
    }
    const wanted = this.origin.value + inward;
    this.willCollapse.set(this.collapsible() && wanted < this.min() / 2);
    this.set(wanted);
  }

  protected release(event: PointerEvent): void {
    if (!this.dragging()) return;
    this.move(event);
    if (!this.dragging()) return;
    if (this.collapsed()) {
      // A click: the pointer did not leave the edge.
      if (Math.abs(event.clientX - this.origin.x) < OPEN_DRAG) this.collapsedChange.emit(false);
    } else if (this.willCollapse()) {
      // The area opens again at the size that it had before this drag.
      this.valueChange.emit(this.origin.value);
      this.collapsedChange.emit(true);
    }
    this.end();
  }

  protected end(): void {
    this.dragging.set(false);
    this.willCollapse.set(false);
  }

  protected key(event: KeyboardEvent): void {
    // A chord is a command of the app.
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const step = event.shiftKey ? SHIFT_ARROW_STEP : ARROW_STEP;
    const larger = this.direction() === 1 ? "ArrowRight" : "ArrowLeft";
    const smaller = this.direction() === 1 ? "ArrowLeft" : "ArrowRight";
    if (this.collapsed()) {
      if (event.key === larger || event.key === "Enter") this.collapsedChange.emit(false);
      else if (event.key !== smaller && event.key !== "Home" && event.key !== "End") return;
      event.preventDefault();
      return;
    }
    switch (event.key) {
      case smaller:
        if (this.collapsible() && this.value() <= this.min()) this.collapsedChange.emit(true);
        else this.set(this.value() - step);
        break;
      case larger:
        this.set(this.value() + step);
        break;
      case "Home":
        this.set(this.min());
        break;
      case "End":
        this.set(this.max());
        break;
      case "Enter":
        this.reset.emit();
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  private set(value: number): void {
    const next = Math.min(this.max(), Math.max(this.min(), value));
    if (next !== this.value()) this.valueChange.emit(next);
  }
}
