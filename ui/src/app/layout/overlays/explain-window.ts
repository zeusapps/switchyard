import { ChangeDetectionStrategy, Component, computed, inject, input, output } from "@angular/core";
import type { IntegrationAction } from "../../core/repository-types";
import type { Explanation } from "../../state/with-overlay";
import { integrationTitle } from "./actions";
import { HistoryPicture } from "./history-picture";
import { COMPARISONS, SQUASH, changesOf, pictureOf, sentenceOf, type Picture } from "./integration-words";
import { RefActions } from "./ref-actions";
import { DialogKeys } from "../keyboard/dialog-keys";

interface Choice {
  action: IntegrationAction;
  heading: string;
  picture: Picture;
  sentence: string;
  changes: string;
  comparison: string;
  button: string;
}

const HEADINGS = { merge: "Merge", rebase: "Rebase" };

/**
 * The longer explanation of merge and rebase for the user's two branches, with a button for each. It is opened only
 * when both can run, so each side has commits of its own.
 * A button does what the menu entry of the same name does. Nothing in the window is preferred: no button is the default.
 */
@Component({
  selector: "app-explain-window",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HistoryPicture, DialogKeys],
  templateUrl: "./explain-window.html",
  styleUrl: "./explain-window.scss",
})
export class ExplainWindow {
  readonly explanation = input.required<Explanation>();
  readonly closed = output<void>();
  private readonly refActions = inject(RefActions);
  protected readonly squash = SQUASH;
  protected readonly squashComparison = COMPARISONS.squash;

  protected readonly now = computed(() => {
    const { intoHead, head } = this.explanation();
    return pictureOf(intoHead, "now", head);
  });

  /** In the order of the menu that the window came from. */
  protected readonly choices = computed<Choice[]>(() => {
    const { intoHead, headOnto, head, pull } = this.explanation();
    return (["merge", "rebase"] as const).map((action) => {
      const options = action === "rebase" ? headOnto : intoHead;
      const picture = pictureOf(options, action, head);
      return {
        action,
        heading: HEADINGS[action],
        picture,
        sentence: sentenceOf(picture, options.pushedCommits, options.forcePush),
        changes: changesOf(picture),
        comparison: COMPARISONS[action],
        button: pull ? (action === "merge" ? "Pull and merge" : "Pull and rebase") : integrationTitle(action, options.source, options.target),
      };
    });
  });

  protected run(action: IntegrationAction): void {
    const explanation = this.explanation();
    this.closed.emit();
    if (explanation.pull) void this.refActions.pullFromExplanation(explanation, action);
    else void this.refActions.integrate(action === "rebase" ? explanation.headOnto : explanation.intoHead, action);
  }
}
