import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import { isMac } from "../../shared/platform";
import { AppStore } from "../../state/app.store";
import { Keycaps } from "../keyboard/keycaps";
import { DialogKeys } from "../keyboard/dialog-keys";
import { Actions, commandOf } from "./actions";
import { GROUPS, KeyMap, Place, keyFor, keyParts, keyText } from "./keymap";

/** The main scenario as its steps, each with the commands whose keys it shows (design decision 19). */
const STEPS: readonly [string, readonly string[]][] = [
  ["Go to the uncommitted changes", ["go-uncommitted"]],
  ["Read the changes, file by file", ["go-in", "next-change", "scroll-down", "scroll-up", "next-file", "go-back"]],
  ["Look at a file another way", ["whole-file", "toggle-layout"]],
  ["Stage what is right", ["stage-cursor", "stage-change"]],
  ["Commit: write the message, then commit", ["commit"]],
  ["Push", ["push"]],
];

/** The keys that move inside a control. They are the control's own and are not in the key map. */
const FIXED: readonly [string, string][] = [
  ["Up Down", "Move in a list, a tree, the history or a diff"],
  ["Home End", "First and last entry of a list or a tree"],
  ["PageUp PageDown", "A page in the changed files, the history or a diff"],
  ["Right Left", "Open and close a folder of a tree"],
  ["Left Right Home End", "Move along the tabs, the toolbar or a row of colors"],
  ["Enter", "Open or choose the entry"],
  ["Shift+Up Shift+Down", "Choose lines of a diff"],
  ["Tab Shift+Tab", "Next and previous control or field"],
  ["Enter Shift+Enter", "Next and previous match, in the search of commits"],
  ["Escape", "Close a dialog, a menu or the search"],
];

const PLACES: Record<Place, string> = { window: "", graph: "history", fileList: "changed files", diff: "diff", sidebar: "sidebar", commitMessage: "commit message" };

interface Row {
  id: string;
  title: string;
  keys: string[];
  where: string;
}

/** The keyboard shortcuts screen: the main scenario on top, then every key of the key map by group, with the keys in use. */
@Component({
  selector: "app-shortcuts",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Keycaps, DialogKeys],
  template: `
    <header>
      <h2 id="overlay-title">Keyboard shortcuts</h2>
      <app-keys key="Escape" />
    </header>
    <div class="settings">
      <span>Key layout</span>
      <span class="layouts" role="group" aria-label="Key layout">
        @for (layout of layouts; track layout.id) {
          <button type="button" [attr.aria-pressed]="actions.currentLayout() === layout.id" (click)="layout.run()">{{ layout.title }}<app-dialog-keys floating /></button>
        }
      </span>
      <label><input type="checkbox" role="switch" [checked]="store.keyHints()" (change)="actions.toggleKeyHints()" />Show keys on buttons</label>
    </div>
    <input #field autofocus type="text" aria-label="Filter shortcuts" placeholder="Filter by command or key" autocomplete="off" spellcheck="false" [value]="query()" (input)="query.set(field.value)" />
    <div class="body" tabindex="0" role="region" aria-label="Shortcuts">
      @if (steps().length) {
        <section data-testid="shortcut-steps">
          <h3>Review, stage, commit, push</h3>
          <ol>
            @for (step of steps(); track step.title) {
              <li data-testid="shortcut-step">
                <span class="step">{{ step.title }}</span>
                <ul>
                  @for (row of step.rows; track row.id) {
                    <li>
                      <span class="title">{{ row.title }}</span>
                      @for (key of row.keys; track key) {
                        <app-keys [key]="key" />
                      } @empty {
                        <span class="missing">No key</span>
                      }
                    </li>
                  }
                </ul>
              </li>
            }
          </ol>
        </section>
      }
      @for (group of groups(); track group.title) {
        <section data-testid="shortcut-group">
          <h3>{{ group.title }}</h3>
          <ul>
            @for (row of group.rows; track row.id) {
              <li data-testid="shortcut" [attr.data-command]="row.id">
                <span class="title">{{ row.title }}</span>
                @if (row.where) { <span class="where">{{ row.where }}</span> }
                <span class="keys">
                  @for (key of row.keys; track key) {
                    <app-keys [key]="key" />
                  }
                </span>
              </li>
            }
          </ul>
        </section>
      }
      @if (fixed().length) {
        <section data-testid="shortcut-fixed">
          <h3>Inside lists, trees and text fields</h3>
          <ul>
            @for (row of fixed(); track row.title) {
              <li>
                <span class="title">{{ row.title }}</span>
                <span class="keys">
                  @for (key of row.keys; track key) {
                    <app-keys [key]="key" />
                  }
                </span>
              </li>
            }
          </ul>
        </section>
      }
      @if (!steps().length && !groups().length && !fixed().length) {
        <p>No matches</p>
      }
    </div>
  `,
  styles: `
    @use "../../../styles/controls";
    :host { display: flex; flex-direction: column; box-sizing: border-box; width: min(620px, 90vw); max-height: 84vh; padding: var(--space-3); gap: var(--space-2); }
    header { display: flex; align-items: center; justify-content: space-between; }
    h2 { margin: 0; font-size: var(--text-lg); color: var(--ink); }
    h3 { margin: var(--space-3) 0 var(--space-1); color: var(--muted); font-size: var(--text-xs); letter-spacing: 0.06em; text-transform: uppercase; }
    .settings, label { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); }
    .layouts { @include controls.switch-group; }
    label { margin-left: auto; }
    input[type="text"] { height: var(--control-height); padding: 0 var(--space-2); border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface); color: var(--ink); font: inherit; }
    .body { min-height: 0; overflow: auto; }
    ol, ul { margin: 0; padding: 0; list-style: none; }
    ol { counter-reset: step; }
    ol > li { counter-increment: step; padding: var(--space-1) 0; }
    .step { color: var(--ink); font-weight: 600; }
    .step::before { content: counter(step) ". "; }
    ol ul { padding-left: var(--space-4); }
    ul li { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--space-2); min-height: 20px; }
    .title { flex: 1; min-width: 160px; }
    .where, .missing { color: var(--muted); font-size: var(--text-sm); }
    /* Two keys of one command stand further apart than the two strokes of a series. */
    .keys { display: inline-flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--space-3); min-width: 110px; }
    app-keys { color: var(--ink); font-size: var(--text-sm); line-height: 16px; }
    header app-keys { color: var(--muted); }
  `,
})
export class Shortcuts {
  private readonly map = inject(KeyMap);
  protected readonly store = inject(AppStore);
  protected readonly actions = inject(Actions);
  protected readonly layouts = this.actions.layouts();
  protected readonly query = signal("");

  /** One row for each command of the key map: its keys and the panels in which they run. */
  private readonly rows = computed(() => {
    const mac = isMac();
    const rows = new Map<string, { keys: Set<string>; places: Set<Place> }>();
    for (const entry of this.map.entries()) {
      if (!keyFor(entry, mac)) continue;
      const row = rows.get(entry.command) ?? { keys: new Set<string>(), places: new Set<Place>() };
      row.keys.add(keyFor(entry, mac));
      row.places.add(entry.place);
      rows.set(entry.command, row);
    }
    return new Map([...rows].map(([id, row]): [string, Row] => [id, this.row(id, [...row.keys], [...row.places].map((place) => PLACES[place]).filter(Boolean).join(", "))]));
  });

  protected readonly steps = computed(() =>
    STEPS.map(([title, commands]) => ({ title, rows: commands.map((id) => this.rows().get(id) ?? this.row(id, [], "")) }))
      .filter((step) => this.matches(step.title, ...step.rows.flatMap((row) => [row.title, ...this.texts(row.keys)]))),
  );

  protected readonly groups = computed(() => {
    const rows = this.rows();
    const named = new Set(GROUPS.flatMap(([, ids]) => ids));
    const groups: readonly [string, readonly string[]][] = [...GROUPS, ["Other", [...rows.keys()].filter((id) => !named.has(id))]];
    return groups
      .map(([title, ids]) => ({
        title,
        rows: ids.flatMap((id) => rows.get(id) ?? []).filter((row) => this.matches(title, row.title, row.where, ...this.texts(row.keys))),
      }))
      .filter((group) => group.rows.length > 0);
  });

  protected readonly fixed = computed(() => {
    return FIXED.map(([keys, title]) => ({ title, keys: keys.split(" ") })).filter((row) => this.matches(row.title, ...this.texts(row.keys)));
  });

  private row(id: string, keys: string[], where: string): Row {
    return { id, keys, where, title: commandOf(id)?.title ?? id };
  }

  /** What the filter finds a key by: its words and what its keycaps show. */
  private texts(keys: string[]): string[] {
    const mac = isMac();
    return keys.flatMap((key) => [keyText(key, mac), ...keyParts(key, mac).map((stroke) => stroke.map((cap) => cap.sign).join(""))]);
  }

  /** Every word of the filter is somewhere in these texts. */
  private matches(...texts: string[]): boolean {
    const text = texts.join(" ").toLowerCase();
    return this.query().toLowerCase().split(/\s+/).every((word) => text.includes(word));
  }
}
