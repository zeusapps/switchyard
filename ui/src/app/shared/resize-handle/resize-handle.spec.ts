import { TestBed } from "@angular/core/testing";
import { ResizeHandle } from "./resize-handle";

/** The handle of an area from 180 to 480 pixels; `direction` -1 for a panel on the right. */
function setup({ value = 280, collapsed = false, direction = 1 as 1 | -1, collapsible = true } = {}) {
  const fixture = TestBed.createComponent(ResizeHandle);
  const set = (name: string, input: unknown) => fixture.componentRef.setInput(name, input);
  Object.entries({ label: "Resize", value, min: 180, max: 480, direction, collapsible, collapsed }).forEach(([name, input]) => set(name, input));
  const values: number[] = [];
  const collapses: boolean[] = [];
  const resets: number[] = [];
  fixture.componentInstance.valueChange.subscribe((next) => {
    values.push(next);
    set("value", next);
  });
  fixture.componentInstance.collapsedChange.subscribe((next) => collapses.push(next));
  fixture.componentInstance.reset.subscribe(() => resets.push(1));
  fixture.detectChanges();
  const element = fixture.nativeElement as HTMLElement;
  // jsdom has no pointer capture and no PointerEvent.
  element.setPointerCapture = () => undefined;
  const pointer = (type: string, clientX: number) => {
    element.dispatchEvent(new MouseEvent(type, { clientX, button: 0, bubbles: true }));
    fixture.detectChanges();
  };
  const key = (name: string) => {
    element.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };
  return { element, pointer, key, values, collapses, resets };
}

describe("a drag of the border", () => {
  it("stops at the smallest width, and collapses only more than half of that width past it", () => {
    const { element, pointer, values, collapses } = setup();
    pointer("pointerdown", 280);
    // Half of the smallest width past it: not yet.
    pointer("pointermove", 90);
    expect(values).toEqual([180]);
    expect(element.classList.contains("will-collapse")).toBe(false);
    pointer("pointermove", 89);
    expect(element.classList.contains("will-collapse")).toBe(true);
    pointer("pointermove", 100);
    pointer("pointerup", 100);
    expect(collapses).toEqual([]);
    expect(element.classList.contains("will-collapse")).toBe(false);
  });

  it("collapses when it ends there, with the width of before the drag kept", () => {
    const { pointer, values, collapses } = setup();
    pointer("pointerdown", 280);
    pointer("pointermove", 10);
    expect(collapses).toEqual([]);
    pointer("pointerup", 10);
    expect(collapses).toEqual([true]);
    expect(values).toEqual([180, 280]);
  });

  it("does not collapse an area that cannot be collapsed", () => {
    const { pointer, collapses } = setup({ collapsible: false });
    pointer("pointerdown", 280);
    pointer("pointermove", 0);
    pointer("pointerup", 0);
    expect(collapses).toEqual([]);
  });
});

describe("the edge of a collapsed area", () => {
  it("opens it by a click and by a drag inward, on either side, and not by a drag outward", () => {
    for (const direction of [1, -1] as const) {
      TestBed.resetTestingModule();
      const { element, pointer, values, collapses } = setup({ collapsed: true, direction });
      expect(element.getAttribute("aria-valuetext")).toBe("Collapsed");
      pointer("pointerdown", 500);
      pointer("pointerup", 500);
      pointer("pointerdown", 500);
      pointer("pointermove", 500 + direction * 30);
      pointer("pointerup", 500 + direction * 30);
      pointer("pointerdown", 500);
      pointer("pointerup", 500 - direction * 30);
      expect(collapses).toEqual([false, false]);
      expect(values).toEqual([]);
    }
  });

  it("does not reset the width by a double-click", () => {
    const { element, resets } = setup({ collapsed: true });
    element.dispatchEvent(new MouseEvent("dblclick"));
    expect(resets).toEqual([]);
  });
});

describe("the keys of the handle", () => {
  it("collapse from the smallest width by the key that makes the area smaller, and open by the other", () => {
    for (const [direction, smaller, larger] of [[1, "ArrowLeft", "ArrowRight"], [-1, "ArrowRight", "ArrowLeft"]] as const) {
      TestBed.resetTestingModule();
      const open = setup({ value: 190, direction });
      open.key(smaller);
      expect([open.values, open.collapses]).toEqual([[180], []]);
      open.key(smaller);
      expect(open.collapses).toEqual([true]);

      TestBed.resetTestingModule();
      const closed = setup({ collapsed: true, direction });
      closed.key(smaller);
      expect(closed.collapses).toEqual([]);
      closed.key(larger);
      expect([closed.values, closed.collapses]).toEqual([[], [false]]);
    }
  });
});
