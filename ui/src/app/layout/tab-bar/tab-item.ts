import { ChangeDetectionStrategy, Component, computed, input, output } from "@angular/core";
import type { RepositoryTab } from "../../core/repository-types";
import { tabName } from "../../core/tab-name";
import { ChangesMark } from "../../shared/changes-mark/changes-mark";

/** One tab of the bar. It only shows what it is given; the bar puts the drag and the menu on its element. */
@Component({
  selector: "app-tab",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChangesMark],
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
  /** The middle button closes a tab. */
  protected auxClick(event: MouseEvent): void {
    if (event.button !== 1) return;
    event.preventDefault();
    this.closeAsked.emit();
  }
}
