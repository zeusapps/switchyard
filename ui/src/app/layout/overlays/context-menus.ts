import { DestroyRef, Directive, effect, inject } from "@angular/core";
import { targetOf } from "../../shared/menu-target";
import { isMac } from "../../shared/platform";
import { watchPresses } from "../../shared/watch-presses";
import { AppStore } from "../../state/app.store";
import { errorText } from "../../state/notice";
import type { ChangesData } from "../../state/with-changes";
import type { MenuTarget } from "../../state/with-overlay";

function editable(element: Element): boolean {
  return !!element.closest("input,textarea") || (element instanceof HTMLElement && element.isContentEditable);
}

function selected(event: MouseEvent): boolean {
  const selection = document.getSelection();
  if (!selection || selection.isCollapsed) return false;
  for (let index = 0; index < selection.rangeCount; index++) {
    for (const rect of Array.from(selection.getRangeAt(index).getClientRects())) {
      if (event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom) return true;
    }
  }
  return false;
}

/** One handler for the window. The focus of a list belongs to its container, its current row to aria-activedescendant. */
@Directive({
  selector: "[appContextMenus]",
  host: { "(document:contextmenu)": "context($event)", "(document:appmenu)": "menu($event)" },
})
export class ContextMenus {
  private readonly store = inject(AppStore);
  private marked?: Element;
  private owner: string | null = null;
  /** Counts the menus that were asked for: one that waits for its read is dropped when a newer one was asked for. */
  private asked = 0;

  constructor() {
    const visibility = new IntersectionObserver((entries) => {
      if (this.store.overlay()?.kind === "menu" && entries.some((entry) => entry.target === this.marked && !entry.isIntersecting)) {
        this.store.dismissOverlay();
      }
    });
    inject(DestroyRef).onDestroy(() => visibility.disconnect());
    effect(() => {
      const overlay = this.store.overlay();
      visibility.disconnect();
      if (overlay?.kind !== "menu") {
        this.mark(undefined);
      } else if (this.marked) {
        visibility.observe(this.marked);
        const target = overlay.target;
        const gone = (target.kind === "tab" && !this.store.tabs().some((tab) => tab.id === target.tab.id))
          || (target.kind === "group" && !this.store.tabs().some((tab) => tab.group === target.key));
        // A virtual row can be assigned a different item before it leaves the viewport.
        const current = targetOf(this.marked);
        const recycled = (target.kind === "commit" && (current?.kind !== "commit" || target.row.hash !== current.row.hash))
          || (target.kind === "uncommitted" && current?.kind !== "uncommitted")
          || (target.kind === "file" && (current?.kind !== "file" || target.file.path !== current.file.path || target.file.group !== current.file.group));
        // The menu of a tab, a group or the mascot is not about what the active tab shows. It stays when another tab becomes
        // active, which can be the answer to a click made just before the menu was opened.
        const ofActiveTab = target.kind !== "tab" && target.kind !== "group" && target.kind !== "mascot";
        if (gone || recycled || (ofActiveTab && this.owner !== this.store.activeId())) this.store.dismissOverlay();
      }
    });

    // A Mac Ctrl+click can also deliver a plain click. Never select its row or start dragging a tab.
    const capture = (event: MouseEvent) => {
      const element = event.target as Element;
      // Some engines also send a contextmenu event on key release. It must not dismiss the keyboard menu.
      if (event.type === "contextmenu" && event.button !== 2 && this.store.overlay()?.kind === "menu") {
        event.preventDefault();
        event.stopPropagation();
      }
      if (event.type === "auxclick" && event.button === 2 && this.store.overlay()?.kind === "menu") {
        event.stopPropagation();
      }
      if (event.type === "contextmenu" || !isMac() || !event.ctrlKey || event.button !== 0 || editable(element) || selected(event)) return;
      event.stopPropagation();
      if (event.type === "click") this.context(event);
    };
    for (const type of ["click", "mousedown", "auxclick", "contextmenu"] as const) {
      document.addEventListener(type, capture, true);
      inject(DestroyRef).onDestroy(() => document.removeEventListener(type, capture, true));
    }
  }

  protected context(event: MouseEvent): void {
    const element = event.target as Element;
    if (editable(element) || selected(event)) return;
    event.preventDefault();
    this.open(element, event.clientX, event.clientY);
  }

  /** The menu key: the menu of the row that the keyboard is on, or of the element that has the focus. */
  protected menu(event: Event): void {
    const element = event.target as Element;
    // A virtual list may have scrolled its row out of view.
    element.dispatchEvent(new Event("revealcursor"));
    const id = element.getAttribute("aria-activedescendant");
    // Virtual lists scroll in their own key handler. Wait for that exact row to be rendered.
    let frames = 0;
    const show = () => {
      if (this.store.overlay() || document.activeElement !== element || element.getAttribute("aria-activedescendant") !== id) return;
      const row = id ? document.getElementById(id) : element;
      if (!row) {
        if (frames++ < 30) requestAnimationFrame(show);
        return;
      }
      if (id) row.scrollIntoView({ block: "nearest", inline: "nearest" });
      const rect = row.getBoundingClientRect();
      this.open(row, rect.left + 12, rect.bottom);
    };
    show();
  }

  private mark(row: Element | undefined): void {
    this.marked?.classList.remove("menu-target");
    this.marked = row;
    row?.classList.add("menu-target");
  }

  private open(element: Element, x: number, y: number): void {
    if (this.store.overlay()) return;
    const row = element.closest("[data-menu-item]");
    if (!row) return;
    const target = targetOf(row);
    if (!target) return;
    this.asked++;
    if (target.kind === "uncommitted") this.openUncommitted(row, x, y);
    else this.show(row, target, x, y);
  }

  /**
   * The menu of the uncommitted changes needs their lists, which are read first when another selection is shown. It does not open
   * when the user has gone on meanwhile, which a later press of the mouse or of a key also says.
   */
  private openUncommitted(row: Element, x: number, y: number): void {
    const id = this.store.activeId();
    if (!id) return;
    const shown = this.store.shownWorkingChanges(id);
    if (shown) return this.show(row, { kind: "uncommitted", changes: shown }, x, y);
    const mine = this.asked;
    const presses = watchPresses();
    const open = (changes: ChangesData | null) => {
      presses.stop();
      if (!presses.pressed() && mine === this.asked && this.store.activeId() === id && !this.store.overlay() && row.isConnected) this.show(row, { kind: "uncommitted", changes }, x, y);
    };
    void this.store.readWorkingChanges(id).then(open, (error) => {
      console.error(error);
      this.store.setNotice(id, { kind: "message", text: `The changed files could not be read. ${errorText(error)}` });
      open(null);
    });
  }

  private show(row: Element, target: MenuTarget, x: number, y: number): void {
    this.owner = this.store.activeId();
    this.mark(row);
    this.store.showMenu(target, x, y);
  }
}
