import { CdkContextMenuTrigger, CdkMenu, CdkMenuGroup, CdkMenuItem, CdkMenuItemRadio } from "@angular/cdk/menu";
import { ChangeDetectionStrategy, Component, Directive, ElementRef, afterNextRender, afterRenderEffect, computed, effect, inject, untracked, viewChild } from "@angular/core";
import { tabName } from "../../core/tab-name";
import { AppStore } from "../../state/app.store";
import { Actions, Action } from "./actions";
import { CommandPanel } from "../command-panel/command-panel";
import { DraftSettings } from "../draft-settings/draft-settings";
import { Mascot } from "../mascot/mascot";
import type { Prompt as PromptSpec, PromptResult } from "../../state/with-overlay";
import { Prompt } from "./prompt";
import { UpdatePanel } from "../update-panel/update-panel";
import { RefActions } from "./ref-actions";
import { ExplainWindow } from "./explain-window";
import { HistoryPicture } from "./history-picture";

/**
 * Focus through the menu so the first arrow moves from the first item, too. Where an entry is marked as not available here, the
 * focus starts on the first one that can run.
 */
@Directive({ selector: "[appFocusMenu]" })
class FocusMenu {
  constructor() {
    const menu = inject(CdkMenu);
    const element = inject<ElementRef<HTMLElement>>(ElementRef);
    afterNextRender(() => {
      menu.focusFirstItem("keyboard");
      if (!element.nativeElement.querySelector(".unavailable")) return;
      // The first entry with a picture that can run; without one, the first that can be chosen, which opens the worktree.
      const pictured = Array.from(element.nativeElement.querySelectorAll("button")).findIndex((button) => button.matches(".pictured:not(.unavailable)"));
      const runnable = pictured < 0 ? menu.items.find((item) => !item.disabled) : menu.items.get(pictured);
      if (runnable) menu.setActiveMenuItem(runnable);
    });
  }
}

@Component({
  selector: "app-overlays",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ExplainWindow, HistoryPicture, CommandPanel, DraftSettings, UpdatePanel, Mascot, Prompt, CdkContextMenuTrigger, CdkMenu, CdkMenuGroup, CdkMenuItem, CdkMenuItemRadio, FocusMenu],
  templateUrl: "./overlays.html",
  styleUrl: "./overlays.scss",
})
export class Overlays {
  protected readonly store = inject(AppStore);
  protected readonly actions = inject(Actions);
  protected readonly tabName = tabName;
  private readonly refActions = inject(RefActions);
  private readonly trigger = viewChild.required(CdkContextMenuTrigger);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>("dialog");
  private previous: HTMLElement | null = null;
  protected readonly tab = computed(() => {
    const overlay = this.store.overlay();
    return overlay?.kind === "question" ? this.store.tabs().find((tab) => tab.id === overlay.id) : null;
  });
  protected readonly confirmation = computed(() => {
    const overlay = this.store.overlay();
    return overlay?.kind === "confirm" ? overlay.confirmation : null;
  });
  protected readonly entries = computed(() => {
    const overlay = this.store.overlay();
    return overlay?.kind === "menu" ? this.actions.menu(overlay.target) : [];
  });

  protected readonly now = computed(() => {
    const overlay = this.store.overlay();
    return overlay?.kind === "menu" ? this.actions.now(overlay.target) : null;
  });

  constructor() {
    effect(() => {
      if (this.tab() === undefined) this.store.dismissOverlay();
    });

    // The explanation is about one tab's branches: it goes when another tab shows.
    effect(() => {
      const overlay = this.store.overlay();
      if (overlay?.kind === "explain" && overlay.explanation.id !== this.store.activeId()) this.store.dismissOverlay();
    });

    // The check before a force push ended: the question follows, once, in the tab that asked. It waits while another overlay is open.
    effect(() => {
      const id = this.store.activeId();
      if (!id || !this.store.preparedForcePush()[id] || this.store.overlay()) return;
      untracked(() => {
        const prepared = this.store.takePreparedForcePush(id);
        if (prepared) this.refActions.askForcePush(prepared);
      });
    });

    // The menu of a branch asks the backend what it may do against the checked-out branch; its integration entries appear when the answer does.
    effect(() => {
      const overlay = this.store.overlay();
      const id = this.store.activeId();
      const head = id ? this.store.references()[id]?.head.branch : null;
      untracked(() => {
        const row = overlay?.kind === "menu" && overlay.target.kind === "reference" ? overlay.target.row : null;
        const branch = row && (row.kind === "local" || row.kind === "remote-branch") && !row.worktree ? row.title : null;
        const loaded = this.store.branchMenu();
        if (id && head && branch && branch !== head) {
          if (loaded?.id !== id || loaded.name !== branch || loaded.head !== head) void this.store.loadBranchMenu(id, branch, head);
        } else if (loaded) {
          this.store.clearBranchMenu();
        }
      });
    });

    // Whether a group has worktrees without a tab is read while its menu, or the command panel with its entries, is open.
    const group = computed(() => {
      const overlay = this.store.overlay();
      if (overlay?.kind === "menu") return overlay.target.kind === "group" ? overlay.target.key : null;
      return overlay?.kind === "commands" ? (this.store.activeTab()?.group ?? null) : null;
    });
    effect(() => {
      const key = group();
      untracked(() => (key ? void this.store.loadUnopened(key) : this.store.clearUnopened()));
    });

    afterRenderEffect(() => {
      const overlay = this.store.overlay();
      const dialog = this.dialog().nativeElement;
      const trigger = this.trigger();
      untracked(() => {
        if (!overlay) {
          dialog.close();
          trigger.close();
          this.previous?.focus({ preventScroll: true });
          this.previous = null;
          this.store.startRename();
          return;
        }
        this.previous ??= document.activeElement as HTMLElement;
        if (overlay.kind === "menu") {
          trigger.open({ x: overlay.x, y: overlay.y });
        } else {
          if (!dialog.open) dialog.showModal();
          dialog.querySelector<HTMLElement>("[autofocus]")?.focus();
        }
      });
    });
  }

  /** Native modal dialogs can still tab out into the browser's own controls. */
  protected cycleFocus(event: KeyboardEvent): void {
    // A key held down since before the question opened (Ctrl+Shift+Enter) must not answer it: only a fresh press does.
    if (event.key === "Enter" && event.repeat) {
      event.preventDefault();
      return;
    }
    if (event.key !== "Tab" || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    const controls = Array.from(this.dialog().nativeElement.querySelectorAll<HTMLElement>("button:enabled, input:enabled, textarea:enabled, select:enabled"));
    const step = event.shiftKey ? -1 : 1;
    // From a focus that is no control (the title of a window) Shift+Tab goes to the last one.
    const found = controls.indexOf(document.activeElement as HTMLElement);
    const index = found < 0 && event.shiftKey ? 0 : found;
    controls[(index + step + controls.length) % controls.length]?.focus();
  }

  protected cancel(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    this.store.dismissOverlay();
  }

  protected confirm(): void {
    const tab = this.tab();
    this.store.dismissOverlay();
    if (tab) void this.store.closeConfirmed(tab.id);
  }

  protected confirmAction(): void {
    const confirmation = this.confirmation();
    this.store.dismissOverlay();
    confirmation?.run();
  }

  protected confirmAlternate(): void {
    const confirmation = this.confirmation();
    this.store.dismissOverlay();
    confirmation?.alternate?.run();
  }

  protected confirmPrompt(prompt: PromptSpec, result: PromptResult): void {
    this.store.dismissOverlay();
    prompt.run(result);
  }

  protected outside(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.cancel();
  }

  protected menuClosed(): void {
    if (this.store.overlay()?.kind === "menu") this.store.dismissOverlay();
  }

  protected execute(action: Action): void {
    this.trigger().close();
    this.menuClosed();
    action.run();
  }

  protected menuKey(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      this.trigger().close();
    }
  }
}
