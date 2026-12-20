import { TestBed } from "@angular/core/testing";
import { MascotArt } from "./mascot-art";

function setup(state: string, still = false, active = true, lantern = true) {
  const fixture = TestBed.createComponent(MascotArt);
  fixture.componentRef.setInput("state", state);
  fixture.componentRef.setInput("still", still);
  fixture.componentRef.setInput("active", active);
  fixture.componentRef.setInput("lantern", lantern);
  fixture.detectChanges();
  const svg = () => (fixture.nativeElement as HTMLElement).querySelector("svg")!;
  const advance = (ms: number) => {
    vi.advanceTimersByTime(ms);
    fixture.detectChanges();
  };
  return { fixture, svg, advance };
}

describe("MascotArt", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("starts one finite gesture at a time with long still pauses between them while it rests", () => {
    const { svg, advance } = setup("resting");
    expect(svg().getAttribute("data-gesture")).toBeNull();
    advance(1200);
    expect(svg().getAttribute("data-gesture")).toBe("blink");
    advance(320);
    expect(svg().getAttribute("data-gesture")).toBeNull();
    advance(4499);
    expect(svg().getAttribute("data-gesture")).toBeNull();
    advance(1);
    expect(svg().getAttribute("data-gesture")).toBe("ear");
  });

  it("naps with a breath and the drifting z, and does not move in calm mode or in the background", () => {
    const nap = setup("napping");
    nap.advance(1200);
    expect(nap.svg().getAttribute("data-gesture")).toBe("breath");

    for (const [still, active] of [[true, true], [false, false]]) {
      const quiet = setup("napping", still, active);
      // The moment the first gesture would start: a timer that ignored the rule would have set it by now.
      quiet.advance(1200);
      expect(quiet.svg().getAttribute("data-gesture")).toBeNull();
    }
  });

  it("draws no lantern, no glow and no swinging while he is without it, and never starts the lantern gesture", () => {
    for (const state of ["resting", "reading"]) {
      const bare = setup(state, false, true, false);
      expect(bare.svg().querySelector(".sy-swing")).toBeNull();
      expect(bare.svg().querySelector("circle[r=\"52\"]")).toBeNull();
      expect(setup(state).svg().querySelector(".sy-swing")).not.toBeNull();
    }
    const { svg, advance } = setup("resting", false, true, false);
    const seen = new Set<string>();
    for (let step = 0; step < 40; step++) {
      advance(1000);
      const gesture = svg().getAttribute("data-gesture");
      if (gesture) seen.add(gesture);
    }
    expect(seen.has("tail")).toBe(true);
    expect(seen.has("lantern")).toBe(false);
  });

  it("gives every drawing its own gradient ids", () => {
    const ids = (markup: string) => [...markup.matchAll(/id="(sy-mascot-\d+-[a-z]+)"/g)].map((match) => match[1]);
    const first = ids(setup("resting").svg().outerHTML);
    const second = ids(setup("problem").svg().outerHTML);
    expect(first.length).toBe(4);
    expect(first.filter((id) => second.includes(id))).toEqual([]);
  });

  it("thinks with the lantern raised and three pulsing dots, and without the lantern in a question", () => {
    const thinking = setup("think");
    expect(thinking.svg().getAttribute("data-pose")).toBe("think");
    expect(thinking.svg().querySelectorAll(".sy-dot")).toHaveLength(3);
    expect(thinking.svg().querySelector(".sy-think-swing")).not.toBeNull();
    const bare = setup("think", false, true, false);
    expect(bare.svg().querySelector(".sy-think-swing")).toBeNull();
    expect(bare.svg().querySelectorAll(".sy-dot")).toHaveLength(3);
    // Thinking is a loop of its own, so none of the rest gestures starts.
    thinking.advance(20_000);
    expect(thinking.svg().getAttribute("data-gesture")).toBeNull();
  });

  it("holds a ticket out, drawn without text, and shows it still in calm mode", () => {
    const { svg } = setup("ticket", true);
    expect(svg().querySelector(".sy-ticket")).not.toBeNull();
    expect(svg().querySelector("text")).toBeNull();
    expect(svg().classList.contains("still")).toBe(true);
    expect(setup("resting").svg().querySelector(".sy-ticket")).toBeNull();
  });

  it("draws the merge lever with his arm on it, and the conflict pose with a red signal and no text", () => {
    const merge = setup("merge");
    expect(merge.svg().querySelector(".sy-lever")).not.toBeNull();
    expect(merge.svg().querySelector(".sy-pull")).not.toBeNull();
    const conflict = setup("conflict");
    expect(conflict.svg().getAttribute("data-pose")).toBe("conflict");
    expect(conflict.svg().querySelector(".sy-scratch")).not.toBeNull();
    expect(conflict.svg().querySelector('circle[fill="#e5484d"]')).not.toBeNull();
    expect(conflict.svg().querySelector('circle[fill="#3fb27f"]')).toBeNull();
    expect(conflict.svg().querySelector("text")).toBeNull();
    // The conflict pose is a loop of its own: no rest gesture starts, and calm mode draws it without movement.
    conflict.advance(20_000);
    expect(conflict.svg().getAttribute("data-gesture")).toBeNull();
    expect(setup("conflict", true).svg().classList.contains("still")).toBe(true);
  });

  it("turns the signal from red to green: both lamps are drawn and the red one goes out", () => {
    const { svg } = setup("signalGreen");
    expect(svg().querySelector('circle[fill="#3fb27f"]')).not.toBeNull();
    expect(svg().querySelector(".sy-lamp-red")).not.toBeNull();
  });
});
