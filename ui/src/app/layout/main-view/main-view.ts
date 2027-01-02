import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import { BrokenReference, LeftOutBranch } from "../../core/repository-types";
import { AppStore } from "../../state/app.store";
import { Mascot } from "../mascot/mascot";
import { GitMissing } from "../git-missing/git-missing";
import { GraphView } from "../graph/graph-view";
import { DiffView } from "../diff-view/diff-view";
import { RepoToolbar } from "../repo-toolbar/repo-toolbar";
import { OperationBar } from "../operation-bar/operation-bar";
import { RefActions } from "../overlays/ref-actions";
import { KeyMap } from "../overlays/keymap";
import { KeyHint } from "../keyboard/key-hint";

@Component({
  selector: "app-main-view",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GitMissing, GraphView, DiffView, Mascot, OperationBar, RepoToolbar, KeyHint],
  templateUrl: "./main-view.html",
  styleUrl: "./main-view.scss",
})
export class MainView {
  protected readonly store = inject(AppStore);
  protected readonly refActions = inject(RefActions);
  protected readonly gitUnavailable = computed(() => ["missing", "failed"].includes(this.store.gitResult()));
  /** Set only when the user chose Check again, so that a check after a reconnect never says "still not found". */
  protected readonly checkedAgain = signal(false);
  protected readonly keys = inject(KeyMap);
  protected readonly shortcut = computed(() => this.keys.text("open"));

  /**
   * The branch that the notice is about when it is not checked out here, with the other worktree that holds it. Null for a notice
   * about the checked-out branch, which offers what acts on it. A branch that is gone, or whose worktree lost its folder, offers
   * neither Check out nor the worktree.
   */
  protected readonly otherBranch = computed(() => {
    const notice = this.store.activeNotice();
    if ((notice?.kind !== "diverged" && notice?.kind !== "rejected") || !notice.branch) return null;
    const references = this.store.references()[this.store.activeId() ?? ""];
    const branch = references?.local.find((candidate) => candidate.name === notice.branch);
    if (branch?.isHead) return null;
    const holder = references?.worktrees.find((tree) => !tree.isCurrent && tree.branch === notice.branch);
    return { branch: holder ? undefined : branch, holder: holder?.missing ? undefined : holder };
  });

  protected leftOutReason(left: LeftOutBranch): string {
    switch (left.reason) {
      case "diverged":
        return "has diverged";
      case "otherWorktree":
        return `checked out in worktree ${left.worktree?.split(/[\\/]/).filter(Boolean).pop() ?? ""}`;
      case "otherUpstream":
        return "tracks a branch of another name";
      case "inProgress":
        return "a merge or rebase is in progress";
      default:
        // Git's own words say why; the first line of the app repeats the name.
        return left.message.replace(/^The branch '.*' was not moved\.\n/, "");
    }
  }

  protected checkAgain(): void {
    this.checkedAgain.set(true);
    void this.store.checkGit();
  }

  /** The rejected push's Pull: the notice goes and the pull starts. */
  protected pullAfterRejection(): void {
    this.refActions.pull();
  }

  /** The rejected push's Force push: the remote is looked at again, then the question follows. */
  protected forcePush(remoteBranch: string | null, newBranch: boolean, branch?: string): void {
    this.refActions.prepareForcePush(remoteBranch, newBranch, branch);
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
