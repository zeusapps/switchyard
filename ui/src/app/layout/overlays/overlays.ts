import { workingLine } from "../../core/agent-sessions";
import { CdkContextMenuTrigger, CdkMenu, CdkMenuGroup, CdkMenuItem, CdkMenuItemRadio } from "@angular/cdk/menu";
import { ApplicationRef, ChangeDetectionStrategy, Component, Directive, ElementRef, afterEveryRender, afterNextRender, afterRenderEffect, computed, effect, inject, untracked, viewChild } from "@angular/core";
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
import { CleanupWindow } from "./cleanup-window";
import { RemovalWindow } from "./removal-window";
import { CreateWindow } from "./create-window";
import { Shortcuts } from "./shortcuts";
import { Panels } from "../keyboard/panels";
import { Keycaps, KeyWords } from "../keyboard/keycaps";
import { DialogKeys } from "../keyboard/dialog-keys";

/**
 * Focus through the menu so the first arrow moves from the focused entry. The menu starts on its first entry; a drop menu on the
 * first action that can run and changes something, or else on the first entry that can be chosen. The entry is picked first and
 * focused once, so that no other one is read out on the way.
 */
@Directive({ selector: "[appFocusMenu]", host: { "(keydown)": "color($event)" } })
class FocusMenu {
  private readonly menu = inject(CdkMenu);

  /** In a row of colors Left and Right move between the colors. */
  protected color(event: KeyboardEvent): void {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    const row = (event.target as Element).closest(".swatches");
    if (!step || !row || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const colors = Array.from(row.querySelectorAll(".swatch"));
    const next = colors[(colors.indexOf(event.target as Element) + step + colors.length) % colors.length];
    const item = this.menu.items.find((candidate) => candidate._elementRef.nativeElement === next);
    event.preventDefault();
    if (item) this.menu.setActiveMenuItem(item);
  }

  constructor() {
    const menu = this.menu;
    const element = inject<ElementRef<HTMLElement>>(ElementRef);
    afterNextRender(() => {
      const wanted = element.nativeElement.querySelector(".pictured:not(.unavailable):not(.idle)");
      const start = element.nativeElement.querySelector(".pictured")
        ? (menu.items.find((item) => item._elementRef.nativeElement === wanted) ?? menu.items.find((item) => !item.disabled))
        : menu.items.first;
      if (start) menu.setActiveMenuItem(start);
    });
  }
}

/** Where the user was in a text field, and the text that the field held then. */
interface Caret {
  readonly value: string;
  readonly start: number;
  readonly end: number;
  readonly direction: "forward" | "backward" | "none";
}

function isTextField(element: Element | null): element is HTMLInputElement | HTMLTextAreaElement {
  return element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement;
}

function caretOf(element: Element | null): Caret | null {
  if (!isTextField(element) || element.selectionStart === null) return null;
  return { value: element.value, start: element.selectionStart, end: element.selectionEnd!, direction: element.selectionDirection ?? "none" };
}

/**
 * The browser gives the focus of a closing modal dialog back while the rest of the window is still inert: a text field then has the
 * focus, takes no typing and may have lost its caret. Setting the selection again gives it the caret where the user left it, or at
 * the end of a text that changed meanwhile.
 */
function restoreCaret(element: HTMLElement | null, left: Caret | null): void {
  if (!isTextField(element) || element !== document.activeElement || element.selectionStart === null) return;
  if (left?.value === element.value) element.setSelectionRange(left.start, left.end, left.direction);
  else element.setSelectionRange(element.value.length, element.value.length);
}

@Component({
  selector: "app-overlays",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CleanupWindow, CreateWindow, RemovalWindow, ExplainWindow, HistoryPicture, CommandPanel, DraftSettings, UpdatePanel, Shortcuts, Mascot, Prompt, CdkContextMenuTrigger, CdkMenu, CdkMenuGroup, CdkMenuItem, CdkMenuItemRadio, FocusMenu, Keycaps, KeyWords, DialogKeys],
  templateUrl: "./overlays.html",
  styleUrl: "./overlays.scss",
  // The release of a press that began in the dialog can be anywhere, and a drag of selected text ends with no mouseup.
  host: { "(document:mouseup)": "returnFocus($event)", "(document:dragend)": "returnFocus($event)" },
})
export class Overlays {
  protected readonly store = inject(AppStore);
  protected readonly actions = inject(Actions);
  private readonly panels = inject(Panels);
  protected readonly tabName = tabName;
  private readonly refActions = inject(RefActions);
  private readonly trigger = viewChild.required(CdkContextMenuTrigger);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>("dialog");
  private previous: HTMLElement | null = null;
  private caret: Caret | null = null;
  /** Whether the press and the release of the mouse were both beside the dialog: only then does the click close it. */
  private beside = false;
  /** A part that only scrolls, while the mouse is down on it without its place in the tab order. */
  private untabbed: { element: Element; index: string } | null = null;
  private focusTab = false;
  private readonly app = inject(ApplicationRef);
  private readonly removal = viewChild(RemovalWindow);
  private readonly cleanup = viewChild(CleanupWindow);
  private readonly creation = viewChild(CreateWindow);
  protected readonly tab = computed(() => {
    const overlay = this.store.overlay();
    return overlay?.kind === "question" ? this.store.tabs().find((tab) => tab.id === overlay.id) : null;
  });
  protected readonly confirmation = computed(() => {
    const overlay = this.store.overlay();
    return overlay?.kind === "confirm" ? overlay.confirmation : null;
  });

  /** Says that an agent works where the confirmed action acts, or null. It changes no choice. */
  protected readonly agentLine = computed(() => {
    const path = this.confirmation()?.agentsIn;
    return path ? workingLine(this.store.agentsAt(path)) : null;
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
    // The control that had the focus can go or be disabled: Enter must not pass to another action, so the dialog takes the focus,
    // with no hint. A view with a button of its own for Enter gives that one the focus itself.
    afterEveryRender(() => {
      const dialog = this.dialog().nativeElement;
      const active = document.activeElement;
      if (!dialog.open || (active && active !== document.body && !(dialog.contains(active) && active.matches(":disabled")))) return;
      dialog.querySelector("[data-held]")?.removeAttribute("data-held");
      dialog.focus({ preventScroll: true });
    });

    effect(() => {
      if (this.tab() === undefined) this.store.dismissOverlay();
    });

    // The explanation and the drop menu are about one tab's branches: they go when another tab shows.
    effect(() => {
      const overlay = this.store.overlay();
      const tab = overlay?.kind === "explain" ? overlay.explanation.id : overlay?.kind === "menu" && overlay.target.kind === "drop" ? overlay.target.tab : null;
      if (tab !== null && tab !== this.store.activeId()) this.store.dismissOverlay();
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
      untracked(() => {
        if (!key) {
          this.store.clearUnopened();
          return;
        }
        void this.store.loadUnopened(key);
        // Clean up worktrees is offered from what a sidebar of the group says, which a group that was never in view has not read.
        const members = this.store.tabs().filter((tab) => tab.group === key);
        const ready = members.find((tab) => tab.state === "ready");
        if (ready && !members.some((tab) => this.store.references()[tab.id])) void this.store.loadReferences(ready.id);
      });
    });

    afterRenderEffect(() => {
      const overlay = this.store.overlay();
      const dialog = this.dialog().nativeElement;
      const trigger = this.trigger();
      untracked(() => {
        if (!overlay) {
          dialog.close();
          trigger.close();
          // What had the focus can be gone, such as the tab of a removed worktree: then the active tab takes it.
          const gone = this.focusTab || (!!this.previous && !this.previous.isConnected);
          const back = gone ? document.querySelector<HTMLElement>('app-tab-bar [role="tab"][aria-selected="true"]') : this.previous;
          // A panel that was collapsed meanwhile takes no focus: it goes to the main view.
          if (back?.closest("[inert]")) this.panels.focus("main");
          else back?.focus({ preventScroll: true });
          restoreCaret(back, back === this.previous ? this.caret : null);
          this.previous = null;
          this.caret = null;
          this.focusTab = false;
          this.store.startRename();
          return;
        }
        // Read before the dialog opens: behind it the browser may drop the caret of the field.
        if (!this.previous) {
          this.previous = document.activeElement as HTMLElement;
          this.caret = caretOf(this.previous);
        }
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
    // The mouse can leave the focus on the dialog, during a press or while text is selected. Enter and Tab act from the control that
    // had it; for Enter its own handler decides first, as when the key is pressed on it, and some refuse it.
    if ((event.key === "Enter" || event.key === "Tab") && event.target === this.dialog().nativeElement) {
      const back = this.giveBack();
      if (event.key === "Enter") {
        if (back && !back.dispatchEvent(new KeyboardEvent("keydown", event))) event.preventDefault();
        return;
      }
    }
    if (event.key !== "Tab" || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    const controls = Array.from(this.dialog().nativeElement.querySelectorAll<HTMLElement>('button:enabled, input:enabled, textarea:enabled, select:enabled, [tabindex="0"]'));
    const step = event.shiftKey ? -1 : 1;
    // From a focus that is no control (the title of a window) Shift+Tab goes to the last one.
    const found = controls.indexOf(document.activeElement as HTMLElement);
    const index = found < 0 && event.shiftKey ? 0 : found;
    controls[(index + step + controls.length) % controls.length]?.focus();
  }

  protected cancel(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    // A removal or a creation that runs is not hidden: its end has to be said.
    if (this.removal()?.busy() || this.cleanup()?.busy() || this.creation()?.busy()) return;
    this.store.dismissOverlay();
    // By Escape, and by the button of a question: the surface goes and the focus is back before the next key, which would else meet
    // the closing surface and be lost.
    if (event) this.app.tick();
  }

  /** `tabGone` says that the view that had the focus belonged to a tab that was removed, and is being replaced. */
  protected closeRemoval(tabGone: boolean): void {
    this.focusTab = tabGone;
    this.cancel();
    if (this.store.overlay()) this.focusTab = false;
  }

  protected confirm(): void {
    const tab = this.tab();
    this.store.dismissOverlay();
    if (tab) void this.store.closeConfirmed(tab.id);
    this.app.tick();
  }

  protected confirmAction(): void {
    const confirmation = this.confirmation();
    this.store.dismissOverlay();
    confirmation?.run();
    this.app.tick();
  }

  protected confirmAlternate(): void {
    const confirmation = this.confirmation();
    this.store.dismissOverlay();
    confirmation?.alternate?.run();
    this.app.tick();
  }

  protected confirmPrompt(prompt: PromptSpec, result: PromptResult): void {
    this.store.dismissOverlay();
    prompt.run(result);
  }

  /**
   * The mouse does not move Enter. A press on a button or a link moves no focus, and the click still arrives. A press elsewhere can
   * give the focus to the dialog, which the text needs for its selection: until the control that had the focus takes it back, that
   * control keeps its hint and its ring (`data-held`). For the time of such a press a part that only scrolls takes no focus, and
   * neither does a field that a drag passes over (`data-pressing`).
   */
  protected holdFocus(event: MouseEvent): void {
    this.endPress();
    const dialog = this.dialog().nativeElement;
    const target = event.target as Element;
    this.beside = target === dialog;
    if (event.defaultPrevented) return;
    // A disabled control gets no event: the press arrives at what is under it, so its place says that it was meant.
    const onDisabled = Array.from(dialog.querySelectorAll(":disabled")).some((control) => {
      const box = control.getBoundingClientRect();
      return event.clientX >= box.left && event.clientX < box.right && event.clientY >= box.top && event.clientY < box.bottom;
    });
    if (onDisabled || target.closest("button, a[href]")) {
      event.preventDefault();
      return;
    }
    const active = document.activeElement as HTMLElement;
    const control = active !== dialog && dialog.contains(active) ? active : null;
    if (control) this.hold(control);
    const part = target.closest("[tabindex]");
    if (part && part !== control && part !== dialog) {
      this.untabbed = { element: part, index: part.getAttribute("tabindex")! };
      part.removeAttribute("tabindex");
    }
    if (!target.closest("input, select, textarea")) dialog.setAttribute("data-pressing", "");
  }

  /** Marks the control that Enter stays with and notes its ring as it looks now; `styles.scss` draws it while the dialog has the focus. */
  private hold(control: HTMLElement): void {
    this.dialog().nativeElement.querySelector("[data-held]")?.removeAttribute("data-held");
    const ring = getComputedStyle(control);
    control.style.setProperty("--held-ring", `${ring.outlineWidth} ${ring.outlineStyle} ${ring.outlineColor}`);
    control.style.setProperty("--held-ring-offset", ring.outlineOffset);
    control.setAttribute("data-held", control.matches(":focus-visible") ? "visible" : "");
  }

  private endPress(): void {
    this.untabbed?.element.setAttribute("tabindex", this.untabbed.index);
    this.untabbed = null;
    this.dialog().nativeElement.removeAttribute("data-pressing");
  }

  /**
   * At the end of a press the control takes the focus back. A text field waits while text is selected, which its focus would drop.
   * The browser ends a selection that was pressed on only after the click, so this looks once the press is handled.
   */
  protected returnFocus(event: Event): void {
    this.beside &&= event.target === this.dialog().nativeElement;
    this.endPress();
    setTimeout(() => {
      if (document.activeElement !== this.dialog().nativeElement) return;
      const selection = document.getSelection()!;
      const { anchorNode, anchorOffset, focusNode, focusOffset, isCollapsed } = selection;
      if (!isCollapsed && isTextField(this.dialog().nativeElement.querySelector("[data-held]"))) return;
      this.giveBack();
      // WebKit drops the selection of the text when a button takes the focus.
      if (!isCollapsed) selection.setBaseAndExtent(anchorNode!, anchorOffset, focusNode!, focusOffset);
    });
  }

  /** Gives the focus back to the control that had it before the mouse, if it can still take it, and answers with it. */
  private giveBack(): HTMLElement | null {
    const held = this.dialog().nativeElement.querySelector<HTMLElement>("[data-held]");
    if (!held || held.matches(":disabled")) return null;
    held.focus({ preventScroll: true, focusVisible: held.dataset["held"] === "visible" } as FocusOptions);
    return held;
  }

  protected outside(event: MouseEvent): void {
    if (this.beside && event.target === this.dialog().nativeElement) this.cancel();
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
