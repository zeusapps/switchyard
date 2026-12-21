import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal, untracked } from "@angular/core";
import type { PictureFor } from "../graph/graph-geometry";
import { initials } from "../graph/graph-geometry";

/**
 * A round picture of a person, or their initials in the same circle when there is no picture, pictures are off, or the picture does not
 * load. It asks its container for the person with `wanted`, and the container answers with `pictureFor`.
 */
@Component({
  selector: "app-person-picture",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (source(); as src) {<img [src]="src" [class.agent]="agent()" alt="" draggable="false" (error)="failed.set(src)" />} @else {<span class="initials" aria-hidden="true">{{ letters() }}</span>}`,
  styleUrl: "./person-picture.scss",
  host: {
    "[style.width.px]": "size()",
    "[style.height.px]": "size()",
    "[style.font-size.px]": "size() * 0.45",
    "[attr.data-picture]": "source() ? 'picture' : 'initials'",
  },
})
export class PersonPicture {
  /** The person's email, which may be empty. */
  readonly email = input("");
  readonly name = input("");
  /** The width and height in pixels. */
  readonly size = input(20);
  /** Gives the address of a person's picture, or null while pictures are off. */
  readonly pictureFor = input<PictureFor | null>(null);
  /** The email whose picture is needed. */
  readonly wanted = output<string>();
  protected readonly failed = signal<string | null>(null);

  protected readonly source = computed(() => {
    const src = this.pictureFor()?.(this.email()) ?? null;
    return src && src !== this.failed() ? src : null;
  });
  protected readonly agent = computed(() => this.source()?.startsWith("agent-pictures/") ?? false);
  protected readonly letters = computed(() => initials(this.name() || this.email()));

  constructor() {
    effect(() => {
      const email = this.email();
      // A new `pictureFor` runs this again when pictures are turned back on.
      if (email && this.pictureFor()) untracked(() => this.wanted.emit(email));
    });
  }
}
