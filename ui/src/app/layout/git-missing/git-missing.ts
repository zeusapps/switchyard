import { ChangeDetectionStrategy, Component, input, output } from "@angular/core";

/** Says that git cannot be used and lets the user check again after installing it. */
@Component({
  selector: "app-git-missing",
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: "./git-missing.html",
  styleUrl: "./git-missing.scss",
})
export class GitMissing {
  /** The check itself failed, as opposed to git not being installed. */
  readonly failed = input(false);
  readonly problem = input<string | null>(null);
  readonly checking = input(false);
  /** The user already checked again at least once and git is still not there. */
  readonly stillMissing = input(false);

  readonly checkAgain = output<void>();
}
