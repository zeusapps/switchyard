import { DOCUMENT } from "@angular/common";
import { ApplicationRef, Directive, Injectable, computed, DestroyRef, effect, inject, signal, untracked } from "@angular/core";
import { isMac } from "../../shared/platform";
import { AppStore } from "../../state/app.store";
import { Action, Actions, commandOf } from "../overlays/actions";
import { KeyMap, Place, kindOf, lookup, seriesOf, strokeOf, typesNothing } from "../overlays/keymap";
import { HeldModifiers } from "./held";
import { Panels } from "./panels";

/** The panels by what holds them. The first that holds the focus is the place of the key. */
const PANELS: readonly [Place, string][] = [
  ["commitMessage", '[data-testid="commit-box"]'],
  ["fileList", "app-file-list, app-openspec-list"],
  ["diff", '[data-testid="diff-view"]'],
  ["graph", 'app-graph-view, [data-testid="graph"]'],
  ["sidebar", "app-sidebar"],
];

/** Where the user types. */
const TEXT_FIELD = "input:not([type=checkbox]):not([type=radio]),textarea,[contenteditable]:not([contenteditable=false])";

/**
 * The one handler of the keys that run commands (design decisions 2, 5 and 6): it looks a stroke up in the key map and runs the
 * command. Moving inside a list, a tree or a text field stays the control's own, as do the keys of a dialog, a menu and a field.
 */
@Injectable({ providedIn: "root" })
export class Keys {
  private readonly store = inject(AppStore);
  private readonly actions = inject(Actions);
  private readonly map = inject(KeyMap);
  private readonly document = inject(DOCUMENT);
  private readonly app = inject(ApplicationRef);
  private readonly held = inject(HeldModifiers);
  /** The series that waits for its second key: its leader and the places where the leader was struck, or null. */
  private readonly leader = signal<{ key: string; places: readonly Place[] } | null>(null);

  /** What the strip of a waiting series lists. */
  readonly series = computed(() => {
    const leader = this.leader();
    if (leader === null) return null;
    const mac = isMac();
    const keys = seriesOf(this.map.entries(), leader.key, mac, leader.places).map(({ second, command }) => {
      const action = this.actions.command(command);
      return { key: second, title: commandOf(command)?.title ?? action.title, unavailable: action.unavailable ?? null };
    });
    return { leader: leader.key, keys };
  });

  constructor() {
    // A series does not wait behind a dialog or a menu that opened by itself.
    effect(() => {
      if (this.store.overlay()) untracked(() => this.leader.set(null));
    });
  }

  /** Takes the keys of the window until the returned function is called. */
  listen(): () => void {
    // A chord is taken before any element of the window can take it. A single key is taken after, so that a control that uses it wins.
    // The same holds for a series by its leader.
    const first = (event: KeyboardEvent) => this.first(event);
    const last = (event: KeyboardEvent) => this.last(event);
    this.document.addEventListener("keydown", first, true);
    this.document.addEventListener("keydown", last);
    // A series ends with a click anywhere and when the window loses the focus: the user has gone on to something else.
    const end = () => this.leader.set(null);
    this.document.addEventListener("mousedown", end, true);
    const window = this.document.defaultView;
    window?.addEventListener("blur", end);
    // Which modifiers are held, for the hints of buttons: every key event says it anew. A key that is released in another program
    // is not heard, so it ends when the window loses the focus.
    const holding = (event: KeyboardEvent) => this.held.read(event);
    const released = () => this.held.clear();
    this.document.addEventListener("keydown", holding, true);
    this.document.addEventListener("keyup", holding, true);
    window?.addEventListener("blur", released);
    return () => {
      this.document.removeEventListener("keydown", holding, true);
      this.document.removeEventListener("keyup", holding, true);
      window?.removeEventListener("blur", released);
      this.held.clear();
      this.document.removeEventListener("mousedown", end, true);
      window?.removeEventListener("blur", end);
      this.document.removeEventListener("keydown", first, true);
      this.document.removeEventListener("keydown", last);
    };
  }

  private first(event: KeyboardEvent): void {
    if (event.isComposing || event.keyCode === 229) return;
    if (this.leader() !== null) return this.second(event);
    // The field in which a name is typed keeps its keys.
    if (event.target instanceof Element && event.target.closest("app-name-field")) return;
    // Behind a surface every key is looked at first: a menu closes on Tab unless the key is taken before it.
    if (this.store.overlay()) return this.behind(event);
    if (kindOf(strokeOf(event)) === "chord") this.handle(event);
  }

  private last(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
    if (event.target instanceof Element && event.target.closest("app-name-field")) return;
    if (!this.store.overlay() && kindOf(strokeOf(event)) === "single") this.handle(event);
  }

  /** The stroke after a leader goes to the series only: a listed key runs its command, every other key ends the series. */
  private second(event: KeyboardEvent): void {
    // Holding a modifier is not a stroke, and neither is the leader that is still held.
    if (["Shift", "Control", "Alt", "Meta", "AltGraph"].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat) return;
    const leader = this.leader()!;
    this.leader.set(null);
    const mac = isMac();
    // What the leader holds can still be held. A leader that holds nothing takes the plain second key only.
    const held = leader.key.split("+").slice(0, -1);
    const stroke = strokeOf(event, mac).split("+").filter((part) => !held.includes(part)).join("+");
    const found = seriesOf(this.map.entries(), leader.key, mac, leader.places).find((entry) => entry.second === stroke);
    if (!found) return;
    this.draw();
    this.actions.command(found.command, event.target).run();
  }

  private handle(event: KeyboardEvent): void {
    const mac = isMac();
    const stroke = strokeOf(event, mac);
    const target = event.target instanceof Element ? event.target : null;
    // Escape in a text field stays the field's own: it closes no diff and goes nowhere.
    if (/(^|\+)Escape$/.test(stroke) && target?.closest(TEXT_FIELD)) return;
    // A scroll bar that has the focus keeps the arrows that scroll it.
    if (/^(Left|Right)$/.test(stroke) && target?.closest("[role=scrollbar]")) return;
    // The keys of a single stroke are left to a field, and Space and Enter to the button that has the focus.
    if (kindOf(stroke) === "single" && !typesNothing(stroke) && target) {
      if (target.closest(`${TEXT_FIELD},select`)) return;
      if (/(^|\+)(Space|Enter)$/.test(stroke) && target.closest("button,a,input,summary,[role=button]")) return;
    }
    const panel = PANELS.find(([, selector]) => target?.closest(selector))?.[0];
    const places: Place[] = panel ? [panel, "window"] : ["window"];
    const found = lookup(this.map.entries(), stroke, places, mac);
    // A key that a panel has for itself is the panel's there, also while its command cannot run: the window's command of the same
    // key does not run. Escape is the one key that the panel takes first and the window after it.
    const own = stroke === "Escape" ? [] : found.filter((entry) => entry.place !== "window");
    if (found.length) this.draw();
    for (const entry of own.length ? own : found) {
      const info = commandOf(entry.command);
      const isSeries = kindOf(mac ? entry.mac : entry.windows) === "series";
      if (isSeries) {
        event.preventDefault();
        if (!event.repeat) this.leader.set({ key: stroke, places });
        return;
      }
      const action: Action = this.actions.command(entry.command, event.target);
      // A key whose command cannot run yet, or has nothing to say, is left to what has the focus.
      if (action.unavailable && info?.quiet) continue;
      event.preventDefault();
      if (!event.repeat || info?.repeats) action.run();
      return;
    }
  }

  /**
   * A command sees what the key before left. That key may have changed only the state, as "Next file" does, and what a command asks,
   * such as the cursor of the changed files list, follows the state when the window is drawn.
   */
  private draw(): void {
    this.app.tick();
  }

  /** While a dialog, a menu or the command panel is open, only its own keys run. */
  private behind(event: KeyboardEvent): void {
    const mac = isMac();
    const stroke = strokeOf(event, mac);
    const overlay = this.store.overlay()!;
    const single = kindOf(stroke) === "single";
    // A key that types stays a field's own here too, such as the field of the command panel or of a dialog.
    if (single && !typesNothing(stroke) && event.target instanceof Element && event.target.closest(`${TEXT_FIELD},select`)) return;
    // Only the window's keys: a chord of a panel cannot run here, and a field of a dialog may need it.
    const found = lookup(this.map.entries(), stroke, ["window"], mac);
    if (overlay.kind === "commands" && found.some((entry) => entry.command === "command-panel")) {
      event.preventDefault();
      if (!event.repeat) {
        this.store.dismissOverlay();
        // Drawn at once: the next key would else meet the closing panel and be lost.
        this.app.tick();
      }
      return;
    }
    // The CDK normally dismisses a menu on Tab. Keep focus inside until the user chooses or dismisses it.
    if (overlay.kind === "menu" && event.key === "Tab") {
      event.preventDefault();
      event.stopPropagation();
    }
    // The browser does nothing of its own with a chord of the app, such as its search or its print. Enter still presses a button.
    // A function key too, which the browser would take for its help.
    if (event.key !== "Enter" && found.some((entry) => !single || entry.command === "open-menu" || /F\d+$/.test(stroke))) event.preventDefault();
  }
}

/** Connects the handler to the window. */
@Directive({ selector: "[appKeys]" })
export class AppKeys {
  constructor() {
    const destroyed = inject(DestroyRef);
    destroyed.onDestroy(inject(Keys).listen());
    destroyed.onDestroy(inject(Panels).listen());
    // The user's own keys, which apply from their arrival on.
    void inject(Actions).loadKeys();
  }
}
