import { Component, NO_ERRORS_SCHEMA, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { BadgeRoom } from "./badge-room";

/** The badge in its own block inside a row, as the file list has it. */
@Component({
  imports: [BadgeRoom],
  schemas: [NO_ERRORS_SCHEMA],
  template: `<div class="row"><span class="actions"><button>@if (shown()) {<app-key-hint appBadgeRoom />}</button></span></div>`,
})
class Row {
  readonly shown = signal(true);
}

describe("BadgeRoom", () => {
  afterEach(() => vi.unstubAllGlobals());

  // jsdom has no layout, so the widths are given: a row of 400 px with 8 px of right padding, so buttons of 192 px end at its middle.
  // A crowded row's badge is out of the flow, so the buttons are narrower by it then.
  it.each([
    ["hides the badges when the buttons end 5 px right of the middle", 187, true],
    ["keeps the badges when the buttons end 6 px right of the middle", 186, false],
  ])("%s, and measures the same again", (_, width, crowded) => {
    const measures: (() => void)[] = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(measure: () => void) {
          measures.push(measure);
        }
        observe(): void {}
        disconnect(): void {}
      },
    );
    const fixture = TestBed.createComponent(Row);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const row = page.querySelector<HTMLElement>(".row")!;
    const badge = 20;
    row.style.paddingRight = "8px";
    Object.defineProperty(row, "clientWidth", { value: 400 });
    Object.defineProperty(page.querySelector(".actions")!, "offsetWidth", {
      get: () => (row.classList.contains("crowded") ? width - badge : width),
    });
    Object.defineProperty(page.querySelector("app-key-hint")!, "offsetWidth", { value: badge });

    for (let run = 0; run < 2; run++) {
      measures[0]();
      expect(row.classList.contains("crowded")).toBe(crowded);
    }
  });

  it("observes the badge and its row, so that a new width alone measures again, and releases both", () => {
    const observers: Set<Element>[] = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        private readonly observed = new Set<Element>();
        constructor() {
          observers.push(this.observed);
        }
        observe(element: Element): void {
          this.observed.add(element);
        }
        disconnect(): void {
          this.observed.clear();
        }
      },
    );
    const fixture = TestBed.createComponent(Row);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;

    expect(observers.map((observed) => [...observed])).toEqual([[page.querySelector("app-key-hint"), page.querySelector(".row")]]);

    fixture.componentInstance.shown.set(false);
    fixture.detectChanges();
    expect(observers.map((observed) => observed.size)).toEqual([0]);
  });
});
