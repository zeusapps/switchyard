import { ChangeDetectionStrategy, Component, computed, inject } from "@angular/core";
import type { OperationInfo } from "../../core/repository-types";
import { AppStore } from "../../state/app.store";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** What the bar says is in progress: the branches of a merge, or the branches and the commit that a rebase has reached. */
export function operationText(operation: OperationInfo): string {
  const short = operation.hash ? operation.hash.slice(0, 7) : null;
  if (operation.kind === "merge") {
    if (operation.source && operation.target) return `Merging ${operation.source} into ${operation.target}`;
    return short ? `Merging commit ${short}` : "Merging";
  }
  const what = operation.source ? `Rebasing ${operation.source}` : "Rebasing the checked-out commits";
  const onto = operation.target ?? short;
  const step = operation.step !== null && operation.total !== null ? ` · commit ${operation.step} of ${operation.total}` : "";
  return `${what}${onto ? ` onto ${onto}` : ""}${step}`;
}

/**
 * The bar above the graph while a merge or rebase is in progress, whoever started it (spec: merge-progress). It says what is going on,
 * how many files are still conflicted, and offers Continue (only when none is) and Abort (after a question).
 */
@Component({
  selector: "app-operation-bar",
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: "./operation-bar.html",
  styleUrl: "./operation-bar.scss",
})
export class OperationBar {
  protected readonly store = inject(AppStore);
  private readonly id = computed(() => this.store.activeId() ?? "");
  protected readonly operation = computed(() => this.store.operations()[this.id()] ?? null);
  protected readonly text = computed(() => {
    const operation = this.operation();
    return operation ? operationText(operation) : "";
  });
  protected readonly conflictText = computed(() => {
    const count = this.operation()?.conflicted ?? 0;
    return count === 0 ? "No conflicted files" : `${plural(count, "conflicted file")}`;
  });
  protected readonly busy = computed(() => !!this.store.integrating()[this.id()]);

  protected next(): void {
    void this.store.continueOperation(this.id());
  }

  protected abort(): void {
    const operation = this.operation();
    if (!operation) return;
    const id = this.id();
    const merge = operation.kind === "merge";
    this.store.askConfirmation({
      title: merge ? "Abort the merge?" : "Abort the rebase?",
      lines: [
        "The resolutions made so far will be lost.",
        merge ? "The branch goes back to where it was before the merge." : `${operation.source ?? "The branch"} goes back to where it was before the rebase.`,
      ],
      items: [],
      confirm: merge ? "Abort merge" : "Abort rebase",
      run: () => void this.store.abortOperation(id),
    });
  }
}
