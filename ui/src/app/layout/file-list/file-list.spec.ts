import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { FileGroup } from "../../state/with-changes";
import { FILE_ROW_HEIGHT } from "./file-rows";
import { FileList } from "./file-list";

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
