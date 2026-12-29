import { ChangeDetectionStrategy, Component, computed, inject } from "@angular/core";
import { AppStore } from "../../state/app.store";
import type { ToolbarButton } from "../../state/toolbar-state";
import { KeyHint } from "../keyboard/key-hint";
import { RefActions } from "../overlays/ref-actions";
import { RowKeys } from "../../shared/row-keys";

/**
 * The toolbar of the active repository (spec: repository-toolbar): Fetch, Pull with a menu, Push, Branch, Stash with a menu, and Pop. A button
 * that cannot run keeps its place and says why in its hint. It stays focusable, so that the keyboard reaches the reason too.
 */
@Component({
  selector: "app-repo-toolbar",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [KeyHint, RowKeys],
  templateUrl: "./repo-toolbar.html",
  styleUrl: "./repo-toolbar.scss",
})
export class RepoToolbar {
  protected readonly store = inject(AppStore);
  private readonly actions = inject(RefActions);
  protected readonly state = this.store.activeToolbar;
  /** What a write of the toolbar waits for, or null. */
  protected readonly waiting = this.store.activeWaiting;

  protected readonly hints = computed<Record<ToolbarButton, string>>(() => {
    const { buttons } = this.state();
    const waiting = this.waiting();
    const hint = (button: ToolbarButton, text: string) => {
      const state = buttons[button];
      if (!state.enabled) return state.reason ?? text;
      return state.working && waiting ? waiting : text;
    };
    return {
      fetch: hint("fetch", "Fetch all remotes and remove the remote branches that are gone"),
      pull: hint("pull", "Pull: fetch the upstream and fast-forward the branch"),
      updateAll: hint("updateAll", "Update all branches"),
      push: hint("push", "Push the checked-out branch"),
      branch: hint("branch", "Create a branch at the checked-out commit"),
      stash: hint("stash", "Stash the uncommitted changes, untracked files included"),
      pop: hint("pop", "Pop the newest stash"),
    };
  });

  protected run(button: ToolbarButton): void {
    if (!this.state().buttons[button].enabled) return;
    switch (button) {
      case "fetch":
        this.actions.fetchRemotes();
        break;
      case "pull":
        this.actions.pull();
        break;
      case "push":
        this.actions.push();
        break;
      case "branch":
        this.actions.createBranch();
        break;
      case "stash":
        this.actions.stash();
        break;
      case "pop":
        this.actions.popNewest();
        break;
    }
  }

  /** The menu beside Pull or beside Stash. */
  protected openMenu(button: "updateAll" | "stash", event: MouseEvent): void {
    if (!this.state().buttons[button].enabled) return;
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.store.showMenu({ kind: button === "stash" ? "stash-button" : "pull-button" }, box.left, box.bottom);
  }
}
