import { NgTemplateOutlet } from "@angular/common";
import { ChangeDetectionStrategy, Component, computed, effect, input, signal } from "@angular/core";
import type { MascotPose } from "../../state/with-mascot";

let drawingCount = 0;

type Gesture = { name: string; ms: number };
const FIRST_GESTURE = 1200;
/**
 * What a mascot does while it rests or naps: one finite gesture at a time and stillness in between. Every frame of an animation costs
 * the whole window process, so the pauses are long: the processor time is measured in docs/architecture.md.
 */
const gestures: Partial<Record<MascotPose, { pause: number; list: Gesture[] }>> = {
  resting: {
    pause: 4500,
    list: [
      { name: "blink", ms: 320 }, { name: "ear", ms: 700 }, { name: "blink", ms: 320 },
      { name: "tail", ms: 1000 }, { name: "blink", ms: 320 }, { name: "lantern", ms: 1200 },
    ],
  },
  napping: { pause: 6500, list: [{ name: "breath", ms: 1000 }, { name: "zzz", ms: 1600 }] },
};

/**
 * The raccoon switchman, drawn once in the coordinates of the user's reference pages. It knows only the pose and whether it may move,
 * so a later drawing format can replace it. Only transform and opacity animate.
 */
@Component({
  selector: "sy-mascot-art",
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: "./mascot-art.html",
  styleUrl: "./mascot-art.scss",
})
export class MascotArt {
  readonly state = input.required<MascotPose>();
  /** Calm mode or reduced motion: every pose without motion. */
  readonly still = input.required<boolean>();
  /** False while the window is hidden or not the active one. */
  readonly active = input.required<boolean>();
  /** False in a question: the lantern stays on the home rail, so he is drawn without it and without its swing. */
  readonly lantern = input(true);
  protected readonly id = `sy-mascot-${++drawingCount}`;
  protected readonly gesture = signal<string | null>(null);
  /** The face he wears: the conflict pose has the problem's worried look. */
  protected readonly face = computed<string>(() => (this.state() === "conflict" ? "problem" : this.state()));

  constructor() {
    effect((cleanup) => {
      const plan = gestures[this.state()];
      this.gesture.set(null);
      if (!plan || this.still() || !this.active()) return;
      const { pause } = plan;
      const list = this.lantern() ? plan.list : plan.list.filter((gesture) => gesture.name !== "lantern");
      let index = 0;
      let timer: ReturnType<typeof setTimeout>;
      const next = () => {
        const { name, ms } = list[index++ % list.length];
        this.gesture.set(name);
        timer = setTimeout(() => {
          this.gesture.set(null);
          timer = setTimeout(next, pause);
        }, ms);
      };
      timer = setTimeout(next, FIRST_GESTURE);
      cleanup(() => clearTimeout(timer));
    });
  }

  protected paint(name: string): string {
    return `url(#${this.id}-${name})`;
  }
}
