import { ChangeDetectionStrategy, Component, input } from "@angular/core";
import type { RemovalResult } from "../../core/repository-types";

/** What one removal left to say: the backend's words, the files and programs that are in the way, and the folder with files left. */
@Component({
  selector: "app-removal-result",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let ended = result();
    @if (ended.message) {
      <p>{{ ended.message }}</p>
    }
    @if (ended.left; as left) {
      <p class="path" data-testid="removal-left">{{ left.folder }}</p>
    }
    @if (ended.files.length > 0) {
      <p class="kind">Files:</p>
      <ul data-testid="removal-files">
        @for (file of ended.files; track file) {
          <li>{{ file }}</li>
        }
      </ul>
    }
    @if (ended.programs.length > 0) {
      <p class="kind">Programs:</p>
      <ul data-testid="removal-programs">
        @for (program of ended.programs; track program.processId) {
          <li>{{ program.name }} (process {{ program.processId }})</li>
        }
      </ul>
    }
    @if (ended.outcome === "inUse") {
      <p>Close the program, then try again.</p>
    }
    @if (ended.branchDeleted) {
      <p>{{ branch() ? "The branch " + branch() + " was deleted." : "Its branch was deleted." }}</p>
    }
    @if (ended.branchMessage) {
      <p>{{ ended.branchMessage }}</p>
    }
  `,
  styleUrl: "./removal.scss",
})
export class RemovalResultLines {
  readonly result = input.required<RemovalResult>();
  /** The name of the worktree's branch, when it is known. */
  readonly branch = input<string | null>(null);
}
