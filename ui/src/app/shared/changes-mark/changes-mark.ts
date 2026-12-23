import { ChangeDetectionStrategy, Component, computed, input } from "@angular/core";

/** The mark of a worktree with uncommitted changes, on its tab and in the sidebar. It is shown only for a number above zero. */
@Component({
  selector: "app-changes-mark",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: "",
  styleUrl: "./changes-mark.scss",
  host: {
    role: "img",
    "[attr.aria-label]": "text()",
    "[title]": "text()",
  },
})
export class ChangesMark {
  readonly count = input.required<number>();

  protected readonly text = computed(() => `${this.count()} changed ${this.count() === 1 ? "file" : "files"}`);
}
