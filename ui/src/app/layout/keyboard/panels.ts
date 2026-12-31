import { DOCUMENT } from "@angular/common";
import { Injectable, inject, signal } from "@angular/core";
import { AppStore } from "../../state/app.store";
import type { ChosenFile, FileGroupId } from "../../state/with-changes";
import type { FileWriteAction } from "../../core/repository-types";

/** The panels of the window, in the order in which the keys walk them (design decision 16). */
export const PANEL_ORDER = ["notice", "tabs", "sidebar", "toolbar", "main", "files", "message"] as const;
export type PanelId = (typeof PANEL_ORDER)[number];

/** The notices that stay until the user answers them. The focus reaches them by the panel keys and never by itself. */
const NOTICES = ["repo-notice", "key-file-notice", "open-message", "broken-refs", "write-message", "commit-error", "draft-error", "lines-error"]
  .map((id) => `[data-testid="${id}"]`)
  .join(",");

/** What holds each panel. The first that holds an element is its panel: a notice lies inside another panel. */
const ROOTS: readonly [PanelId, string][] = [
  ["notice", NOTICES],
  ["message", '[data-testid="commit-box"]'],
  ["tabs", "app-tab-bar"],
  ["sidebar", "app-sidebar"],
  ["toolbar", "app-repo-toolbar"],
  ["files", "app-details-panel"],
  ["main", "app-main-view"],
];

/** Where each panel puts the focus when it has no remembered entry: the first selector that finds something shown. */
const ENTRIES: Record<PanelId, readonly string[]> = {
  notice: ["button:not(:disabled)"],
  tabs: ['[role="tab"][aria-selected="true"]', "button"],
  sidebar: ['[data-testid="sidebar-tree"]', '[data-testid="sidebar-filter"]'],
  toolbar: ["button"],
  main: [".diff-viewport", '[data-testid="markdown-document"]', '[data-testid="diff-view"] .special', '[data-testid="diff-view"]', '[data-testid="graph"]', "button:not(:disabled)"],
  files: ['[data-testid="file-list"]', '[data-testid="openspec-list"]'],
  message: ['[data-testid="commit-summary"]'],
};

/**
 * The parts of a panel's content that a panel key may give back the focus to. A button or a switch of these panels, such as "Amend"
 * or a view switch, is not one: the arrows do nothing there (design decision 16).
 */
const CONTENT: Partial<Record<PanelId, string>> = {
  message: '[data-testid="commit-summary"],[data-testid="commit-description"]',
};

/** Focuses with the ring shown: a chord of the panel keys does not show it by itself after a click. */
export const focusShown = (element: HTMLElement): void => element.focus({ focusVisible: true } as FocusOptions);

/** A collapsed side panel is `inert`: it is not shown, but its content is there. */
const shown = (element: Element, collapsedToo = false) => !element.closest(collapsedToo ? ".hidden,[hidden]" : ".hidden,[hidden],[inert]");

/** What the row of the list's cursor offers the commands that write: files that can be written, or why there is nothing. */
export type CursorTarget =
  | { kind: "files"; group: FileGroupId; files: ChosenFile[] }
  | { kind: "folder" }
  | { kind: "conflicted" }
  | { kind: "other" };

/** What the changed files list gives the commands that act on its cursor. */
export interface ListControls {
  /** The file that the list's cursor is on and that can be opened, or null. */
  cursorFile: () => ChosenFile | null;
  /** Puts the cursor on the chosen file, or else on the file it is on, or else on the first file. */
  toFile: () => void;
  /**
   * For a list whose files are not changed files, as the OpenSpec list: what shows the file under its cursor, or null when the cursor
   * is on no file. Such a list has no `cursorFile`.
   */
  own?: () => (() => void) | null;
  /** What a write would act on, also while the list does not have the focus; null when the cursor is on nothing. */
  cursorTarget: () => CursorTarget | null;
  /**
   * Keeps the cursor where it is, for a command that acts on it. With `chosenOnly`, for a switch of the list's mode, only a cursor
   * that the user put there or the chosen file is kept.
   */
  hold: (chosenOnly?: boolean) => void;
  /** A write is about to take these entries out of their group: when the cursor's file is one, the cursor moves on once it has left. */
  leaving: (action: FileWriteAction, files: readonly ChosenFile[]) => void;
  /** Git wrote what was about to leave. */
  wrote: (files: readonly ChosenFile[]) => void;
  /** The write was refused: the files stay, and so does the cursor. */
  stayed: (files: readonly ChosenFile[]) => void;
  /**
   * Whether no key may write this file now: the list still waits to show the result of a write of it, or its cursor is set and no
   * row shows it.
   */
  waits: (file: ChosenFile) => boolean;
}

/** Which panel has the focus, which entry each one had last, and the way from one to another. */
@Injectable({ providedIn: "root" })
export class Panels {
  private readonly document = inject(DOCUMENT);
  private readonly store = inject(AppStore);
  /** The panel that had the focus last. It stays while a dialog, a menu or the command panel has the focus. */
  readonly current = signal<PanelId | null>(null);
  readonly list = signal<ListControls | null>(null);
  /** The last entry of each panel, for each repository tab. */
  private readonly memory = new Map<string, HTMLElement>();

  registerList(controls: ListControls): () => void {
    this.list.set(controls);
    return () => this.list.update((current) => (current === controls ? null : current));
  }

  listen(): () => void {
    // The button of a notice that has the focus. A notice goes or changes with its answer, and the focus must not be lost with it.
    let held: { element: HTMLElement; ring: boolean } | null = null;
    const observer = new MutationObserver(() => {
      if (!held || held.element.isConnected) return;
      const { ring } = held;
      release();
      const active = this.document.activeElement;
      if (active && active !== this.document.body) return;
      const next = this.entry("notice") ?? this.entry("main");
      next?.focus({ focusVisible: ring } as FocusOptions);
    });
    const release = () => {
      held = null;
      observer.disconnect();
    };
    const focused = (event: FocusEvent) => {
      const element = event.target instanceof HTMLElement ? event.target : null;
      release();
      const panel = this.panelOf(element);
      if (!element || !panel) return;
      this.current.set(panel);
      this.memory.set(this.key(panel), element);
      if (panel !== "notice") return;
      held = { element, ring: element.matches(":focus-visible") };
      observer.observe(this.document.body, { childList: true, subtree: true });
    };
    // A click elsewhere is the user leaving the notice, also where nothing takes the focus.
    const pressed = (event: Event) => {
      if (held && !(event.target instanceof Node && held.element.contains(event.target))) release();
    };
    this.document.addEventListener("focusin", focused);
    this.document.addEventListener("mousedown", pressed, true);
    return () => {
      release();
      this.document.removeEventListener("focusin", focused);
      this.document.removeEventListener("mousedown", pressed, true);
    };
  }

  panelOf(element: Element | null | undefined): PanelId | null {
    return (element && ROOTS.find(([, selector]) => element.closest(selector))?.[0]) || null;
  }

  /** Where a panel puts the focus now, or null when it is not shown. With `collapsedToo`, a collapsed panel counts as if it were open. */
  entry(panel: PanelId, collapsedToo = false): HTMLElement | null {
    // The changed files list and the sidebar's tree keep their own cursor, and a notice starts at the first action that it offers.
    // So the sidebar never gives back another thing that had the focus in it, such as the raccoon or the filter. The main view shows
    // one content at a time, so it too starts at its entry, never at the frame of a diff that a click on its header focused.
    const last = panel === "files" || panel === "notice" || panel === "sidebar" || panel === "main" ? undefined : this.memory.get(this.key(panel));
    const content = CONTENT[panel];
    if (last?.isConnected && shown(last, collapsedToo) && this.panelOf(last) === panel && (!content || last.matches(content))) return last;
    const selector = ROOTS.find(([id]) => id === panel)![1];
    const roots = Array.from(this.document.querySelectorAll<HTMLElement>(selector)).filter((root) => shown(root, collapsedToo));
    for (const wanted of ENTRIES[panel]) {
      for (const root of roots) {
        const found = (root.matches(wanted) ? [root] : Array.from(root.querySelectorAll<HTMLElement>(wanted))).find((element) => shown(element, collapsedToo) && this.panelOf(element) === panel);
        if (found) return found;
      }
    }
    return null;
  }

  /** Puts the focus into a panel. Says whether it is shown. */
  focus(panel: PanelId): boolean {
    const entry = this.entry(panel);
    if (entry) focusShown(entry);
    return !!entry;
  }

  /** The next or the previous panel that is shown, around the ends. */
  walk(step: 1 | -1): void {
    const active = this.document.activeElement;
    const from = this.panelOf(active) ?? (active && active !== this.document.body ? this.current() : null);
    let at = from ? PANEL_ORDER.indexOf(from) : step > 0 ? -1 : PANEL_ORDER.length;
    for (let tries = 0; tries < PANEL_ORDER.length; tries++) {
      at = (at + step + PANEL_ORDER.length) % PANEL_ORDER.length;
      if (this.focus(PANEL_ORDER[at])) return;
    }
  }

  private key(panel: PanelId): string {
    return `${panel === "tabs" ? "" : this.store.activeId?.() ?? ""}|${panel}`;
  }
}
