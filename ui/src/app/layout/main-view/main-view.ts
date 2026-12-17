import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import { openShortcutText } from "../../shared/platform";
import { AppStore } from "../../state/app.store";
import { Mascot } from "../mascot/mascot";
import { GitMissing } from "../git-missing/git-missing";
import { GraphView } from "../graph/graph-view";
import { DiffView } from "../diff-view/diff-view";

@Component({
  selector: "app-main-view",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GitMissing, GraphView, DiffView, Mascot],
  templateUrl: "./main-view.html",
  styleUrl: "./main-view.scss",
})
export class MainView {
  protected readonly store = inject(AppStore);
  protected readonly gitUnavailable = computed(() => ["missing", "failed"].includes(this.store.gitResult()));
  /** Set only when the user chose Check again, so that a check after a reconnect never says "still not found". */
  protected readonly checkedAgain = signal(false);
  protected readonly shortcut = openShortcutText();

  protected checkAgain(): void {
    this.checkedAgain.set(true);
    void this.store.checkGit();
  }

  protected open(): void {
    void this.store.openWithDialog();
  }

  protected close(id: string): void {
    void this.store.close(id);
  }
}
