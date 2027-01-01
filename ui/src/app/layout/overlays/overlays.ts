import { workingLine } from "../../core/agent-sessions";
import { CdkContextMenuTrigger, CdkMenu, CdkMenuGroup, CdkMenuItem, CdkMenuItemRadio } from "@angular/cdk/menu";
import { ApplicationRef, ChangeDetectionStrategy, Component, Directive, ElementRef, afterNextRender, afterRenderEffect, computed, effect, inject, untracked, viewChild } from "@angular/core";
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
import { DialogKeys, DialogPress } from "../keyboard/dialog-keys";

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
  host: { "(document:mouseup)": "returnFocus()", "(document:dragend)": "returnFocus()" },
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
  /** The control of the dialog that had the focus when the mouse was last pressed in it. */
  private held: HTMLElement | null = null;
  private ringVisible = false;
  private readonly press = inject(DialogPress);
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
          const back = gone ? document.querySelector<HTMLElement>('[data-testid="tab"].active [role="tab"]') : this.previous;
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
   * Notes the control that has the focus, and gives a pressed button the focus by hand: WebKit would give it to the dialog, and the
   * other button would lose its Enter hint and move the pressed one before the release. A press that its target has taken is left.
   * Any other press can give the focus to the dialog: until the release, the control keeps its hint and, if it showed one, its ring.
   */
  protected holdFocus(event: MouseEvent): void {
    const dialog = this.dialog().nativeElement;
    const active = document.activeElement as HTMLElement;
    const control = active !== dialog && dialog.contains(active) ? active : null;
    if (control) this.held = control;
    if (event.defaultPrevented) return;
    const button = event.button === 0 ? (event.target as Element).closest<HTMLButtonElement>("button:enabled") : null;
    if (!button) {
      if (!control) return;
      this.press.held.set(control);
      this.noteRing(control);
      return;
    }
    event.preventDefault();
    // No ring, as after any press: a focus by hand would show one.
    button.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
  }

  /** Notes the ring of the control as it looks before the focus leaves it; `styles.scss` draws it while the dialog has the focus. */
  private noteRing(control: HTMLElement): void {
    const ring = getComputedStyle(control);
    control.style.setProperty("--held-ring", `${ring.outlineWidth} ${ring.outlineStyle} ${ring.outlineColor}`);
    control.style.setProperty("--held-ring-offset", ring.outlineOffset);
    control.setAttribute("data-held", "");
    this.ringVisible = control.matches(":focus-visible");
  }

  /**
   * A press on text or on an empty part gives the focus to the dialog itself, where Enter does nothing. The control that had it takes
   * it back when the press ends, so that the text can still be selected. A text field waits while text is selected, which its focus
   * would drop. The browser ends a selection that was pressed on only after the click, so this looks once the press is handled.
   */
  protected returnFocus(): void {
    setTimeout(() => {
      // The control has the focus again below, before anything is painted, or it does not get it and loses its hint.
      const ringed = this.press.held();
      ringed?.removeAttribute("data-held");
      ringed?.style.removeProperty("--held-ring");
      ringed?.style.removeProperty("--held-ring-offset");
      this.press.held.set(null);
      const dialog = this.dialog().nativeElement;
      if (document.activeElement !== dialog) return;
      const held = this.held;
      const back = held && dialog.contains(held) && !held.matches(":disabled") ? held : dialog.querySelector<HTMLElement>("[autofocus]");
      const selection = document.getSelection()!;
      const { anchorNode, anchorOffset, focusNode, focusOffset, isCollapsed } = selection;
      if (isTextField(back) && !isCollapsed) return;
      // With no press to go by, as after a selection, the browser rings a field as it always does, and a button gets no new ring.
      const focusVisible = ringed ? this.ringVisible : isTextField(back) ? undefined : false;
      back?.focus({ preventScroll: true, focusVisible } as FocusOptions);
      // WebKit drops the selection of the text when a button takes the focus.
      if (!isCollapsed) selection.setBaseAndExtent(anchorNode!, anchorOffset, focusNode!, focusOffset);
    });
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
