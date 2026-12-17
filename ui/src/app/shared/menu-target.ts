import { DestroyRef, Directive, ElementRef, inject, input } from "@angular/core";
import type { MenuTarget } from "../state/with-overlay";

/** A virtual row can be reused. Read its current item at the time the menu opens. */
const items = new WeakMap<Element, () => MenuTarget | null>();

@Directive({ selector: "[menuTarget]", host: { "data-menu-item": "" } })
export class MenuItem {
  readonly menuTarget = input.required<MenuTarget | null>();

  constructor() {
    const element = inject(ElementRef).nativeElement;
    items.set(element, this.menuTarget);
    inject(DestroyRef).onDestroy(() => items.delete(element));
  }
}

export function targetOf(element: Element): MenuTarget | null {
  return items.get(element)?.() ?? null;
}

export function isMenuKey(event: KeyboardEvent): boolean {
  return (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)) && !!document.getSelection()?.isCollapsed;
}
