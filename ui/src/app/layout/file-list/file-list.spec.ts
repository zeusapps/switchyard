import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { Panels } from "../keyboard/panels";
import { FileGroup } from "../../state/with-changes";
import { FILE_ROW_HEIGHT } from "./file-rows";
import { FileList, SHOW_PAUSE } from "./file-list";

const file = (path: string) => ({ status: "modified", path, oldPath: null, oldMode: "", newMode: "", oldBlob: "", newBlob: "", added: 1, removed: 0, isBinary: false, untracked: false, conflicted: false });
const group = (id: "unstaged" | "staged", count: number) => ({
  id,
  title: id === "unstaged" ? "Unstaged" : "Staged",
  target: { kind: id },
  files: Array.from({ length: count }, (_, index) => file(`${id}/f${index}.txt`)),
  added: count,
  removed: 0,
}) as unknown as FileGroup;

interface Inside {
  scrollOffset: ReturnType<typeof signal<number>>;
  sticky(): { row: unknown; push: number } | null;
}

describe("FileList pinned header", () => {
  it("gives the same value while the scroll stays inside a group, so a scroll frame refreshes no rows", () => {
    TestBed.overrideTemplate(FileList, "");
    const fixture = TestBed.createComponent(FileList);
    fixture.componentRef.setInput("groups", [group("unstaged", 50), group("staged", 5)]);
    fixture.detectChanges();
    const inside = fixture.componentInstance as unknown as Inside;

    inside.scrollOffset.set(5 * FILE_ROW_HEIGHT);
    const first = inside.sticky();
    expect(first?.push).toBe(0);
    inside.scrollOffset.set(9 * FILE_ROW_HEIGHT + 3);
    expect(inside.sticky()).toBe(first);

    // At the next header the push changes, and then so does the value.
    inside.scrollOffset.set(51 * FILE_ROW_HEIGHT - 10);
    expect(inside.sticky()).not.toBe(first);
    expect(inside.sticky()?.push).toBe(16);
  });
});

describe("FileList Discard all", () => {
  interface Runs {
    runDiscardAll(event: Event, row: unknown): void;
    runGroup(event: Event, row: unknown): void;
  }

  const headerOf = (id: "unstaged" | "staged", count: number) => ({ type: "group", key: `group:${id}`, group: id, title: id, count, added: count, removed: 0 });

  it("asks the details panel to discard every file of the unstaged group, as one request that has its own question", () => {
    TestBed.overrideTemplate(FileList, "");
    const fixture = TestBed.createComponent(FileList);
    fixture.componentRef.setInput("groups", [group("unstaged", 3), group("staged", 2)]);
    fixture.detectChanges();
    const requests: { action: string; files: { path: string; group: string }[]; all?: boolean }[] = [];
    fixture.componentInstance.act.subscribe((request) => requests.push(request));
    const inside = fixture.componentInstance as unknown as Runs;
    const event = { stopPropagation: () => undefined } as Event;

    inside.runDiscardAll(event, headerOf("unstaged", 3));
    inside.runDiscardAll(event, headerOf("staged", 2));

    expect(requests).toHaveLength(1);
    expect(requests[0].action).toBe("discard");
    expect(requests[0].all).toBe(true);
    expect(requests[0].files.map((entry) => entry.path)).toEqual(["unstaged/f0.txt", "unstaged/f1.txt", "unstaged/f2.txt"]);
    expect(requests[0].files.every((entry) => entry.group === "unstaged")).toBe(true);
  });
});

describe("FileList arrows", () => {
  interface Keyboard {
    keydown(event: KeyboardEvent): void;
    pick(row: unknown): void;
    rows(): { type: string; key: string; path?: string }[];
    cursorKey: ReturnType<typeof signal<string | null>>;
    marked(): readonly string[];
  }

  function list(mode: "path" | "tree" = "path", count = 6) {
    vi.useFakeTimers();
    TestBed.overrideTemplate(FileList, "");
    const fixture = TestBed.createComponent(FileList);
    fixture.componentRef.setInput("groups", [group("unstaged", count)]);
    fixture.componentRef.setInput("mode", mode);
    fixture.detectChanges();
    const shown: string[] = [];
    const folders: unknown[] = [];
    fixture.componentInstance.choose.subscribe((chosen) => shown.push(chosen.path));
    fixture.componentInstance.folderToggle.subscribe((change) => folders.push(change));
    const inside = fixture.componentInstance as unknown as Keyboard;
    const press = (key: string, options: KeyboardEventInit = {}) => {
      const event = new KeyboardEvent("keydown", { key, cancelable: true, ...options });
      inside.keydown(event);
      return event.defaultPrevented;
    };
    return { fixture, inside, shown, folders, press };
  }

  afterEach(() => vi.useRealTimers());

  it("shows the file that Home, End and the page keys reach, by the same pause", () => {
    const { shown, press } = list();
    for (const key of ["End", "Home", "PageDown", "PageUp"]) press(key);
    vi.advanceTimersByTime(SHOW_PAUSE - 1);
    expect(shown).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(shown).toEqual(["unstaged/f0.txt"]);
    for (const [key, path] of [["End", "unstaged/f5.txt"], ["PageUp", "unstaged/f4.txt"]]) {
      press(key);
      vi.advanceTimersByTime(SHOW_PAUSE);
      expect(shown.at(-1)).toBe(path);
    }
  });

  it("keeps the cursor where the arrows are when the file it asked for is chosen only after the next arrow", () => {
    const { fixture, inside, shown, press } = list();
    press("ArrowDown");
    vi.advanceTimersByTime(SHOW_PAUSE);
    press("ArrowDown");
    fixture.componentRef.setInput("chosen", { group: "unstaged", path: "unstaged/f1.txt" });
    fixture.detectChanges();
    expect(inside.cursorKey()).toBe("unstaged:file:unstaged/f2.txt");
    vi.advanceTimersByTime(SHOW_PAUSE);
    expect(shown).toEqual(["unstaged/f1.txt", "unstaged/f2.txt"]);
  });

  it("leaves Space to the key map", () => {
    const { press, shown } = list();
    expect(press(" ")).toBe(false);
    expect(shown).toEqual([]);
  });

  it("shows the file that an arrow reaches, after a short pause", () => {
    const { shown, press } = list();
    press("ArrowDown");
    vi.advanceTimersByTime(SHOW_PAUSE - 1);
    expect(shown).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(shown).toEqual(["unstaged/f1.txt"]);
  });

  it("reads none of the files that a held arrow passes, only the one where it stops", () => {
    const { shown, press } = list();
    for (let step = 0; step < 4; step++) {
      press("ArrowDown", { repeat: step > 0 });
      vi.advanceTimersByTime(30);
    }
    vi.advanceTimersByTime(SHOW_PAUSE);
    expect(shown).toEqual(["unstaged/f4.txt"]);
  });

  it("only marks with Shift and an arrow", () => {
    const { shown, press, inside } = list();
    press("ArrowDown");
    press("ArrowDown", { shiftKey: true });
    vi.advanceTimersByTime(SHOW_PAUSE * 2);
    expect(shown).toEqual([]);
    expect(inside.marked()).toHaveLength(2);
  });

  it("opens and closes no folder and shows nothing when an arrow reaches one", () => {
    const { shown, folders, press, inside } = list("tree");
    inside.cursorKey.set(inside.rows().find((row) => row.type === "file")!.key);
    press("ArrowUp");
    vi.advanceTimersByTime(SHOW_PAUSE * 2);
    expect([shown, folders]).toEqual([[], []]);
    expect(inside.rows().find((row) => row.key === inside.cursorKey())!.type).toBe("folder");
  });

  it("drops the file that waits to be shown when a row is chosen or the list changes", () => {
    const { fixture, shown, press } = list();
    press("ArrowDown");
    fixture.componentRef.setInput("listId", "other");
    fixture.detectChanges();
    vi.advanceTimersByTime(SHOW_PAUSE * 2);
    expect(shown).toEqual([]);
  });

  it("keeps the cursor on its file when the list turns into a tree and back", () => {
    const { fixture, press } = list("path");
    const panels = TestBed.inject(Panels);
    press("ArrowDown");
    const at = () => (panels.list()!.cursorFile()?.path ?? null);
    const before = at();
    panels.list()!.hold();
    fixture.componentRef.setInput("mode", "tree");
    fixture.detectChanges();
    expect(at()).toBe(before);
    fixture.componentRef.setInput("mode", "path");
    fixture.detectChanges();
    expect(at()).toBe(before);
  });

  it("moves the cursor with the file that is chosen elsewhere, as a step in the diff does", () => {
    const { fixture, inside } = list();
    fixture.componentRef.setInput("chosen", { group: "unstaged", path: "unstaged/f3.txt" });
    fixture.detectChanges();
    expect(inside.cursorKey()).toBe("unstaged:file:unstaged/f3.txt");
  });

  it("leaves Enter, Right and Left on a file to the key map, and takes them on a folder of the tree", () => {
    const { press, inside, folders } = list("tree");
    const rows = inside.rows();
    inside.cursorKey.set(rows.find((row) => row.type === "file")!.key);
    expect([press("Enter"), press("ArrowRight")]).toEqual([false, false]);
    // Inside a folder, Left first reaches the folder.
    expect(press("ArrowLeft")).toBe(true);
    expect(inside.rows().find((row) => row.key === inside.cursorKey())!.type).toBe("folder");
    expect(press("ArrowLeft")).toBe(true);
    expect(folders).toHaveLength(1);
  });

  it("leaves Right and Left of a flat list to the key map", () => {
    const { press } = list();
    expect([press("ArrowRight"), press("ArrowLeft"), press("Enter")]).toEqual([false, false, false]);
  });
});

describe("FileList cursor after a write", () => {
  interface Writes {
    cursorKey: ReturnType<typeof signal<string | null>>;
    marked: ReturnType<typeof signal<readonly string[]>>;
    cursorTarget(): { kind: string; group?: string; files?: { path: string }[] } | null;
    hold(chosenOnly?: boolean): void;
    leaving(action: string, files: readonly { path: string; group: string }[]): void;
    wrote(files: readonly { path: string; group: string }[]): void;
    stayed(files: readonly { path: string; group: string }[]): void;
    keydown(event: KeyboardEvent): void;
    cursor(): number;
  }
  const fileOf = (path: string, group = "unstaged") => ({ path, group }) as never;

  const of = (id: "unstaged" | "staged", names: string[]) => ({ id, title: id, target: { kind: id }, files: names.map(file), added: 0, removed: 0 }) as unknown as FileGroup;
  const groups = (unstaged: string[], staged: string[]) => [of("unstaged", unstaged), ...(staged.length ? [of("staged", staged)] : [])];
  const at = (path: string, group = "unstaged") => `${group}:file:${path}`;

  function list(unstaged: string[], staged: string[] = []) {
    TestBed.overrideTemplate(FileList, "");
    const fixture = TestBed.createComponent(FileList);
    const set = (nextUnstaged: string[], nextStaged: string[]) => {
      fixture.componentRef.setInput("groups", groups(nextUnstaged, nextStaged));
      fixture.detectChanges();
    };
    set(unstaged, staged);
    const shown: string[] = [];
    fixture.componentInstance.choose.subscribe((chosen) => shown.push(`${chosen.group}:${chosen.path}`));
    const inside = fixture.componentInstance as unknown as Writes;
    let asked: { path: string; group: string }[] = [];
    /** A write by a command, which holds the cursor first, or with `byButton` by a button of the list. */
    const write = (action: "stage" | "unstage" | "discard", ...paths: string[]) => {
      inside.hold();
      asked = paths.map((path) => ({ path, group: action === "unstage" ? "staged" : "unstaged" }));
      inside.leaving(action, asked);
    };
    const byButton = (path: string) => {
      asked = [{ path, group: "unstaged" }];
      inside.leaving("stage", asked);
    };
    /** Git's answer to the last write. */
    const wrote = () => inside.wrote(asked);
    const stayed = () => inside.stayed(asked);
    const press = (key: string) => {
      inside.keydown(new KeyboardEvent("keydown", { key, cancelable: true }));
      fixture.detectChanges();
    };
    let reads = 0;
    /** A read of all lists of the tab begins; the answer ends it. As in the store, only the newest one can end. */
    const beginRead = () => {
      fixture.componentRef.setInput("begun", ++reads);
      fixture.detectChanges();
      const serial = reads;
      return () => {
        fixture.componentRef.setInput("read", serial);
        fixture.detectChanges();
      };
    };
    /** All lists of the tab were read once more. */
    const readAgain = () => beginRead()();
    const cursorAt = (path: string, group = "unstaged") => {
      inside.cursorKey.set(at(path, group));
      fixture.detectChanges();
    };
    return { fixture, inside, shown, set, write, byButton, wrote, stayed, press, beginRead, readAgain, cursorAt };
  }

  const written = (inside: Writes) => inside.cursorTarget()!.files!.map((entry) => entry.path);

  it("offers no file to write between the two list reads, after a stage and after an unstage", () => {
    const stage = list(["a"], ["other"]);
    stage.inside.cursorKey.set(at("a"));
    stage.write("stage", "a");
    // Only the unstaged list is read: the cursor's row is gone and the list shows another file under the cursor.
    stage.set([], ["other"]);
    expect(written(stage.inside)).toEqual([]);
    stage.set([], ["a", "other"]);
    expect(written(stage.inside)).toEqual(["a"]);

    TestBed.resetTestingModule();
    const unstage = list(["x", "y"], ["s"]);
    unstage.inside.cursorKey.set(at("s", "staged"));
    unstage.write("unstage", "s");
    // Only the staged list is read.
    unstage.set(["x", "y"], []);
    expect(written(unstage.inside)).toEqual([]);
  });

  it("offers a written file no second time before the lists are read, and again when it stays in its group", () => {
    const { inside, set, write, readAgain, wrote } = list(["a", "b"]);
    inside.cursorKey.set(at("a"));
    write("stage", "a");
    wrote();
    expect(written(inside)).toEqual([]);
    // As a submodule with changes inside does.
    set(["a", "b"], []);
    readAgain();
    expect(written(inside)).toEqual(["a"]);
  });

  it("goes on to the other group when the lists were read and what was written is in neither", () => {
    const { inside, shown, set, write, readAgain, wrote } = list(["a"], ["s"]);
    inside.cursorKey.set(at("a"));
    write("stage", "a");
    wrote();
    set([], ["s"]);
    readAgain();
    expect([inside.cursorKey(), shown]).toEqual([at("s", "staged"), ["staged:s"]]);
  });

  it("keeps no default cursor over a switch of the mode, only one that was put somewhere or the chosen file", () => {
    const { fixture, inside } = list(["b", "dir/a"]);
    inside.hold(true);
    expect(inside.cursorKey()).toBeNull();
    fixture.componentRef.setInput("chosen", { path: "b", group: "unstaged" });
    fixture.detectChanges();
    inside.cursorKey.set(null);
    inside.hold(true);
    expect(inside.cursorKey()).toBe(at("b"));
  });

  it("goes to the next file of the group and shows it, once the file has left", () => {
    const { inside, shown, set, write } = list(["a", "b", "c"]);
    inside.cursorKey.set(at("a"));
    write("stage", "a");
    // A refresh that still has the file moves nothing.
    set(["a", "b", "c"], []);
    expect(shown).toEqual([]);
    set(["b", "c"], ["a"]);
    expect([inside.cursorKey(), shown]).toEqual([at("b"), ["unstaged:b"]]);
  });

  it("goes to the file before when none follows, and past the other marked files", () => {
    const { inside, shown, set, write } = list(["a", "b", "c"]);
    inside.cursorKey.set(at("c"));
    write("discard", "c");
    set(["a", "b"], []);
    expect(shown).toEqual(["unstaged:b"]);

    inside.marked.set([at("a"), at("b")]);
    inside.cursorKey.set(at("b"));
    expect(inside.cursorTarget()!.files!.map((entry) => entry.path)).toEqual(["a", "b"]);
    write("stage", "a", "b");
    set([], ["a", "b"]);
    expect(shown).toEqual(["unstaged:b", "staged:a"]);
  });

  it("goes to the other group when the group is empty, after that list was read", () => {
    const { inside, shown, set, write } = list(["a"]);
    inside.cursorKey.set(at("a"));
    write("stage", "a");
    set([], []);
    expect(shown).toEqual([]);
    set([], ["a"]);
    expect([inside.cursorKey(), shown]).toEqual([at("a", "staged"), ["staged:a"]]);

    // And back by unstaging.
    write("unstage", "a");
    set(["a"], []);
    expect(shown).toEqual(["staged:a", "unstaged:a"]);
  });

  it("stays when the user moved on meanwhile, and when nobody put the cursor anywhere", () => {
    const { inside, shown, set, write } = list(["a", "b", "c"]);
    // A button pressed with the mouse on a list that was never used.
    inside.leaving("stage", [{ path: "a", group: "unstaged" }]);
    set(["b", "c"], ["a"]);
    expect(shown).toEqual([]);
    inside.cursorKey.set(at("b"));
    write("stage", "b");
    inside.cursorKey.set(at("c"));
    set(["c"], ["a", "b"]);
    expect([inside.cursorKey(), shown]).toEqual([at("c"), []]);
  });

  it("says what a write would act on: a file, the staged group, a folder", () => {
    const { inside } = list(["dir/a"], ["s"]);
    inside.cursorKey.set(at("dir/a"));
    expect(inside.cursorTarget()).toMatchObject({ kind: "files", group: "unstaged" });
    inside.cursorKey.set(at("s", "staged"));
    expect(inside.cursorTarget()).toMatchObject({ kind: "files", group: "staged" });
  });

  describe("while a read that began before the write is under way", () => {
    for (const [when, endsFirst] of [["during the write", true], ["after git's answer", false]] as const) {
      it(`writes nothing until the file has left, when that read ends ${when}`, () => {
        const { inside, set, write, beginRead, cursorAt, wrote } = list(["aa", "m", "n"]);
        cursorAt("m");
        const older = beginRead();
        write("stage", "m");
        if (endsFirst) older();
        wrote();
        if (!endsFirst) older();
        expect(written(inside)).toEqual([]);
        const newer = beginRead();
        set(["aa", "n"], ["m"]);
        newer();
        expect([inside.cursorKey(), written(inside)]).toEqual([at("n"), ["n"]]);
      });
    }

    it("writes nothing of the staged group when the file was the last unstaged one and that list is read first", () => {
      const { inside, set, write, beginRead, cursorAt, wrote } = list(["m"], ["s"]);
      cursorAt("m");
      const older = beginRead();
      write("stage", "m");
      older();
      wrote();
      expect(written(inside)).toEqual([]);
      const newer = beginRead();
      set([], ["s"]);
      expect(written(inside)).toEqual([]);
      set([], ["m", "s"]);
      newer();
      expect([inside.cursorKey(), written(inside)]).toEqual([at("m", "staged"), ["m"]]);
    });
  });

  it("goes on from a second written file when the answer of the first write arrives after its stroke", () => {
    const { inside, set, write, beginRead, readAgain, cursorAt } = list(["aa", "m", "n", "o"]);
    cursorAt("m");
    write("stage", "m");
    cursorAt("n");
    write("stage", "n");
    // Git's answer for "m", and a read that does not have the write of "n" yet. Neither ends the wait for "n".
    inside.wrote([fileOf("m")]);
    const read = beginRead();
    set(["aa", "n", "o"], ["m"]);
    read();
    set(["aa", "o"], ["m", "n"]);
    inside.wrote([fileOf("n")]);
    readAgain();
    expect([inside.cursorKey(), written(inside)]).toEqual([at("o"), ["o"]]);
  });

  it("goes on from the written file when the list turns into a tree while git writes", () => {
    const { fixture, inside, set, write, cursorAt, wrote } = list(["aa", "m", "n"]);
    cursorAt("m");
    write("stage", "m");
    wrote();
    fixture.componentRef.setInput("mode", "tree");
    fixture.detectChanges();
    // Git answered and the lists are not read: the file is not written a second time.
    expect([inside.cursorKey(), written(inside)]).toEqual([at("m"), []]);
    set(["aa", "n"], ["m"]);
    expect([inside.cursorKey(), written(inside)]).toEqual([at("n"), ["n"]]);
  });

  it("keeps the cursor when the list turns into a tree after the written file has left and before the other list is read", () => {
    const { fixture, inside, set, write, cursorAt } = list(["m"], ["s"]);
    cursorAt("m");
    write("stage", "m");
    set([], ["s"]);
    fixture.componentRef.setInput("mode", "tree");
    fixture.detectChanges();
    expect([inside.cursorKey(), written(inside)]).toEqual([at("m"), []]);
  });

  it("lets the file be written again when git refuses", () => {
    const { inside, write, cursorAt, stayed } = list(["a", "b"]);
    cursorAt("a");
    write("stage", "a");
    stayed();
    expect(written(inside)).toEqual(["a"]);
  });

  it("blocks only the written file while no read comes, and frees it with the next complete read", () => {
    const { inside, write, readAgain, cursorAt, wrote } = list(["a", "b"]);
    cursorAt("a");
    write("stage", "a");
    wrote();
    expect(written(inside)).toEqual([]);
    cursorAt("b");
    expect(written(inside)).toEqual(["b"]);
    cursorAt("a");
    readAgain();
    expect(written(inside)).toEqual(["a"]);
  });

  it("goes on after a button of the list as after the key, once the file has left", () => {
    const { inside, shown, set, byButton, wrote, readAgain, cursorAt } = list(["a", "b", "c"]);
    cursorAt("a");
    byButton("a");
    expect(written(inside)).toEqual(["a"]);
    wrote();
    // As after a key, the file is not written twice before the lists are read.
    expect(written(inside)).toEqual([]);
    set(["b", "c"], ["a"]);
    readAgain();
    expect([inside.cursorKey(), written(inside), shown]).toEqual([at("b"), ["b"], ["unstaged:b"]]);
  });

  describe("when the cursor's file leaves and no write of the list took it", () => {
    /** No row is drawn as the cursor, no key writes and no file is opened. */
    const nothing = (inside: Writes, shown: string[]) => expect([inside.cursor(), written(inside), shown]).toEqual([-1, [], []]);
    const lands = (inside: Writes, shown: string[], path: string, group = "unstaged") => {
      vi.advanceTimersByTime(SHOW_PAUSE);
      expect([inside.cursorKey(), written(inside), shown.at(-1)]).toEqual([at(path, group), [path], `${group}:${path}`]);
    };
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    for (const [where, taken, rest, down, up] of [["in the middle", "b", ["a", "c"], "c", "a"], ["at the end", "c", ["a", "b"], "b", "b"], ["at the start", "a", ["b", "c"], "b", "b"]] as const) {
      for (const [key, next] of [["ArrowDown", down], ["ArrowUp", up]] as const) {
        it(`goes on from its place by ${key}, for a file ${where}`, () => {
          const { inside, shown, set, press, cursorAt } = list(["a", "b", "c"]);
          cursorAt(taken);
          set([...rest], []);
          nothing(inside, shown);
          press(key);
          lands(inside, shown, next);
        });
      }
    }

    for (const key of ["ArrowDown", "ArrowUp"]) {
      it(`goes to the other group by ${key}, for the only file of a group`, () => {
        const { fixture, inside, shown, press, cursorAt } = list(["a"], ["s", "t"]);
        cursorAt("a");
        // The group of the unstaged files is gone with its last file.
        fixture.componentRef.setInput("groups", [of("staged", ["s", "t"])]);
        fixture.detectChanges();
        nothing(inside, shown);
        press(key);
        lands(inside, shown, "s", "staged");
      });
    }

    it("keeps the place while both lists are empty between their reads", () => {
      const { fixture, inside, shown, press, cursorAt } = list(["a"]);
      cursorAt("a");
      fixture.componentRef.setInput("groups", []);
      fixture.detectChanges();
      fixture.componentRef.setInput("groups", [of("staged", ["a"])]);
      fixture.detectChanges();
      nothing(inside, shown);
      press("ArrowDown");
      lands(inside, shown, "a", "staged");
    });

    it("does not go on when git refused the write of a file that another program took", () => {
      const { inside, shown, set, write, stayed, cursorAt } = list(["a", "b"]);
      cursorAt("a");
      write("stage", "a");
      set(["a", "b"], []);
      stayed();
      set(["b"], []);
      nothing(inside, shown);
    });

    for (const [other, chosenThere] of [["a file chosen there", { group: "unstaged", path: "x" }], ["no file chosen there", null]] as const) {
      it(`keeps the place after another tab with ${other} and back`, () => {
        const { fixture, inside, shown, set, press } = list(["aa", "m", "n"]);
        const tab = (id: string, names: string[], chosen: { group: string; path: string } | null) => {
          fixture.componentRef.setInput("listId", id);
          fixture.componentRef.setInput("chosen", chosen);
          set(names, []);
        };
        const chosen = { group: "unstaged", path: "m" };
        tab("a", ["aa", "m", "n"], chosen);
        tab("b", ["x"], chosenThere);
        // Back: the chosen file is where the cursor is drawn, and nobody moves the cursor before the file leaves.
        tab("a", ["aa", "m", "n"], chosen);
        set(["aa", "n"], []);
        nothing(inside, shown);
        const panels = TestBed.inject(Panels);
        expect(panels.list()!.waits(fileOf("m"))).toBe(true);
        // "Go back" from the diff.
        panels.list()!.toFile();
        nothing(inside, shown);
        press("ArrowDown");
        lands(inside, shown, "n");
      });
    }

    it("keeps no cursor for the chosen file that is gone, and none when the panel keys come back", () => {
      const { fixture, inside, shown, set, cursorAt } = list(["a", "b"]);
      fixture.componentRef.setInput("chosen", { group: "unstaged", path: "a" });
      cursorAt("a");
      set(["b"], []);
      const panels = TestBed.inject(Panels);
      panels.list()!.toFile();
      panels.list()!.hold();
      expect(panels.list()!.cursorFile()).toBeNull();
      nothing(inside, shown);
      expect(panels.list()!.waits(fileOf("a"))).toBe(true);
    });
  });

  it("offers nothing to write while no row shows the cursor, as with its folder closed, and keeps the cursor there", () => {
    const { fixture, inside, cursorAt } = list(["b", "dir/a"]);
    fixture.componentRef.setInput("mode", "tree");
    cursorAt("dir/a");
    fixture.componentRef.setInput("collapsed", ["unstaged:dir"]);
    fixture.detectChanges();
    const panels = TestBed.inject(Panels);
    inside.hold();
    expect([inside.cursorKey(), written(inside)]).toEqual([at("dir/a"), []]);
    // A write of the whole file from the diff asks this.
    expect(panels.list()!.waits({ group: "unstaged", path: "dir/a" } as never)).toBe(true);
  });
});
