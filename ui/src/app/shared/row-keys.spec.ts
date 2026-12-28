import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectionStrategy, Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { RowKeys } from "./row-keys";

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RowKeys],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <header appRowKeys="button:not(.close)">
      <app-tab><button role="tab" aria-selected="false">one</button><app-agent-mark tabindex="0">mark</app-agent-mark><button class="close">x</button></app-tab>
      <app-tab><button role="tab" aria-selected="true">two</button><button class="close">x</button></app-tab>
      <button>open</button>
      <input aria-label="name" />
    </header>
  `,
})
class Bar {}

async function setup() {
  const fixture = TestBed.createComponent(Bar);
  document.body.append(fixture.nativeElement);
  fixture.detectChanges();
  await fixture.whenStable();
  const element = fixture.nativeElement as HTMLElement;
  const stops = () => Array.from(element.querySelectorAll<HTMLElement>("button, app-agent-mark")).filter((control) => control.tabIndex === 0).map((control) => control.textContent);
  const press = (key: string) => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
    document.activeElement!.dispatchEvent(event);
    return document.activeElement!.textContent;
  };
  return { element, stops, press, tabs: element.querySelectorAll<HTMLElement>('[role="tab"]') };
}

describe("a row of controls", () => {
  afterEach(() => (document.body.innerHTML = ""));

  it("is one Tab stop, the chosen control at first and then the one that had the focus", async () => {
    const { stops, tabs, press } = await setup();
    expect(stops()).toEqual(["two"]);
    tabs[1].focus();
    press("ArrowRight");
    expect(stops()).toEqual(["open"]);
  });

  it("moves with Left, Right, Home and End, around the ends, past what is not a step", async () => {
    const { tabs, press } = await setup();
    tabs[0].focus();
    expect(["ArrowRight", "ArrowRight", "ArrowRight", "ArrowLeft", "Home", "End"].map(press)).toEqual(["two", "open", "one", "open", "one", "open"]);
  });

  it("reaches the agent's badge of a tab with Down, and leaves it with Up or along the row", async () => {
    const { tabs, press } = await setup();
    tabs[0].focus();
    expect(["ArrowDown", "ArrowUp", "ArrowDown", "ArrowRight"].map(press)).toEqual(["mark", "one", "mark", "two"]);
  });

  it("leaves the arrows of a field in the row to the field", async () => {
    const { element } = await setup();
    const input = element.querySelector("input")!;
    input.focus();
    const event = new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true });
    input.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });
});
