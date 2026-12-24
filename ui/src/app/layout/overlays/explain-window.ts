import { ChangeDetectionStrategy, Component, computed, inject, input, output } from "@angular/core";
import type { IntegrationAction } from "../../core/repository-types";
import type { Explanation } from "../../state/with-overlay";
import { integrationTitle } from "./actions";
import { HistoryPicture } from "./history-picture";
import { COMPARISONS, SQUASH, changesOf, effectOf, pictureOf, sentenceOf, type Picture } from "./integration-words";
import { RefActions } from "./ref-actions";

interface Choice {
  action: IntegrationAction;
  heading: string;
  picture: Picture;
  sentence: string;
  changes: string;
  comparison: string;
  button: string;
}

const HEADINGS: Record<IntegrationAction, string> = { fastForward: "Fast-forward", merge: "Merge", rebase: "Rebase" };

/**
 * The longer explanation of merge, rebase and fast-forward for the user's two branches, with a button for each action that can run.
 * A button does what the menu entry of the same name does. Nothing in the window is preferred: no button is the default.
 */
@Component({
  selector: "app-explain-window",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HistoryPicture],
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
    const { intoHead, headOnto, head, name, pull } = this.explanation();
    const choices: Choice[] = [];
    for (const action of ["merge", "rebase", "fastForward"] as const) {
      const options = action === "rebase" ? headOnto : intoHead;
      // A pull has no fast-forward of its own.
      if (!options[action].available || (pull && action === "fastForward")) continue;
      // A Pull and merge of a branch without commits of its own only moves it up.
      const picture = pictureOf(options, pull && action === "merge" && options.targetCommits === 0 ? "fastForward" : action, head);
      const effect = effectOf(picture);
      choices.push({
        action,
        heading: HEADINGS[action],
        picture,
        sentence: sentenceOf(picture, options.pushedCommits),
        changes: changesOf(picture),
        comparison: effect === "join" ? COMPARISONS.merge : effect === "copy" ? COMPARISONS.rebase : "",
        button: pull ? (action === "merge" ? "Pull and merge" : "Pull and rebase") : integrationTitle(action, options.source, options.target),
      });
    }
    return choices;
  });

  protected run(action: IntegrationAction): void {
    const explanation = this.explanation();
    this.closed.emit();
    if (explanation.pull) void this.refActions.pullFromExplanation(explanation, action);
    else void this.refActions.integrate(action === "rebase" ? explanation.headOnto : explanation.intoHead, action);
  }
}
