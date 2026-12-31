import { Injectable, computed, linkedSignal, signal } from "@angular/core";
import { isMac, keyName } from "../../shared/platform";

/**
 * The key map (design decisions 2 and 20): which key runs which command, and where. Every key that runs a command comes from here,
 * and so does every text that shows a key.
 *
 * A key is written as its modifiers and its name, joined with "+": `Mod` is Ctrl on Windows and Cmd on a Mac, `Ctrl`, `Alt` and
 * `Shift` are those keys. A series is two strokes with a space between them: a leader and one key. A leader can be a chord or a
 * single key.
 */

/** Where a key runs: in the whole window, or only while the focus is in one panel. */
export type Place = "window" | "graph" | "fileList" | "diff" | "sidebar" | "commitMessage";

export interface KeyEntry {
  command: string;
  windows: string;
  mac: string;
  place: Place;
}

/** A chord has Ctrl, Cmd or Alt, a single key has none of them, a series is a leader and a second key. */
export type KeyKind = "chord" | "single" | "series";

export function kindOf(key: string): KeyKind {
  if (key.includes(" ")) return "series";
  return /(^|\+)(Mod|Ctrl|Alt|Meta)\+/.test(key) ? "chord" : "single";
}

export const keyFor = (entry: KeyEntry, mac: boolean): string => (mac ? entry.mac : entry.windows);

const ORDER = ["Mod", "Ctrl", "Meta", "Alt", "Shift"];

/** One way to write a stroke of a system, so that two writings of the same stroke are the same text. */
export function canonical(key: string, mac: boolean): string {
  return key
    .split(" ")
    .map((stroke) => {
      const parts = stroke.split("+");
      const name = parts.pop()!;
      // On Windows the main modifier is Ctrl.
      const held = parts.map((part) => (!mac && part === "Ctrl" ? "Mod" : part));
      return [...ORDER.filter((modifier) => held.includes(modifier)), name].join("+");
    })
    .join(" ");
}

type Stroke = Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">;

/** The stroke of a key event as the key map writes it. */
export function strokeOf(event: Stroke, mac = isMac()): string {
  const held = [];
  if (event.ctrlKey) held.push(mac ? "Ctrl" : "Mod");
  if (event.metaKey) held.push(mac ? "Mod" : "Meta");
  if (event.altKey) held.push("Alt");
  if (event.shiftKey) held.push("Shift");
  // The plus of the number pad types "+", which joins the parts of a key here, so it goes by its own name. The minus there is "-".
  const name = event.code === "NumpadAdd" ? "NumpadAdd" : keyName(event);
  return canonical([...held, name].join("+"), mac);
}

/** One keycap: what it shows, and the word that a screen reader and a tooltip say for it. */
export interface Keycap {
  sign: string;
  word: string;
}

/** The keys that have a common sign, on both systems. */
const SIGNS = new Map(Object.entries({ Shift: "⇧", Enter: "↵", Tab: "⇥", Backspace: "⌫", Delete: "⌦", Up: "↑", Down: "↓", Left: "←", Right: "→" }));
/** The key names that are not written as the browser names them: what a keyboard prints on the key. */
const WINDOWS_NAMES = new Map(Object.entries({ Escape: "Esc", Mod: "Ctrl", Meta: "Win", NumpadAdd: "Num +" }));
const MAC_NAMES = new Map(Object.entries({ Escape: "Esc", Ctrl: "Control", Alt: "Option", Mod: "Command", Meta: "Command", NumpadAdd: "Num +" }));
/** The signs of a Mac's own modifier keys. */
const MAC_SIGNS = new Map(Object.entries({ Ctrl: "⌃", Alt: "⌥", Mod: "⌘", Meta: "⌘" }));
/** The order in which a Mac writes its modifier keys. */
const MAC_ORDER = ["Ctrl", "Alt", "Shift", "Mod", "Meta"];

/** The keycaps of a key, one list for each stroke, so that the strokes of a series stay apart. */
export function keyParts(key: string, mac: boolean): Keycap[][] {
  return key.split(" ").map((stroke) => {
    const held = stroke.split("+");
    const name = held.pop()!;
    if (mac) held.sort((one, other) => MAC_ORDER.indexOf(one) - MAC_ORDER.indexOf(other));
    return [...held, name].map((part) => {
      const word = (mac ? MAC_NAMES : WINDOWS_NAMES).get(part) ?? part;
      return { word, sign: (mac ? MAC_SIGNS.get(part) : undefined) ?? SIGNS.get(part) ?? word };
    });
  });
}

/** The key in words, for a sentence, a tooltip and a screen reader: every key is named, as "Ctrl+Shift+Enter". */
export function keyText(key: string, mac: boolean): string {
  return keyParts(key, mac).map((stroke) => stroke.map((cap) => cap.word).join("+")).join(" ");
}

/** The names of keys that a key file can use, by their lower case form, and two short forms. */
const KEY_NAMES = new Map<string, string>([
  ...["Space", "Up", "Down", "Left", "Right", "Enter", "Escape", "Tab", "PageUp", "PageDown", "Home", "End", "Delete", "Backspace", "Insert", "Menu", "NumpadAdd"].map((name): [string, string] => [name.toLowerCase(), name]),
  ["esc", "Escape"],
  ["del", "Delete"],
]);

/** The signs that Shift gives. A punctuation key is named by its place, so a key written with one of these would never be struck. */
const SHIFTED_SIGNS = /^[~!@#$%^&()_{}|:"<>?]$/;

/** A key as the user wrote it in the key file, in the one way of writing of the map, or null when it cannot be read. */
export function readKey(text: string, mac: boolean): string | null {
  const modifiers = new Map(Object.entries({ mod: "Mod", ctrl: "Ctrl", alt: "Alt", shift: "Shift", ...(mac ? { cmd: "Mod", option: "Alt" } : {}) }));
  const strokes = text.trim().split(/\s+/);
  if (strokes.length > 2) return null;
  const read = strokes.map((stroke) => {
    const parts = stroke.split("+");
    const last = parts.pop()!;
    const name = KEY_NAMES.get(last.toLowerCase()) ?? (/^f([1-9]|1[0-9]|2[0-4])$/i.test(last) || (last.length === 1 && !SHIFTED_SIGNS.test(last)) ? last.toUpperCase() : null);
    const held = parts.map((part) => modifiers.get(part.toLowerCase()));
    return name === null || held.includes(undefined as never) ? null : [...held, name].join("+");
  });
  return read.includes(null) ? null : canonical(read.join(" "), mac);
}

/** The entries whose stroke, or whose first stroke for a series, is this one, in the order of the places given. */
export function lookup(entries: readonly KeyEntry[], stroke: string, places: readonly Place[], mac: boolean): KeyEntry[] {
  return places.flatMap((place) => entries.filter((entry) => entry.place === place && canonical(keyFor(entry, mac), mac).split(" ")[0] === stroke));
}

/** The second strokes of the series that start with this leader in these places, in the order of the places, as `lookup` has them. */
export function seriesOf(entries: readonly KeyEntry[], leader: string, mac: boolean, places: readonly Place[] = ["window"]): { second: string; command: string }[] {
  return lookup(entries, leader, places, mac).flatMap((entry) => {
    const second = canonical(keyFor(entry, mac), mac).split(" ")[1];
    return second ? [{ second, command: entry.command }] : [];
  });
}

/** A key that types no character: it can stand for a command wherever the focus is. */
export const typesNothing = (stroke: string): boolean => /(^|\+)(Escape|Menu|F\d{1,2})$/.test(stroke);

/** The panels that move by the arrows that go up and down, Home, End and the page keys, and the keys that they so keep. */
const MOVING: readonly Place[] = ["fileList", "diff", "graph", "sidebar"];
const MOVEMENT = /^(Shift\+)?(Up|Down|Home|End|PageUp|PageDown)$/;
/** A key of the whole window would run in those panels too, and Tab moves between the controls. */
const MOVES_ANYWHERE = /^(Shift\+)?(Up|Down|Home|End|PageUp|PageDown|Tab)$/;

/** An entry with its key in the one way of writing. */
type Written = KeyEntry & { key: string };

const written = (entry: KeyEntry, mac: boolean): Written => ({ ...entry, key: canonical(keyFor(entry, mac), mac) });

/** A single key that types a character or moves: not a series, and not a function key or the menu key. */
const plain = (key: string): boolean => kindOf(key) === "single" && (!typesNothing(key) || key.endsWith("Escape"));

/** Whether two entries cannot both have their keys. */
function clash(one: Written, other: Written): boolean {
  // A key of the whole window also runs in every panel. A plain single key that a panel or the window has wins or yields by the
  // place of the focus, so it and the other's same key do not clash. Escape counts as one: the panel takes it first.
  const meet = other.place === one.place || ((other.place === "window" || one.place === "window") && !plain(one.key) && !plain(other.key));
  return meet && (other.key === one.key || other.key === one.key.split(" ")[0] || other.key.split(" ")[0] === one.key);
}

/** What is wrong with an entry by itself. */
function faultsOf(entry: Written): string[] {
  const faults: string[] = [];
  const strokes = entry.key.split(" ");
  if (strokes.length > 2 || (strokes.length === 2 && strokes[1].length > 1 && strokes[1].includes("+"))) {
    faults.push("a series is a leader and then one key");
  }
  const [first] = strokes;
  // The commit message is where the user types: a key that would type a character may not stand for a command of that panel. A
  // single key of the whole window may, because it does not run in a text field.
  if (entry.place === "commitMessage" && kindOf(first) === "single" && !typesNothing(first)) faults.push("a single key would run where the user types");
  if (MOVING.includes(entry.place) && MOVEMENT.test(first)) faults.push("the key moves in that panel");
  if (entry.place === "window" && MOVES_ANYWHERE.test(first)) faults.push("the key moves in lists and between controls");
  return faults;
}

/** What is wrong with a key map, one sentence each; empty when nothing is. */
export function keyMapProblems(entries: readonly KeyEntry[], commands: ReadonlySet<string>, mac: boolean): string[] {
  const problems: string[] = [];
  const known = entries.map((entry) => written(entry, mac));
  known.forEach((entry, at) => {
    const name = `${entry.command} (${entry.key}, ${entry.place})`;
    if (!commands.has(entry.command)) problems.push(`${name}: there is no such command.`);
    problems.push(...faultsOf(entry).map((fault) => `${name}: ${fault}.`));
    for (const other of known.slice(0, at)) {
      if (clash(entry, other)) problems.push(`${name}: ${other.command} has the same key.`);
    }
  });
  return problems;
}

/**
 * The key map with the entries of the user's key file over the defaults (design decision 3). An entry replaces every key of its
 * command, in the places the command has them; no key removes them. An entry that cannot be used is left out, with a sentence that
 * says why, and its command keeps its default keys. Of two entries that want one key, the later one is left out.
 */
export function withUserKeys(
  defaults: readonly KeyEntry[],
  user: readonly { command: string; keys: readonly string[] }[],
  commands: ReadonlyMap<string, readonly Place[]>,
  mac: boolean,
): { entries: KeyEntry[]; faults: string[] } {
  const faults: string[] = [];
  const taken = new Map<string, Written[]>();
  for (const { command, keys } of user) {
    const places = commands.get(command);
    if (!places) {
      faults.push(`${command}: there is no such command.`);
      continue;
    }
    const read = keys.map((key) => ({ text: key, key: readKey(key, mac) }));
    const unread = read.find((key) => key.key === null);
    if (unread) {
      faults.push(`${command}: "${unread.text}" is not a key that can be read.`);
      continue;
    }
    const used = new Set(defaults.filter((entry) => entry.command === command).map((entry) => entry.place));
    const entries = (used.size ? [...used] : places).flatMap((place) => [...new Set(read.map((key) => key.key!))].map((key) => ({ command, place, windows: key, mac: key, key })));
    const fault = entries.flatMap((entry) => faultsOf(entry).map((why) => `${command}: ${entry.key} cannot be used, because ${why}.`))[0];
    if (fault) faults.push(fault);
    else taken.set(command, entries);
  }
  // Leaving one entry out gives its command the default keys back, which another entry can want: so until nothing clashes.
  for (;;) {
    const merged = [...defaults.filter((entry) => !taken.has(entry.command)).map((entry) => written(entry, mac)), ...[...taken.values()].flat()];
    const found = [...taken]
      .reverse()
      .flatMap(([command, entries]) => entries.flatMap((entry) => merged.filter((other) => other.command !== command && clash(entry, other)).map((other) => ({ command, key: entry.key, other: other.command }))))[0];
    if (!found) return { entries: merged.map(({ command, place, windows, mac }) => ({ command, place, windows, mac })), faults };
    taken.delete(found.command);
    faults.push(`${found.command}: ${found.key} is already the key of ${found.other}.`);
  }
}

const both = (command: string, place: Place, key: string, mac = key): KeyEntry => ({ command, place, windows: key, mac });
const series = (command: string, second: string): KeyEntry => both(command, "window", `Mod+G ${second}`);
/** The keys of a command that runs in the changed files list and in the diff. */
const reading = (command: string, key: string, mac = key): KeyEntry[] => [both(command, "fileList", key, mac), both(command, "diff", key, mac)];

/** The default keys. A first draft that the user judges by use: a change of a key is a change of this table and of nothing else. */
export const DEFAULT_KEYS: readonly KeyEntry[] = [
  both("command-panel", "window", "Mod+P"),
  both("open", "window", "Mod+O"),
  both("close", "window", "Mod+W"),
  both("next", "window", "Ctrl+Tab"),
  both("previous", "window", "Ctrl+Shift+Tab"),
  both("move-tab-left", "window", "Ctrl+Shift+PageUp"),
  both("move-tab-right", "window", "Ctrl+Shift+PageDown"),
  both("find", "window", "Mod+F"),
  // macOS takes Cmd with the key left of 1 to move between the windows of an app.
  both("go-uncommitted", "window", "Mod+`", "Mod+0"),
  both("go-in", "graph", "Right"),
  both("go-in", "graph", "Enter"),
  both("go-in", "fileList", "Right"),
  both("go-in", "fileList", "Enter"),
  ...reading("go-back", "Left"),
  ...reading("go-back", "Escape"),
  ...reading("next-change", "Mod+Down"),
  ...reading("previous-change", "Mod+Up"),
  ...reading("next-file", "Alt+Down"),
  ...reading("previous-file", "Alt+Up"),
  ...reading("scroll-down", "Mod+Shift+Down"),
  ...reading("scroll-up", "Mod+Shift+Up"),
  // One key for a file, in the list and in the diff; with Shift, a part of the file in the diff.
  ...reading("stage-cursor", "Space"),
  both("stage-change", "diff", "Shift+Space"),
  // macOS takes Cmd+Space for Spotlight.
  both("mark-file", "fileList", "Mod+Space", "Ctrl+Space"),
  // The Mac key labelled delete sends Backspace.
  ...reading("discard-cursor", "Delete", "Backspace"),
  ...reading("whole-file", "F"),
  ...reading("toggle-layout", "V"),
  // The modes of the file list, from anywhere but a text field.
  both("toggle-tree", "window", "T"),
  both("show-openspec", "window", "O"),
  both("show-all-files", "window", "L"),
  ...reading("toggle-markdown", "M"),
  // From anywhere it goes to the message; in the message it commits.
  both("commit", "window", "Mod+Enter"),
  both("draft", "commitMessage", "Mod+Shift+Enter"),
  series("fetch", "F"),
  series("pull", "D"),
  series("push", "P"),
  series("create-branch", "B"),
  series("stash", "H"),
  series("pop", "U"),
  // Ctrl with a digit is taken on Windows by tools that work on the whole system, so the app would never get it.
  both("panel-sidebar", "window", "Alt+1", "Mod+1"),
  both("panel-main", "window", "Alt+2", "Mod+2"),
  both("panel-files", "window", "Alt+3", "Mod+3"),
  both("panel-message", "window", "Alt+4", "Mod+4"),
  both("panel-next", "window", "F6"),
  both("panel-previous", "window", "Shift+F6"),
  both("stage-all", "window", "Mod+Shift+S"),
  both("unstage-all", "window", "Mod+Shift+U"),
  both("shortcuts", "window", "Mod+/"),
  both("shortcuts", "window", "F1"),
  both("end", "graph", "Escape"),
  both("close-diff", "window", "Escape"),
  both("open-menu", "window", "Menu"),
  both("open-menu", "window", "Shift+F10"),
  both("toggle-sidebar", "window", "Mod+B"),
  both("toggle-details", "window", "Mod+Alt+B"),
  both("toggle-panels", "window", "Mod+Shift+B"),
  // The zoom of a picture in the diff. The key that is named "=" also has the plus, so it zooms in with and without Shift.
  both("zoom-in", "diff", "="),
  both("zoom-in", "diff", "Shift+="),
  both("zoom-in", "diff", "NumpadAdd"),
  both("zoom-out", "diff", "-"),
  both("zoom-fit", "diff", "0"),
  both("zoom-width", "diff", "2"),
  both("zoom-actual", "diff", "1"),
];

/** A built-in layout: the keys that it adds to the defaults, by command. */
export interface KeyLayout {
  id: string;
  title: string;
  keys: Readonly<Record<string, string>>;
}

/**
 * The built-in layouts, the default one first. A layout puts its key beside the default keys of the command, so that the keys of each
 * system stay, and before them, so that buttons and menus show it.
 */
export const KEY_LAYOUTS: readonly KeyLayout[] = [
  { id: "default", title: "Default", keys: {} },
  {
    id: "left-hand",
    title: "Left hand (WASD)",
    keys: {
      "panel-main": "A",
      "panel-files": "D",
      "panel-message": "C",
      "next-change": "S",
      "previous-change": "W",
      "scroll-down": "Shift+S",
      "scroll-up": "Shift+W",
      "next-file": "E",
      "previous-file": "Q",
      fetch: "G F",
      pull: "G D",
      push: "G P",
      "create-branch": "G B",
      stash: "G H",
      pop: "G U",
    },
  },
];

/** The layout of an ID. One that this build does not know, saved by a newer build, gives the default layout. */
export const layoutOf = (id: string): KeyLayout => KEY_LAYOUTS.find((layout) => layout.id === id) ?? KEY_LAYOUTS[0];

/** The default keys with those of a layout. */
export function layoutKeys(id: string): readonly KeyEntry[] {
  const { keys } = layoutOf(id);
  const added = new Set<string>();
  return DEFAULT_KEYS.flatMap((entry) => {
    const key = keys[entry.command];
    const at = `${entry.command} ${entry.place}`;
    if (!key || added.has(at)) return [entry];
    added.add(at);
    return [both(entry.command, entry.place, key), entry];
  });
}

/** What was last read of the user's key file, with the commands that its entries can name. */
export interface UserKeys {
  entries: readonly { command: string; keys: readonly string[] }[];
  /** What the backend found wrong with the file. */
  faults: readonly string[];
  commands: ReadonlyMap<string, readonly Place[]>;
  /** Why the last read failed. The entries are then those of the read before. */
  readFault?: string;
}

/** The groups of the commands, for the shortcuts screen and the key file. A command that no group names is under Other, so that none is left out. */
export const GROUPS: readonly [string, readonly string[]][] = [
  ["Review and stage", ["go-uncommitted", "go-in", "go-back", "next-change", "previous-change", "scroll-down", "scroll-up", "next-file", "previous-file", "stage-cursor", "stage-change", "discard-cursor", "mark-file", "toggle-line", "stage-all", "unstage-all"]],
  ["View", ["whole-file", "toggle-layout", "toggle-tree", "show-openspec", "show-all-files", "openspec-place", "toggle-markdown", "close-diff", "end"]],
  ["Commit and Git", ["commit", "draft", "fetch", "pull", "push", "create-branch", "stash", "pop", "continue-operation", "abort-operation"]],
  ["Move around", ["panel-sidebar", "panel-main", "panel-files", "panel-message", "panel-next", "panel-previous", "find"]],
  ["App and tabs", ["command-panel", "shortcuts", "open", "close", "next", "previous", "move-tab-left", "move-tab-right", "open-menu", "reload-keys", "open-key-file", "key-hints", "key-layout"]],
  ["Side panels", ["toggle-sidebar", "toggle-details", "toggle-panels"]],
  ["Pictures", ["zoom-in", "zoom-out", "zoom-fit", "zoom-width", "zoom-actual"]],
];

/** The key map in use. */
@Injectable({ providedIn: "root" })
export class KeyMap {
  /** The chosen layout and the key file. The keys in use follow both: the defaults, then the layout, then the file. */
  readonly layout = signal(KEY_LAYOUTS[0].id);
  readonly user = signal<UserKeys>({ entries: [], faults: [], commands: new Map() });
  private readonly merged = computed(() => {
    const { entries, faults, commands, readFault } = this.user();
    const merged = withUserKeys(layoutKeys(this.layout()), entries, commands, isMac());
    return { entries: merged.entries, notice: readFault ? [readFault] : [...faults, ...merged.faults].map((fault) => `keymap.json: ${fault}`) };
  });
  readonly entries = linkedSignal<readonly KeyEntry[]>(() => this.merged().entries);
  /** What the user should know about the key file, one sentence each, until it is dismissed. */
  readonly notice = linkedSignal<readonly string[]>(() => this.merged().notice);

  /** A command's first key in words, or undefined when it has none. */
  text(command: string): string | undefined {
    const key = this.key(command);
    return key && keyText(key, isMac());
  }

  /** A command's first key as the map writes it. */
  key(command: string): string | undefined {
    const mac = isMac();
    const entry = this.entries().find((candidate) => candidate.command === command && keyFor(candidate, mac));
    return entry && keyFor(entry, mac);
  }
}
