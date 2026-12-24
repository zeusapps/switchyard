import { CdkDrag, CdkDragDrop, CdkDropList, DragDropModule } from "@angular/cdk/drag-drop";
import { CdkScrollable } from "@angular/cdk/scrolling";
import { DOCUMENT } from "@angular/common";
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, afterRenderEffect, computed, inject, untracked, viewChild } from "@angular/core";
import { isMac, openShortcutText, shortcutLetter } from "../../shared/platform";
import { ThemePicker } from "../../shared/theme-picker/theme-picker";
import { MenuItem } from "../../shared/menu-target";
import { AppStore } from "../../state/app.store";
import { BarItem, barItems, movedInGroup, movedItem } from "../../state/tab-order";
import { NameField } from "./name-field";
import { TabItem } from "./tab-item";

/** The top bar: the app name, the repository tabs, the open button and the theme choice. Also takes the tab shortcuts. */
@Component({
  selector: "app-tab-bar",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MenuItem, NameField, TabItem, ThemePicker, DragDropModule, CdkScrollable],
  templateUrl: "./tab-bar.html",
  styleUrl: "./tab-bar.scss",
})
export class TabBar {
  protected readonly store = inject(AppStore);
  protected readonly commandsShortcut = isMac() ? "Cmd+P" : "Ctrl+P";
  protected readonly shortcut = openShortcutText();
  protected readonly items = computed(() => barItems(this.store.tabs()));
  private readonly list = viewChild.required<ElementRef<HTMLElement>>("list");
  /** What can move the active tab out of view: another active tab, and another order or other names of the tabs. */
  private readonly layout = computed(() =>
    [this.store.activeId(), ...this.store.tabs().map((tab) => `${tab.id} ${tab.groupName ?? ""} ${tab.shortName} ${tab.state}`), !!this.store.renaming()].join("\n"),
  );

  constructor() {
    // In the capture phase, so that no element inside the window can take the key first, wherever the focus is.
    const root = inject(DOCUMENT);
    const listener = (event: KeyboardEvent) => this.key(event);
    root.addEventListener("keydown", listener, true);
    const destroyed = inject(DestroyRef);
    destroyed.onDestroy(() => root.removeEventListener("keydown", listener, true));

    afterRenderEffect(() => {
      this.layout();
      untracked(() => this.reveal());
    });
    // A narrower window makes the bar narrower, which can cut off the active tab.
    afterNextRender(() => {
      const observer = new ResizeObserver(() => this.reveal());
      observer.observe(this.list().nativeElement);
      destroyed.onDestroy(() => observer.disconnect());
    });
  }

  /** Scrolls the bar until the active tab is fully visible. The first tab of a group brings the project name with it when both fit. */
  private reveal(): void {
    // The field brings itself into view, and the bar does not move while the user types.
    if (this.store.renaming()) return;
    const list = this.list().nativeElement;
    const tab = list.querySelector("app-tab.active");
    if (!tab) return;
    const view = list.getBoundingClientRect();
    const box = tab.getBoundingClientRect();
    let left = box.left;
    if (!tab.previousElementSibling) {
      const group = tab.closest(".group")?.getBoundingClientRect();
      if (group && box.right - group.left <= view.width) left = group.left;
    }
    if (left < view.left) list.scrollLeft -= Math.ceil(view.left - left);
    else if (box.right > view.right) list.scrollLeft += Math.ceil(box.right - view.right);
  }

  /** The wheel scrolls the bar sideways, which has no scrollbar. A sideways gesture scrolls it by itself. */
  protected wheel(event: WheelEvent): void {
    const list = this.list().nativeElement;
    if (list.scrollWidth <= list.clientWidth || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    event.preventDefault();
    list.scrollLeft += event.deltaY;
  }

  /** Main is the first tab of its group and nothing sorts before it. */
  protected readonly keepMainFirst = (index: number, _drag: CdkDrag, list: CdkDropList<BarItem>) => index > 0 || !list.data.tabs[0].isMain;

  /** The tab whose label is being typed: the tab's own, or a project's name on its single tab. */
  protected readonly typedTab = computed(() => {
    const renaming = this.store.renaming();
    if (!renaming) return null;
    const tab = this.store.tabs().find((candidate) => candidate.id === renaming.id);
    return tab && !(renaming.scope === "project" && tab.group) ? tab.id : null;
  });

  /** The group whose project name is being typed. */
  protected readonly typedGroup = computed(() => {
    const renaming = this.store.renaming();
    if (renaming?.scope !== "project") return null;
    return this.store.tabs().find((tab) => tab.id === renaming.id)?.group ?? null;
  });

  /** Plain tabs with their ordinary name, a folder name that another such tab shares, also show their parent folder. A group tells its tabs apart by itself. */
  protected readonly duplicates = computed(() => {
    const counts = new Map<string, number>();
    for (const tab of this.store.tabs().filter((candidate) => !candidate.group && !candidate.renamed)) {
      const key = tab.name.toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return new Set([...counts].filter(([, count]) => count > 1).map(([name]) => name));
  });

  protected isDuplicate(name: string): boolean {
    return this.duplicates().has(name.toLowerCase());
  }

  protected open(): void {
    void this.store.openWithDialog();
  }

  protected activate(id: string): void {
    void this.store.activate(id);
  }

  protected close(id: string): void {
    this.store.askClose(id);
  }

  /** A group or a plain tab was dropped at another place of the bar. */
  protected dropped(event: CdkDragDrop<unknown>): void {
    const ids = movedItem(this.store.tabs(), event.previousIndex, event.currentIndex);
    if (ids) void this.store.reorder(ids);
  }

  /** A tab was dropped at another place of its group. */
  protected droppedInGroup(key: string, event: CdkDragDrop<BarItem>): void {
    const ids = movedInGroup(this.store.tabs(), key, event.previousIndex, event.currentIndex);
    if (ids) void this.store.reorder(ids);
  }

  protected key(event: KeyboardEvent): void {
    // The field in which a name is typed keeps its keys.
    if (event.target instanceof Element && event.target.closest("app-name-field")) return;
    const modifier = isMac() ? event.metaKey : event.ctrlKey;
    const key = shortcutLetter(event);
    const overlay = this.store.overlay();
    if (modifier && !event.shiftKey && !event.altKey && key === "p") {
      event.preventDefault();
      if (!event.repeat) {
        if (!overlay) this.store.showCommands();
        else if (overlay.kind === "commands") this.store.dismissOverlay();
      }
      return;
    }
    if (overlay) {
      // The CDK normally dismisses a menu on Tab. Keep focus inside until the user chooses or dismisses it.
      if (overlay.kind === "menu" && event.key === "Tab") {
        event.preventDefault();
        event.stopPropagation();
      }
      if ((modifier && ["o", "w", "f"].includes(key)) || (event.ctrlKey && ["Tab", "PageUp", "PageDown"].includes(event.key))) event.preventDefault();
      return;
    }
    if (modifier && !event.shiftKey && !event.altKey && key === "o") {
      event.preventDefault();
      if (!event.repeat) this.open();
    } else if (modifier && !event.shiftKey && !event.altKey && key === "w") {
      event.preventDefault();
      const id = this.store.activeId();
      if (id && !event.repeat) this.close(id);
    } else if (event.ctrlKey && !event.altKey && !event.metaKey && event.key === "Tab") {
      event.preventDefault();
      void this.store.activateNeighbor(event.shiftKey ? -1 : 1);
    } else if (event.ctrlKey && event.shiftKey && !event.altKey && !event.metaKey && (event.key === "PageUp" || event.key === "PageDown")) {
      event.preventDefault();
      void this.store.moveActive(event.key === "PageUp" ? -1 : 1);
    }
  }
}
