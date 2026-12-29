import { DestroyRef, Directive, ElementRef, afterNextRender, inject, input } from "@angular/core";

/** The badge of an agent stands after its tab. It is not a step of the row: Down reaches it from the tab, Up goes back. */
const MARK = "app-agent-mark";

/**
 * A row of controls that is one Tab stop (design decision 16): Left and Right move along it, Home and End go to its ends, and Tab
 * leaves it. The controls are those that the selector finds; anything else in the row is left out of the walk of Tab.
 */
@Directive({
  selector: "[appRowKeys]",
  host: { "(keydown)": "key($event)", "(focusin)": "focused($event)" },
})
export class RowKeys {
  readonly stops = input.required<string>({ alias: "appRowKeys" });
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private last: HTMLElement | null = null;

  constructor() {
    const destroyed = inject(DestroyRef);
    afterNextRender(() => {
      const observer = new MutationObserver(() => this.apply());
      observer.observe(this.host, { childList: true, subtree: true, attributes: true, attributeFilter: ["tabindex", "aria-selected", "class"] });
      destroyed.onDestroy(() => observer.disconnect());
      this.apply();
    });
  }

  private controls(): HTMLElement[] {
    return Array.from(this.host.querySelectorAll<HTMLElement>(this.stops()));
  }

  /** One control of the row is the Tab stop: the one that had the focus, else the chosen one, else the first. */
  private apply(): void {
    const controls = this.controls();
    const stop = (this.last && controls.includes(this.last) ? this.last : null) ?? controls.find((control) => control.getAttribute("aria-selected") === "true") ?? controls[0];
    for (const element of Array.from(this.host.querySelectorAll<HTMLElement>(`button, [tabindex], ${MARK}`))) {
      const index = element === stop ? 0 : -1;
      if (element.getAttribute("tabindex") !== String(index)) element.setAttribute("tabindex", String(index));
    }
  }

  protected focused(event: FocusEvent): void {
    const target = event.target as HTMLElement;
    if (!this.controls().includes(target)) return;
    this.last = target;
    this.apply();
  }

  protected key(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || target.closest("input,textarea,select")) return;
    const controls = this.controls();
    const tab = target.closest("app-tab");
    const onMark = target.matches(MARK);
    const at = controls.indexOf(onMark ? (tab?.querySelector<HTMLElement>('[role="tab"]') as HTMLElement) : target);
    let next: HTMLElement | null | undefined;
    switch (event.key) {
      case "ArrowRight":
        next = controls[(at + 1) % controls.length];
        break;
      case "ArrowLeft":
        next = controls[(at - 1 + controls.length) % controls.length];
        break;
      case "Home":
        next = controls[0];
        break;
      case "End":
        next = controls[controls.length - 1];
        break;
      case "ArrowDown":
        next = tab?.querySelector<HTMLElement>(MARK);
        break;
      case "ArrowUp":
        next = onMark ? controls[at] : null;
        break;
    }
    if (!next || (at < 0 && !onMark)) return;
    event.preventDefault();
    next.focus();
  }
}
