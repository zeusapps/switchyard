import { ChangeDetectionStrategy, Component, input, output, signal } from "@angular/core";

const ARROW_STEP = 16;
const SHIFT_ARROW_STEP = 64;

/**
 * The border between two areas. It works with the pointer, with the arrow keys and by double-click.
 * It holds no state of the area: the parent gives the current size and the limits, and receives the new size.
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
    "[attr.aria-valuenow]": "value()",
    "[attr.aria-valuemin]": "min()",
    "[attr.aria-valuemax]": "max()",
    "[class.dragging]": "dragging()",
    "(pointerdown)": "start($event)",
    "(pointermove)": "move($event)",
    "(pointerup)": "end()",
    "(pointercancel)": "end()",
    "(lostpointercapture)": "end()",
    "(keydown)": "key($event)",
    "(dblclick)": "reset.emit()",
  },
})
export class ResizeHandle {
  readonly label = input.required<string>();
  readonly value = input.required<number>();
  readonly min = input.required<number>();
  readonly max = input.required<number>();
  /** 1 when moving the border to the right makes the area wider (a sidebar), -1 when it makes it narrower (a panel on the right). */
  readonly direction = input<1 | -1>(1);

  readonly valueChange = output<number>();
  /** Double-click or Enter: go back to the default size. */
  readonly reset = output<void>();

  protected readonly dragging = signal(false);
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
    this.set(this.origin.value + this.direction() * (event.clientX - this.origin.x));
  }

  protected end(): void {
    this.dragging.set(false);
  }

  protected key(event: KeyboardEvent): void {
    const step = event.shiftKey ? SHIFT_ARROW_STEP : ARROW_STEP;
    switch (event.key) {
      case "ArrowLeft":
        this.set(this.value() - this.direction() * step);
        break;
      case "ArrowRight":
        this.set(this.value() + this.direction() * step);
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
