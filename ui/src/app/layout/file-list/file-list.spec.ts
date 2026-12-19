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
