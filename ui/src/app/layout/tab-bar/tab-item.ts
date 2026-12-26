import { ChangeDetectionStrategy, Component, computed, input, output } from "@angular/core";
import type { AgentSession, RepositoryTab } from "../../core/repository-types";
import { tabName } from "../../core/tab-name";
import { AgentMark } from "../agent-mark/agent-mark";
import { ChangesMark } from "../../shared/changes-mark/changes-mark";
import { NameField } from "./name-field";

/** One tab of the bar. It only shows what it is given; the bar puts the drag and the menu on its element. */
@Component({
  selector: "app-tab",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AgentMark, ChangesMark, NameField],
  templateUrl: "./tab-item.html",
  styleUrl: "./tab-item.scss",
  host: {
    "data-testid": "tab",
    "[class.active]": "active()",
    "[class.typing]": "typing()",
    "[class.problem]": 'tab().state !== "ready"',
    "[class.colored]": "color() !== null",
    "[attr.data-color]": "color()",
    "[style.--group-color]": "color() === null ? null : 'var(--lane-' + color() + ')'",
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
  /** Whether the label is being typed: the field stands in the place of the tab's button. */
  readonly typing = input(false);
  /** The live agent sessions in this tab's worktree. */
  readonly agents = input<readonly AgentSession[]>([]);
  readonly activate = output<void>();
  readonly closeAsked = output<void>();

  protected readonly fullName = computed(() => tabName(this.tab()));
  /** The color of a single tab. In a group the frame shows the color, and the tab inherits it from there. */
  protected readonly color = computed(() => (this.tab().group ? null : this.tab().groupColor));
  /** The middle button closes a tab. */
  protected auxClick(event: MouseEvent): void {
    if (event.button !== 1) return;
    event.preventDefault();
    this.closeAsked.emit();
  }
}
