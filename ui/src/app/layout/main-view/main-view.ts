import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import { BrokenReference } from "../../core/repository-types";
import { openShortcutText } from "../../shared/platform";
import { AppStore } from "../../state/app.store";
import { Mascot } from "../mascot/mascot";
import { GitMissing } from "../git-missing/git-missing";
import { GraphView } from "../graph/graph-view";
import { DiffView } from "../diff-view/diff-view";
import { RepoToolbar } from "../repo-toolbar/repo-toolbar";
import { OperationBar } from "../operation-bar/operation-bar";
import { RefActions } from "../overlays/ref-actions";

@Component({
  selector: "app-main-view",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GitMissing, GraphView, DiffView, Mascot, OperationBar, RepoToolbar],
  templateUrl: "./main-view.html",
  styleUrl: "./main-view.scss",
})
export class MainView {
  protected readonly store = inject(AppStore);
  protected readonly refActions = inject(RefActions);
  protected readonly gitUnavailable = computed(() => ["missing", "failed"].includes(this.store.gitResult()));
  /** Set only when the user chose Check again, so that a check after a reconnect never says "still not found". */
  protected readonly checkedAgain = signal(false);
  protected readonly shortcut = openShortcutText();

  protected checkAgain(): void {
    this.checkedAgain.set(true);
    void this.store.checkGit();
  }

  /** The rejected push's Pull: the notice goes and the pull starts. */
  protected pullAfterRejection(): void {
    this.refActions.pull();
  }

  /** The rejected push's Force push: the remote is looked at again, then the question follows. */
  protected forcePush(remoteBranch: string | null, newBranch: boolean): void {
    this.refActions.prepareForcePush(remoteBranch, newBranch);
  }

  /** What the notice says about a ref that git cannot read. */
  protected brokenText(broken: BrokenReference): string {
    const short = broken.name.replace(/^refs\/(heads|remotes|tags)\//, "");
    switch (broken.kind) {
      case "remoteHead":
        return `The default-branch pointer of ${broken.remote} (${short}) is broken and was skipped.`;
      case "remote":
        return `The remote branch ${short} is broken and was skipped.`;
      case "tag":
        return `The tag ${short} is broken and was skipped.`;
      default:
        return `The branch ${short} is broken and was skipped.`;
    }
  }

  protected repairTitle(broken: BrokenReference): string {
    return `Point ${broken.name.replace(/^refs\/remotes\//, "")} at ${broken.remote}/main or ${broken.remote}/master, or remove it`;
  }

  protected repair(id: string, name: string): void {
    void this.store.repairReference(id, name);
  }

  protected open(): void {
    void this.store.openWithDialog();
  }

  protected openMain(id: string): void {
    void this.store.openMain(id);
  }

  protected close(id: string): void {
    void this.store.close(id);
  }
}
