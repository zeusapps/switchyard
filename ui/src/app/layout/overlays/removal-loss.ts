import { ChangeDetectionStrategy, Component, computed, input } from "@angular/core";
import type { RemovalQuestion } from "../../core/repository-types";
import { counted, lossGroups } from "./removal-words";

/** What a removal takes and what it leaves, for the question and for each worktree of the cleanup. */
@Component({
  selector: "app-removal-loss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: "./removal-loss.html",
  styleUrl: "./removal.scss",
})
export class RemovalLoss {
  readonly question = input.required<RemovalQuestion>();
  /** Whether the branch of the worktree goes too. */
  readonly deleteBranch = input(false);
  /** Whether the branch that stays is named; the cleanup says once that all branches stay. */
  readonly namesBranch = input(true);

  protected readonly groups = computed(() => lossGroups(this.question()));
  protected readonly links = computed(() => {
    const { count, names } = this.question().links;
    if (count === 0) return null;
    const rest = count > names.length ? ` and ${count - names.length} more` : "";
    return `${count === 1 ? "The link is removed, and what it points at stays" : `${counted(count, "link")} are removed, and what they point at stays`}: ${names.join(", ")}${rest}`;
  });
}
