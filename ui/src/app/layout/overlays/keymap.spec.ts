import { COMMANDS } from "./actions";
import { DEFAULT_KEYS, KEY_LAYOUTS, KeyEntry, keyFor, keyMapProblems, keyParts, keyText, kindOf, layoutKeys, lookup, readKey, seriesOf, strokeOf, withUserKeys } from "./keymap";

const ids = new Set(COMMANDS.map((command) => command.id));
const press = (key: string, code: string, held: Partial<Record<"ctrlKey" | "metaKey" | "altKey" | "shiftKey", boolean>> = {}) => ({
  key, code, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...held,
});
const entry = (command: string, key: string, place: KeyEntry["place"] = "window"): KeyEntry => ({ command, windows: key, mac: key, place });
const commandsOf = (stroke: string, mac: boolean) => lookup(DEFAULT_KEYS, stroke, ["window"], mac).map((found) => found.command);

describe("the default key map", () => {
  it.each([["Windows", false], ["macOS", true]])("has no fault on %s: no key twice in a place, no single key where the user types, every id a command", (_, mac) => {
    expect(keyMapProblems(DEFAULT_KEYS, ids, mac)).toEqual([]);
  });

  it("has only places that the command can run in", () => {
    for (const found of DEFAULT_KEYS) {
      const places = COMMANDS.find((command) => command.id === found.command)!.places;
      expect([found.command, places.includes(found.place)]).toEqual([found.command, true]);
    }
  });

  it("has a key on both systems for every entry, and a command entry for each command of a key", () => {
    expect(DEFAULT_KEYS.filter((found) => !found.windows || !found.mac)).toEqual([]);
  });

  it.each([["Windows", false], ["macOS", true]])("gives the three modes of the file list T, O and L in the whole window on %s, beside the left-hand layout without a clash", (_, mac) => {
    const places = (stroke: string, command: string) => DEFAULT_KEYS.filter((found) => found.command === command && keyFor(found, mac) === stroke).map((found) => found.place);
    expect([places("T", "toggle-tree"), places("O", "show-openspec"), places("L", "show-all-files")]).toEqual([["window"], ["window"], ["window"]]);
    expect(keyMapProblems(layoutKeys("left-hand"), new Set(COMMANDS.map((command) => command.id)), mac)).toEqual([]);
  });

  it.each([["Windows", false], ["macOS", true]])("fits a picture to the width by 2 in the diff on %s, in both layouts without a clash", (_, mac) => {
    for (const layout of KEY_LAYOUTS) {
      const keys = layoutKeys(layout.id);
      expect(keys.filter((found) => found.command === "zoom-width").map((found) => [keyFor(found, mac), found.place])).toEqual([["2", "diff"]]);
      expect(keyMapProblems(keys, new Set(COMMANDS.map((command) => command.id)), mac)).toEqual([]);
    }
  });

  it("leaves out an entry of the key file that gives one of these letters to another command of the whole window", () => {
    const commands = new Map(COMMANDS.map((command) => [command.id, command.places]));
    const { entries, faults } = withUserKeys(DEFAULT_KEYS, [{ command: "fetch", keys: ["T"] }], commands, false);
    expect(faults).toEqual(["fetch: T is already the key of toggle-tree."]);
    expect(entries.find((found) => found.command === "fetch")?.windows).toBe("Mod+G F");
  });

  it("sends nothing to a remote on a single stroke", () => {
    const pushes = DEFAULT_KEYS.filter((found) => found.command === "push");
    expect(pushes.map((found) => kindOf(found.windows))).toEqual(["series"]);
  });

  it("has the git series with its six second keys", () => {
    expect(seriesOf(DEFAULT_KEYS, "Mod+G", false).map((found) => `${found.second} ${found.command}`)).toEqual(["F fetch", "D pull", "P push", "B create-branch", "H stash", "U pop"]);
  });
});

describe("the check of a key map", () => {
  const problems = (...entries: KeyEntry[]) => keyMapProblems(entries, ids, false);

  it("names a key that two commands of one place have, also a panel's and the whole window's, and Ctrl that is Mod on Windows", () => {
    expect(problems(entry("fetch", "Mod+K"), entry("pull", "Mod+K"))).toEqual(["pull (Mod+K, window): fetch has the same key."]);
    expect(problems(entry("fetch", "Mod+K"), entry("next-file", "Mod+K", "diff"))).toHaveLength(1);
    expect(problems(entry("next", "Ctrl+Tab"), entry("fetch", "Mod+Tab"))).toHaveLength(1);
    expect(keyMapProblems([entry("next", "Ctrl+Tab"), entry("fetch", "Mod+Tab")], ids, true)).toEqual([]);
    expect(problems(entry("fetch", "Mod+G F"), entry("pull", "Mod+G"))).toHaveLength(1);
    expect(problems(entry("fetch", "F", "diff"), entry("pull", "F", "fileList"))).toEqual([]);
    expect(problems(entry("end", "Escape", "graph"), entry("close-diff", "Escape"))).toEqual([]);
  });

  it("lets the window have a single key, also as a leader, and names one of the commit message, where the user types", () => {
    expect(problems(entry("panel-files", "D"), entry("fetch", "G F"), entry("pull", "G D"), entry("push", "Shift+G P"))).toEqual([]);
    expect(problems(entry("draft", "Shift+D", "commitMessage"))).toEqual(["draft (Shift+D, commitMessage): a single key would run where the user types."]);
    expect(problems(entry("draft", "G D", "commitMessage"))).toHaveLength(1);
    expect(problems(entry("fetch", "F5"), entry("close-diff", "Escape"), entry("open-menu", "Shift+F10"))).toEqual([]);
  });

  it("lets a panel have a single key of the window for itself, and names two window commands with one, also as a leader", () => {
    expect(problems(entry("panel-files", "F"), entry("whole-file", "F", "diff"))).toEqual([]);
    expect(problems(entry("fetch", "G F"), entry("toggle-tree", "G", "fileList"))).toEqual([]);
    expect(problems(entry("fetch", "F"), entry("pull", "F"))).toEqual(["pull (F, window): fetch has the same key."]);
    expect(problems(entry("fetch", "G F"), entry("pull", "G"))).toEqual(["pull (G, window): fetch has the same key."]);
  });

  it("names a function key or the menu key that a panel and the window both have, and not Escape", () => {
    for (const key of ["F6", "Shift+F10", "Menu"]) expect(problems(entry("panel-next", key), entry("next-file", key, "fileList"))).toEqual([`next-file (${key}, fileList): panel-next has the same key.`]);
    expect(problems(entry("close-diff", "Escape"), entry("go-back", "Escape", "diff"))).toEqual([]);
  });

  it("names one second key that two series of one place have, also after a single leader", () => {
    expect(problems(entry("fetch", "X S"), entry("stage-cursor", "X S", "fileList"))).toEqual(["stage-cursor (X S, fileList): fetch has the same key."]);
    expect(problems(entry("fetch", "G P"), entry("toggle-tree", "G", "fileList"), entry("stage-cursor", "G S", "diff"))).toEqual([]);
  });

  it("gives a file one key in the list and in the diff, a part of it the same with Shift, and scrolls by Shift with the step keys", () => {
    const keys = (command: string) => DEFAULT_KEYS.filter((item) => item.command === command).map((item) => `${item.place} ${item.windows}`);
    expect(keys("stage-cursor")).toEqual(["fileList Space", "diff Space"]);
    expect(keys("stage-change")).toEqual(["diff Shift+Space"]);
    expect(keys("scroll-down")).toEqual(["fileList Mod+Shift+Down", "diff Mod+Shift+Down"]);
    expect(keys("scroll-up")).toEqual(["fileList Mod+Shift+Up", "diff Mod+Shift+Up"]);
  });

  it("names a key of the window that moves in lists or between controls", () => {
    for (const key of ["Down", "Shift+Up", "Home", "PageDown", "Tab", "Shift+Tab", "Down P"]) {
      expect(problems(entry("fetch", key))).toEqual([`fetch (${key}, window): the key moves in lists and between controls.`]);
    }
  });

  it("names an id that is no command and a series whose second stroke has a modifier", () => {
    expect(problems(entry("nothing", "Mod+K"))).toEqual(["nothing (Mod+K, window): there is no such command."]);
    expect(problems(entry("fetch", "Mod+G Shift+F"))).toEqual(["fetch (Mod+G Shift+F, window): a series is a leader and then one key."]);
  });
});

describe("the lookup", () => {
  it("finds a main-modifier key with Ctrl on Windows and with Cmd on a Mac, never with the other one", () => {
    const ctrl = press("p", "KeyP", { ctrlKey: true });
    const meta = press("p", "KeyP", { metaKey: true });
    expect([commandsOf(strokeOf(ctrl, false), false), commandsOf(strokeOf(meta, false), false)]).toEqual([["command-panel"], []]);
    expect([commandsOf(strokeOf(meta, true), true), commandsOf(strokeOf(ctrl, true), true)]).toEqual([["command-panel"], []]);
  });

  it("finds the tab keys with Ctrl on both systems", () => {
    for (const mac of [false, true]) {
      expect(commandsOf(strokeOf(press("Tab", "Tab", { ctrlKey: true }), mac), mac)).toEqual(["next"]);
      expect(commandsOf(strokeOf(press("Tab", "Tab", { ctrlKey: true, shiftKey: true }), mac), mac)).toEqual(["previous"]);
      expect(commandsOf(strokeOf(press("PageUp", "PageUp", { ctrlKey: true, shiftKey: true }), mac), mac)).toEqual(["move-tab-left"]);
    }
  });

  it("finds a letter by the physical key in any layout", () => {
    expect(commandsOf(strokeOf(press("з", "KeyP", { ctrlKey: true }), false), false)).toEqual(["command-panel"]);
  });

  it("takes a modifier that was not asked for as another key", () => {
    expect(commandsOf(strokeOf(press("p", "KeyP", { ctrlKey: true, altKey: true }), false), false)).toEqual([]);
    expect(commandsOf(strokeOf(press("P", "KeyP", { ctrlKey: true, shiftKey: true }), false), false)).toEqual([]);
  });

  it("goes to a panel by Alt with a digit on Windows and Cmd with it on a Mac, by the physical key and not by the number pad", () => {
    const press = (key: string, code: string, held: object) => ({ key, code, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...held });
    const panels = ["panel-sidebar", "panel-main", "panel-files", "panel-message"];
    // A layout that types another sign on the key of a digit.
    const of = (mac: boolean, held: object) => ["&", "é", '"', "'"].map((key, at) => commandsOf(strokeOf(press(key, `Digit${at + 1}`, held), mac), mac));
    expect(of(false, { altKey: true })).toEqual(panels.map((panel) => [panel]));
    expect(of(true, { metaKey: true })).toEqual(panels.map((panel) => [panel]));
    expect(of(false, { ctrlKey: true })).toEqual([[], [], [], []]);
    // Alt with the number pad types a character by its number.
    expect(commandsOf(strokeOf(press("1", "Numpad1", { altKey: true }), false), false)).toEqual([]);
    expect([keyText("Alt+1", false), keyText("Mod+1", true)]).toEqual(["Alt+1", "Command+1"]);
  });

  it("gives the panel's entry before the window's", () => {
    expect(lookup(DEFAULT_KEYS, "Escape", ["graph", "window"], false).map((found) => found.command)).toEqual(["end", "close-diff"]);
  });

  it("has a Mac key of its own where the system takes the Windows one", () => {
    expect(commandsOf("Mod+`", false)).toEqual(["go-uncommitted"]);
    expect(commandsOf("Mod+0", true)).toEqual(["go-uncommitted"]);
    expect(lookup(DEFAULT_KEYS, "Ctrl+Space", ["fileList"], true).map((found) => found.command)).toEqual(["mark-file"]);
    expect(lookup(DEFAULT_KEYS, "Backspace", ["fileList"], true).map((found) => found.command)).toEqual(["discard-cursor"]);
  });

  it("writes a key in words with the names of the system", () => {
    expect([keyText("Mod+Shift+Enter", false), keyText("Mod+P", true), keyText("Alt+Down", true), keyText("Mod+G F", false)]).toEqual(["Ctrl+Shift+Enter", "Command+P", "Option+Down", "Ctrl+G F"]);
  });
});

describe("the user's keys over the defaults", () => {
  const commands = new Map(COMMANDS.map((command) => [command.id, command.places]));
  const read = (user: Record<string, string[]>, mac = false) =>
    withUserKeys(DEFAULT_KEYS, Object.entries(user).map(([command, keys]) => ({ command, keys })), commands, mac);
  const keysOf = (entries: readonly KeyEntry[], command: string, mac = false) => [...new Set(entries.filter((found) => found.command === command).map((found) => keyFor(found, mac)))];

  it("replaces a command's keys in every place it has them, and an empty key removes them", () => {
    const { entries, faults } = read({ fetch: ["ctrl+shift+f"], "go-back": ["Backspace"], pop: [], "continue-operation": ["Mod+Alt+C"] });
    expect(faults).toEqual([]);
    expect(keysOf(entries, "fetch")).toEqual(["Mod+Shift+F"]);
    expect(entries.filter((found) => found.command === "go-back").map((found) => `${found.place} ${found.windows}`)).toEqual(["fileList Backspace", "diff Backspace"]);
    expect(keysOf(entries, "pop")).toEqual([]);
    expect(keysOf(entries, "continue-operation")).toEqual(["Mod+Alt+C"]);
    expect(keysOf(entries, "push")).toEqual(["Mod+G P"]);
    expect(keyMapProblems(entries, ids, false)).toEqual([]);
  });

  it("leaves out an unknown command and a key that cannot be read, and applies the rest", () => {
    const { entries, faults } = read({ fetsh: ["Mod+K"], pull: ["Mod+Qq"], push: ["Mod+K"] });
    expect(faults).toEqual(["fetsh: there is no such command.", 'pull: "Mod+Qq" is not a key that can be read.']);
    expect(keysOf(entries, "pull")).toEqual(["Mod+G D"]);
    expect(keysOf(entries, "push")).toEqual(["Mod+K"]);
  });

  it("leaves out a key that another command of the same place has, and a single key where the user types", () => {
    const { entries, faults } = read({ fetch: ["Mod+P"], draft: ["F"] });
    expect(faults).toEqual(["draft: F cannot be used, because a single key would run where the user types.", "fetch: Mod+P is already the key of command-panel."]);
    expect(keysOf(entries, "fetch")).toEqual(["Mod+G F"]);
  });

  it("lets two commands swap their keys, and takes the first of two that want one key", () => {
    const swapped = read({ open: ["Mod+P"], "command-panel": ["Mod+O"] });
    expect(swapped.faults).toEqual([]);
    expect(keysOf(swapped.entries, "open")).toEqual(["Mod+P"]);
    const twice = read({ fetch: ["Mod+K"], pull: ["Mod+K"] });
    expect(twice.faults).toEqual(["pull: Mod+K is already the key of fetch."]);
  });

  it("gives a command its default back when the entry that took its key falls away", () => {
    // Pull's entry clashes, so pull keeps Mod+G D, which fetch's entry then cannot have.
    const { entries, faults } = read({ fetch: ["Mod+G D"], pull: ["Mod+P"] });
    expect(faults).toEqual(["pull: Mod+P is already the key of command-panel.", "fetch: Mod+G D is already the key of pull."]);
    expect(keysOf(entries, "fetch")).toEqual(["Mod+G F"]);
  });

  it("names the plus of the number pad, which the map could not write by its character, and reads it from a key file", () => {
    const event = { key: "+", code: "NumpadAdd", ctrlKey: false, metaKey: false, altKey: false, shiftKey: false };
    expect([strokeOf(event, false), readKey("numpadadd", false), keyText("NumpadAdd", false)]).toEqual(["NumpadAdd", "NumpadAdd", "Num +"]);
    expect(DEFAULT_KEYS.filter((entry) => entry.command === "zoom-in").map((entry) => entry.windows)).toEqual(["=", "Shift+=", "NumpadAdd"]);
  });

  it("names a punctuation key by its place, so a key with Shift works as it is written", () => {
    const { entries, faults } = read({ find: ["Mod+Shift+,"] });
    expect(faults).toEqual([]);
    const struck = strokeOf({ key: "<", code: "Comma", ctrlKey: true, metaKey: false, altKey: false, shiftKey: true }, false);
    expect(lookup(entries, struck, ["window"], false).map((found) => found.command)).toEqual(["find"]);
    expect(read({ find: ["Mod+Shift+<"] }).faults).toEqual(['find: "Mod+Shift+<" is not a key that can be read.']);
  });

  it("takes single keys for the window and for series, beside the default ones", () => {
    const { entries, faults } = read({ "panel-files": ["D", "Alt+3"], fetch: ["G F", "Mod+G F"], "next-file": ["E"] });
    expect(faults).toEqual([]);
    expect(keysOf(entries, "panel-files")).toEqual(["D", "Alt+3"]);
    expect(keysOf(entries, "fetch")).toEqual(["G F", "Mod+G F"]);
  });

  it("leaves out a movement key in a panel that moves by it", () => {
    const { entries, faults } = read({ "next-file": ["Down"], "previous-file": ["Home"], "go-in": ["Shift+PageDown"] });
    expect(faults).toEqual([
      "next-file: Down cannot be used, because the key moves in that panel.",
      "previous-file: Home cannot be used, because the key moves in that panel.",
      "go-in: Shift+PageDown cannot be used, because the key moves in that panel.",
    ]);
    expect(keysOf(entries, "next-file")).toEqual(["Alt+Down"]);
  });

  it("takes a name that every object has for no key", () => {
    const { faults } = read({ fetch: ["Mod+constructor"], pull: ["constructor+K"], push: ["Mod+__proto__"] });
    expect(faults).toEqual(['fetch: "Mod+constructor" is not a key that can be read.', 'pull: "constructor+K" is not a key that can be read.', 'push: "Mod+__proto__" is not a key that can be read.']);
  });

  it("reads the names of a Mac on a Mac only", () => {
    expect([readKey("Cmd+Option+x", true), readKey("Cmd+x", false), readKey("ctrl+x", false), readKey("Ctrl+x", true), readKey("mod+g p", false)]).toEqual(["Mod+Alt+X", null, "Mod+X", "Ctrl+X", "Mod+G P"]);
  });

  const signs = (key: string, mac: boolean) => keyParts(key, mac).map((stroke) => stroke.map((cap) => cap.sign));

  it("gives a keycap to each key of a stroke, with a sign for the keys that have a common one and words for the rest", () => {
    expect(signs("Mod+Shift+Enter", false)).toEqual([["Ctrl", "⇧", "↵"]]);
    expect(signs("Alt+Shift+Tab", false)).toEqual([["Alt", "⇧", "⇥"]]);
    expect(["Backspace", "Delete", "Up", "Down", "Left", "Right"].flatMap((key) => signs(key, false)[0])).toEqual(["⌫", "⌦", "↑", "↓", "←", "→"]);
    expect(["Escape", "Space", "F6", "PageUp", "PageDown", "Home", "End", "`"].flatMap((key) => signs(key, false)[0])).toEqual(["Esc", "Space", "F6", "PageUp", "PageDown", "Home", "End", "`"]);
    expect(keyParts("Shift+Enter", false)).toEqual([[{ sign: "⇧", word: "Shift" }, { sign: "↵", word: "Enter" }]]);
  });

  it("keeps the two strokes of a series apart", () => {
    expect(signs("Mod+G F", false)).toEqual([["Ctrl", "G"], ["F"]]);
    expect(signs("G P", true)).toEqual([["G"], ["P"]]);
  });

  it("writes Mac signs for the modifiers in the order of a Mac, and names them by their words", () => {
    expect(signs("Mod+Shift+S", true)).toEqual([["⇧", "⌘", "S"]]);
    expect(signs("Ctrl+Alt+Shift+Tab", true)).toEqual([["⌃", "⌥", "⇧", "⇥"]]);
    expect([keyText("Mod+Shift+S", true), keyText("Ctrl+Shift+Tab", true), keyText("Shift+Escape", false)]).toEqual(["Shift+Command+S", "Control+Shift+Tab", "Shift+Esc"]);
  });
});

describe("the built-in layouts", () => {
  const commands = new Map(COMMANDS.map((command) => [command.id, command.places]));
  const keysOf = (entries: readonly KeyEntry[], command: string, mac: boolean) => [...new Set(entries.filter((found) => found.command === command).map((found) => keyFor(found, mac)))];

  it.each([["Windows", false], ["macOS", true]])("have no fault on %s, and name only commands that have a default key", (_, mac) => {
    for (const layout of KEY_LAYOUTS) {
      expect([layout.id, keyMapProblems(layoutKeys(layout.id), ids, mac)]).toEqual([layout.id, []]);
      for (const command of Object.keys(layout.keys)) expect(keysOf(DEFAULT_KEYS, command, mac)).not.toEqual([]);
    }
  });

  it.each([["Windows", false], ["macOS", true]])("puts the key of the left hand before the default keys of the command on %s", (_, mac) => {
    const entries = layoutKeys("left-hand");
    expect(keysOf(entries, "next-change", mac)).toEqual(["S", "Mod+Down"]);
    expect(keysOf(entries, "panel-main", mac)).toEqual(["A", mac ? "Mod+2" : "Alt+2"]);
    expect(entries.filter((found) => found.command === "previous-change").map((found) => `${found.place} ${found.windows}`)).toEqual(["fileList W", "fileList Mod+Up", "diff W", "diff Mod+Up"]);
  });

  it.each([["Windows", false], ["macOS", true]])("takes the user's key file over a layout on %s, and leaves out a key that the layout gave another command", (_, mac) => {
    const { entries, faults } = withUserKeys(layoutKeys("left-hand"), [{ command: "next-change", keys: ["X"] }, { command: "find", keys: ["A"] }], commands, mac);
    expect(keysOf(entries, "next-change", mac)).toEqual(["X"]);
    expect(keysOf(entries, "previous-change", mac)).toEqual(["W", "Mod+Up"]);
    expect(keysOf(entries, "find", mac)).toEqual(["Mod+F"]);
    expect(faults).toEqual(["find: A is already the key of panel-main."]);
  });

  it("gives the default keys for a layout that this build does not know", () => {
    expect(layoutKeys("from-a-newer-build")).toEqual(DEFAULT_KEYS);
  });
});
