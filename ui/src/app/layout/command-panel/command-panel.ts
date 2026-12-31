import { ApplicationRef, ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterRenderEffect, computed, effect, inject, input, linkedSignal, signal, untracked, viewChild } from "@angular/core";
import { ThemeKind } from "../../core/themes/theme-mapping";
import { AppStore } from "../../state/app.store";
import type { CommandPage } from "../../state/with-overlay";
import { Action, Actions, matches } from "../overlays/actions";
import { Keycaps } from "../keyboard/keycaps";
import { DialogKeys } from "../keyboard/dialog-keys";

@Component({
  selector: "app-command-panel",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Keycaps, DialogKeys],
  templateUrl: "./command-panel.html",
  styleUrl: "./command-panel.scss",
})
export class CommandPanel {
  protected readonly store = inject(AppStore);
  private readonly registry = inject(Actions);
  private readonly app = inject(ApplicationRef);
  readonly initialPage = input.required<CommandPage | null>();
  protected readonly page = linkedSignal(() => this.initialPage());
  /** The kind of the color themes that are listed, or null on another page. */
  protected readonly themes = computed((): ThemeKind | null => {
    const page = this.page();
    return page === "keys" ? null : page;
  });
  protected readonly words = computed(() => {
    const page = this.page();
    if (page === "keys") return { title: "Key layout", filter: "Filter key layouts", placeholder: "Filter key layouts", choose: "Choose" };
    if (page) return { title: "Color theme", filter: "Filter color themes", placeholder: "Filter color themes", choose: "Keep theme" };
    return { title: "Commands", filter: "Find an action or place", placeholder: "Find an action, branch, tab or commit", choose: "Choose" };
  });
  protected readonly query = signal("");
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>("field");
  private readonly list = viewChild.required<ElementRef<HTMLElement>>("list");
  private readonly choices = computed(() => {
    const page = this.page();
    if (page === "keys") return this.registry.layouts();
    return page ? this.registry.themes(page) : this.registry.commands();
  });
  protected readonly current = computed(() => {
    if (this.page() === "keys") return this.registry.currentLayout();
    const kind = this.themes();
    if (!kind) return null;
    const saved = kind === "dark" ? this.store.darkTheme() : this.store.lightTheme();
    return this.choices().some((action) => action.id === saved) ? saved : "switchyard";
  });
  private readonly results = computed(() => {
    const query = this.query().trim();
    const found = matches(this.choices(), query);
    const search = !this.page() && !!query && this.registry.searchable();
    const entries = found.slice(0, search ? 49 : 50);
    const more = found.length - entries.length;
    if (search) entries.push(this.registry.find(query));
    return { entries, more };
  });
  protected readonly entries = computed(() => this.results().entries);
  protected readonly more = computed(() => this.results().more);
  /** Whether the user moved the mark; a new query or page clears it, so the default mark applies again. */
  private readonly moved = linkedSignal(() => {
    this.query();
    this.page();
    return false;
  });
  protected readonly marked = linkedSignal<{ query: string; page: CommandPage | null; entries: Action[] }, number>({
    source: () => ({ query: this.query(), page: this.page(), entries: this.entries() }),
    computation: ({ entries }, previous) => {
      // A repository refresh can insert or remove commands while the user is choosing one. A mark the user has not moved stays on the
      // default entry, so entries that arrive later are ranked in.
      if (previous && this.moved()) {
        const id = previous.source.entries[previous.value]?.id;
        const index = entries.findIndex((entry) => entry.id === id);
        if (index >= 0) return index;
      }
      return Math.max(0, entries.findIndex((entry) => entry.id === this.current()));
    },
  });

  constructor() {
    // Every way of closing the panel ends the preview.
    inject(DestroyRef).onDestroy(() => this.store.clearColorThemePreview());
    effect(() => {
      const page = this.themes();
      const choice = this.entries()[this.marked()];
      if (page && choice && (page !== this.store.shownKind() || choice.id !== this.current())) this.store.previewColorTheme(page, choice.id);
      else this.store.clearColorThemePreview();
    });
    afterRenderEffect(() => {
      const marked = this.marked();
      const list = this.list().nativeElement;
      this.entries();
      untracked(() => list.children[marked]?.scrollIntoView({ block: "nearest" }));
    });
  }

  protected switchPage(page: ThemeKind): void {
    this.query.set("");
    this.page.set(page);
    this.field().nativeElement.focus();
  }

  protected mark(index: number): void {
    this.marked.set(index);
    this.moved.set(true);
  }

  /** The window position of the last pointer event over the list; a pointer that rests repeats it. */
  private pointer: { x: number; y: number } | null = null;

  /**
   * A pointer that rests while the list changes under it does not move the mark. A move is a non-zero movement on either axis, or a
   * new position in the window (WebKit for Windows reports zero movement and a zero screen position for real moves).
   */
  protected hover(index: number, event: MouseEvent): void {
    const last = this.pointer;
    this.pointer = { x: event.clientX, y: event.clientY };
    if (event.movementX || event.movementY || (last && (last.x !== event.clientX || last.y !== event.clientY))) this.mark(index);
  }

  protected run(action: Action): void {
    this.query.set("");
    this.store.dismissOverlay();
    action.run();
    // Drawn at once: the panel closes and the focus is back before the next key, which would else meet the closing panel and be lost.
    this.app.tick();
  }

  protected key(event: KeyboardEvent): void {
    const items = this.entries();
    if (event.isComposing || !items.length) return;
    if (event.key === "Enter") this.run(items[this.marked()]);
    else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const direction = event.key === "ArrowDown" ? 1 : -1;
      this.mark((this.marked() + direction + items.length) % items.length);
    } else return;
    event.preventDefault();
  }
}
