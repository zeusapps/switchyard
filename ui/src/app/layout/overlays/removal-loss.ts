import { ChangeDetectionStrategy, Component, computed, input } from "@angular/core";
import type { RemovalQuestion } from "../../core/repository-types";
import { questionLines } from "./removal-words";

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
  /** The cleanup says only that nothing would be lost, and says once for all that the branches stay. */
  readonly inCleanup = input(false);

  protected readonly lines = computed(() => questionLines(this.question(), this.deleteBranch(), this.inCleanup()));
}
