import { CdkDragDrop, DragDropModule, moveItemInArray } from "@angular/cdk/drag-drop";
import { DOCUMENT } from "@angular/common";
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject } from "@angular/core";
import { isMac, openShortcutText, shortcutLetter } from "../../shared/platform";
import { ThemePicker } from "../../shared/theme-picker/theme-picker";
import { MenuItem } from "../../shared/menu-target";
import { AppStore } from "../../state/app.store";

/** The top bar: the app name, the repository tabs, the open button and the theme choice. Also takes the tab shortcuts. */
@Component({
  selector: "app-tab-bar",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MenuItem, ThemePicker, DragDropModule],
  templateUrl: "./tab-bar.html",
  styleUrl: "./tab-bar.scss",
})
export class TabBar {
  protected readonly store = inject(AppStore);
  protected readonly commandsShortcut = isMac() ? "Cmd+P" : "Ctrl+P";
  protected readonly shortcut = openShortcutText();

  constructor() {
    // In the capture phase, so that no element inside the window can take the key first, wherever the focus is.
    const root = inject(DOCUMENT);
    const listener = (event: KeyboardEvent) => this.key(event);
    root.addEventListener("keydown", listener, true);
    inject(DestroyRef).onDestroy(() => root.removeEventListener("keydown", listener, true));
  }

  /** Tabs whose folder name another tab shares also show their parent folder. */
  protected readonly duplicates = computed(() => {
    const counts = new Map<string, number>();
    for (const tab of this.store.tabs()) {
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

  protected dropped(event: CdkDragDrop<unknown>): void {
    if (event.previousIndex === event.currentIndex) return;
    const ids = this.store.tabs().map((tab) => tab.id);
    moveItemInArray(ids, event.previousIndex, event.currentIndex);
    void this.store.reorder(ids);
  }

  /** The middle button closes a tab. */
  protected auxClick(event: MouseEvent, id: string): void {
    if (event.button !== 1) return;
    event.preventDefault();
    this.close(id);
  }

  protected key(event: KeyboardEvent): void {
    const modifier = isMac() ? event.metaKey : event.ctrlKey;
    const key = shortcutLetter(event);
    const overlay = this.store.overlay();
    if (modifier && !event.shiftKey && !event.altKey && key === "p") {
      event.preventDefault();
      if (!event.repeat) {
        if (!overlay) this.store.showCommands();
        else if (overlay.kind === "commands") {
          this.store.clearColorThemePreview();
          this.store.dismissOverlay();
        }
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
