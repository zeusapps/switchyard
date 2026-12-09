import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import { AppStore } from "../../state/app.store";
import { GitMissing } from "../git-missing/git-missing";

@Component({
  selector: "app-main-view",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GitMissing],
  templateUrl: "./main-view.html",
  styleUrl: "./main-view.scss",
})
export class MainView {
  protected readonly store = inject(AppStore);
  protected readonly gitUnavailable = computed(() => ["missing", "failed"].includes(this.store.gitResult()));
  /** Set only when the user chose Check again, so that a check after a reconnect never says "still not found". */
  protected readonly checkedAgain = signal(false);

  protected checkAgain(): void {
    this.checkedAgain.set(true);
    void this.store.checkGit();
  }
}
