import { ChangeDetectionStrategy, Component, computed, input, output } from "@angular/core";
import type { RepositoryTab } from "../../core/repository-types";
import { tabName } from "../../core/tab-name";

/** One tab of the bar. It only shows what it is given; the bar puts the drag and the menu on its element. */
@Component({
  selector: "app-tab",
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: "./tab-item.html",
  styleUrl: "./tab-item.scss",
  host: {
    "data-testid": "tab",
    "[class.active]": "active()",
    "[class.problem]": 'tab().state !== "ready"',
    "[attr.data-state]": "tab().state",
    "[title]": "tab().path",
    "(mousedown)": "$event.button === 1 && $event.preventDefault()",
    "(auxclick)": "auxClick($event)",
  },
})
export class TabItem {
  readonly tab = input.required<RepositoryTab>();
  readonly active = input.required<boolean>();
  /** Whether the parent folder is shown too, because another plain tab has the same folder name. */
  readonly withParent = input(false);
  readonly activate = output<void>();
  readonly closeAsked = output<void>();

  protected readonly fullName = computed(() => tabName(this.tab()));
  /** What the mark for uncommitted changes says, or null when there is no mark. */
  protected readonly changes = computed(() => {
    const count = this.tab().changedFiles;
    return count ? `${count} changed ${count === 1 ? "file" : "files"}` : null;
  });

  /** The middle button closes a tab. */
  protected auxClick(event: MouseEvent): void {
    if (event.button !== 1) return;
    event.preventDefault();
    this.closeAsked.emit();
  }
}
